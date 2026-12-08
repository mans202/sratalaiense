import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '../../../../lib/db';
import { sessionContext } from '../../../../lib/session';
import { currentClubScope } from '../../../../lib/tenant-context';
import { sendPasswordSetup } from '../../../../lib/password-reset';
import { canAssignRole } from '../../../../lib/user-admin-policy';
import { canPerformClubAction } from '../../../../lib/club-permissions';
import { parseServerPagination, serverPaginationMetadata } from '../../../../lib/server-pagination';
import { writeSportsAudit } from '../../../../lib/sports-audit';
const roles = ['SUPER_ADMIN','CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE','COACH','GUARDIAN'] as const;
export async function GET(request: NextRequest) {
  const session=await sessionContext();
  if(!session)return NextResponse.json({error:'Acesso negado'},{status:403});
  const {user,impersonator}=session;
  const globalAdmin=user.role==='SUPER_ADMIN'&&!impersonator;
  const scope=globalAdmin?null:await currentClubScope(user.id);
  if(!globalAdmin&&(!scope||!await canPerformClubAction({userId:user.id,clubId:scope.clubId,role:scope.role,area:'USERS',action:'VIEW'})))
    return NextResponse.json({error:'Acesso negado'},{status:403});
  const params=request.nextUrl.searchParams;
  const requestedPagination=parseServerPagination(params);
  const search=(params.get('q')||'').trim().slice(0,100);
  const roleParam=params.get('role')||'';
  const roleFilter=roles.includes(roleParam as typeof roles[number])?roleParam as typeof roles[number]:undefined;
  const statusParam=params.get('status');
  const statusFilter=statusParam==='active'?true:statusParam==='inactive'?false:undefined;
  const baseWhere=scope?{clubMemberships:{some:{clubId:scope.clubId,isActive:true}}}:{};
  const where={
    ...baseWhere,
    ...(roleFilter?{role:roleFilter}:{}),
    ...(statusFilter===undefined?{}:{isActive:statusFilter}),
    ...(search?{OR:[
      {name:{contains:search,mode:'insensitive' as const}},
      {email:{contains:search,mode:'insensitive' as const}},
    ]}:{}),
  };
  const [total,totalUsers,coachCount,coordinatorCount,guardianCount,clubs]=await Promise.all([
    prisma.user.count({where}),
    prisma.user.count({where:baseWhere}),
    prisma.user.count({where:{...baseWhere,role:'COACH'}}),
    prisma.user.count({where:{...baseWhere,role:'COORDINATOR'}}),
    prisma.user.count({where:{...baseWhere,role:'GUARDIAN'}}),
    prisma.club.findMany({where:globalAdmin?{isActive:true}:{id:scope!.clubId,isActive:true},select:{id:true,name:true},orderBy:{name:'asc'}}),
  ]);
  const totalPages=Math.max(1,Math.ceil(total/requestedPagination.pageSize));
  const page=Math.min(requestedPagination.page,totalPages);
  const users=await prisma.user.findMany({
    where,
    skip:(page-1)*requestedPagination.pageSize,
    take:requestedPagination.pageSize,
    select:{id:true,email:true,name:true,role:true,isActive:true,createdAt:true,clubMemberships:{where:{isActive:true},select:{clubId:true,club:{select:{id:true,name:true}}}}},
    orderBy:[{createdAt:'desc'},{id:'asc'}],
  });
  return NextResponse.json({
    clubs,users,viewerRole:globalAdmin?'SUPER_ADMIN':scope!.role,viewerId:user.id,
    pagination:serverPaginationMetadata(page,requestedPagination.pageSize,total),
    stats:{total:totalUsers,coaches:coachCount,coordinators:coordinatorCount,guardians:guardianCount},
  });
}
export async function POST(request: NextRequest) {
  const session = await sessionContext();
  const admin = session?.user;
  if (!admin || session?.impersonator || !admin.isActive) return NextResponse.json({ error: 'Acesso negado' }, { status: 403 });
  const scope = admin.role === 'SUPER_ADMIN' ? null : await currentClubScope(admin.id);
   if (admin.role !== 'SUPER_ADMIN' && !scope) return NextResponse.json({ error: 'Clube não autorizado' }, { status: 403 });
   if (scope && !await canPerformClubAction({userId:admin.id,clubId:scope.clubId,role:scope.role,area:'USERS',action:'CREATE'})) return NextResponse.json({error:'Sem permissão para criar utilizadores'},{status:403});
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  const role = body?.role;
  const requestedClubId = typeof body?.clubId === 'string' ? body.clubId : '';
   if (scope && requestedClubId && requestedClubId !== scope.clubId) return NextResponse.json({ error: 'Clube não autorizado' }, { status: 403 });
   const clubId = scope?.clubId ?? requestedClubId;
  if (!clubId || !await prisma.club.findFirst({where:{id:clubId,isActive:true}})) return NextResponse.json({error:'Seleciona um clube ativo'},{status:400});
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || name.length < 2 || name.length > 120 || !roles.includes(role) || !canAssignRole(scope?.role ?? admin.role, role))
    return NextResponse.json({ error: 'Dados inválidos' }, { status: 400 });
  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) return NextResponse.json({ error: 'Utilizador já existe' }, { status: 409 });
  const user = await prisma.$transaction(async tx => {
    const created = await tx.user.create({ data: { email, name, role, clubMemberships: { create: { clubId, role } } } });
    await writeSportsAudit(tx, {
      clubId, actorId: admin.id, entityType: 'USER', entityId: created.id, action: 'CREATED',
      after: { email: created.email, role: created.role, invitationStatus: 'PENDING' },
    });
    return created;
  });
  try { await sendPasswordSetup(user.id, email); }
  catch {
    try {
      await prisma.$transaction(async tx => {
        await tx.clubMembership.deleteMany({ where: { userId: user.id } });
        await tx.user.delete({ where: { id: user.id } });
        await writeSportsAudit(tx, {
          clubId, actorId: admin.id, entityType: 'USER', entityId: user.id, action: 'INVITATION_FAILED',
          before: { email, role }, after: { deleted: true }, metadata: { reason: 'PASSWORD_SETUP_DELIVERY_FAILED' },
        });
      });
    } catch {
      return NextResponse.json({ error: 'O convite falhou e a compensação não pôde ser concluída; o utilizador permanece pendente.' }, { status: 503 });
    }
    return NextResponse.json({ error: 'Não foi possível enviar o convite; o utilizador foi removido.' }, { status: 503 });
  }
  return NextResponse.json({ id: user.id }, { status: 201 });
}
