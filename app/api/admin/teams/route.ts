import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { prisma } from '../../../../lib/db';
import { sessionContext } from '../../../../lib/session';
import { currentClubScope } from '../../../../lib/tenant-context';
import { canPerformClubAction, type Action } from '../../../../lib/club-permissions';
import { isValidSportsSeason } from '../../../../lib/sports-season';
import { canAccessSportsAdministration } from '../../../../lib/sports-admin-access';
import { writeSportsAudit } from '../../../../lib/sports-audit';
import { parseServerPagination, serverPaginationMetadata } from '../../../../lib/server-pagination';

async function access(action: Action = 'VIEW') {
 const session = await sessionContext();
 if (!session || session.impersonator || !session.user.isActive || !canAccessSportsAdministration(session.user.role)) return null;
 if (session.user.role === 'SUPER_ADMIN') return { global: true, clubId: null, canEdit: true, role: 'SUPER_ADMIN', userId: session.user.id };
 const scope = await currentClubScope(session.user.id);
 if (!scope || !await canPerformClubAction({userId:session.user.id,clubId:scope.clubId,role:scope.role,area:'TEAMS',action})) return null;
 const canEdit = action === 'VIEW' ? await canPerformClubAction({userId:session.user.id,clubId:scope.clubId,role:scope.role,area:'TEAMS',action:'UPDATE'}) : true;
 return { global: false, clubId: scope.clubId, canEdit, role: scope.role, userId: session.user.id };
}

export async function GET(request: NextRequest) {
  const scope = await access('VIEW');
  if (!scope) return NextResponse.json({error:'Acesso negado'},{status:403});
  const params = request.nextUrl.searchParams;
  const baseWhere: Prisma.TeamWhereInput = scope.global ? {} : {
    clubId: scope.clubId!,
    ...(scope.role === 'COACH' ? { coaches: { some: { userId: scope.userId } } } : {}),
    ...(scope.role === 'GUARDIAN' ? { members: { some: { athlete: { guardians: { some: { userId: scope.userId } } } } } } : {}),
  };
  const search = params.get('q')?.trim().slice(0, 100) || '';
  const season = params.get('season')?.trim() || '';
  const filters: Prisma.TeamWhereInput[] = [
    baseWhere,
    ...(search ? [{ OR: [{ name: { contains: search, mode: 'insensitive' as const } }, { season: { contains: search, mode: 'insensitive' as const } }] } as Prisma.TeamWhereInput] : []),
    ...(season ? [{ season } as Prisma.TeamWhereInput] : []),
  ];
  const where: Prisma.TeamWhereInput = { AND: filters };
  const orderBy: Prisma.TeamOrderByWithRelationInput[] = [{ season: 'desc' }, { name: 'asc' }, { id: 'asc' }];

  const mode = params.get('mode');
  const requested = parseServerPagination(params, { defaultPageSize: 25, maxPageSize: 100 });
  const [total, scopeTotal] = await Promise.all([prisma.team.count({ where }), prisma.team.count({ where: baseWhere })]);
  const pageSize = mode === 'options' ? 500 : requested.pageSize;
  const page = mode === 'options' ? 1 : Math.min(requested.page, Math.max(1, Math.ceil(total / pageSize)));
  const teams = await prisma.team.findMany({
    where,
    include: { _count: { select: { members: true, coaches: true } } },
    orderBy,
    ...(mode === 'options' ? { take: pageSize } : { skip: (page - 1) * pageSize, take: pageSize }),
  });
  const clubIds = [...new Set(teams.map(team => team.clubId).filter((id): id is string => Boolean(id)))];
  const clubs = clubIds.length ? await prisma.club.findMany({where:{id:{in:clubIds}},select:{id:true,name:true}}) : [];
  const clubNameById = new Map(clubs.map(club => [club.id, club.name]));
  const teamsWithClub = teams.map(team => ({
    ...team,
    clubName: team.clubId ? clubNameById.get(team.clubId) || 'Clube não encontrado' : 'Clube por associar',
  }));
  if (mode === 'options') return NextResponse.json({ teams: teamsWithClub });
  const canCreate = scope.global || await canPerformClubAction({userId:scope.userId,clubId:scope.clubId,role:scope.role,area:'TEAMS',action:'CREATE'});
  const canDelete=scope.global||await canPerformClubAction({userId:scope.userId!,clubId:scope.clubId,role:scope.role!,area:'TEAMS',action:'DELETE'});
  return NextResponse.json({
    teams: teamsWithClub,
    canEdit: scope.canEdit,
    canCreate,
    canDelete,
    stats: { total: scopeTotal },
    pagination: serverPaginationMetadata(page, requested.pageSize, total),
  });
}
export async function POST(req:NextRequest) {
  const scope=await access('CREATE');
  if(!scope) return NextResponse.json({error:'Acesso negado'},{status:403});
  const b=await req.json().catch(()=>null);
  const name=typeof b?.name==='string'?b.name.trim():'';
  const season=typeof b?.season==='string'?b.season.trim():'';
  const gameFormat=typeof b?.gameFormat==='string'?b.gameFormat:'';
  if(!name||name.length>100||!isValidSportsSeason(season)||!['F5','F7','F11'].includes(gameFormat)) return NextResponse.json({error:'Nome, época ou formato inválidos. Escolhe Futebol 5, 7 ou 11.'},{status:400});
  if (scope.global) return NextResponse.json({error:'Seleciona um clube para criar a equipa.'},{status:400});
  const sportsSeason = await prisma.sportsSeason.findUnique({ where: { clubId_label: { clubId: scope.clubId!, label: season } } });
  const team=await prisma.$transaction(async tx=>{
    const created=await tx.team.create({data:{name,season,gameFormat,clubId:scope.clubId,sportsSeasonId:sportsSeason?.id ?? null}});
    if(scope.role==='COACH') await tx.coachAssignment.create({data:{teamId:created.id,userId:scope.userId}});
    await writeSportsAudit(tx,{clubId:created.clubId,actorId:scope.userId!,entityType:'TEAM',entityId:created.id,action:'CREATED',after:{name:created.name,season:created.season,gameFormat:created.gameFormat},metadata:{role:scope.role,coachAssignmentCreated:scope.role==='COACH'}});
    return created;
  });
  return NextResponse.json({team},{status:201});
}
export async function PATCH(req:NextRequest) {
  const scope=await access('UPDATE');
  if(!scope) return NextResponse.json({error:'Acesso negado'},{status:403});
  const b=await req.json().catch(()=>null);
  const id=typeof b?.id==='string'?b.id:'';
  const name=typeof b?.name==='string'?b.name.trim():'';
  const season=typeof b?.season==='string'?b.season.trim():'';
  const gameFormat=b?.gameFormat===undefined?undefined:(typeof b.gameFormat==='string'?b.gameFormat:'');
  if(!id||!name||name.length>100||!isValidSportsSeason(season)||(gameFormat!==undefined&&!['F5','F7','F11'].includes(gameFormat))) return NextResponse.json({error:'Dados inválidos. Formato permitido: Futebol 5, 7 ou 11.'},{status:400});
  const found=await prisma.team.findUnique({where:{id}});
  if(!found || (!scope.global && found.clubId !== scope.clubId))return NextResponse.json({error:'Equipa não encontrada'},{status:404});
  const sportsSeason = found.clubId ? await prisma.sportsSeason.findUnique({ where: { clubId_label: { clubId: found.clubId, label: season } } }) : null;
  const team=await prisma.$transaction(async tx=>{
    const updated=await tx.team.update({where:{id},data:{name,season,...(gameFormat!==undefined?{gameFormat}:{}),sportsSeasonId:sportsSeason?.id ?? null}});
    await writeSportsAudit(tx,{clubId:found.clubId,actorId:scope.userId!,entityType:'TEAM',entityId:id,action:'UPDATED',before:{name:found.name,season:found.season},after:{name:updated.name,season:updated.season,gameFormat:updated.gameFormat},metadata:{changedFields:['name','season',...(gameFormat!==undefined?['gameFormat']:[])]}});
    return updated;
  });
  return NextResponse.json({team});
}

export async function DELETE(req:NextRequest) {
 const scope=await access('DELETE');
 if(!scope)return NextResponse.json({error:'Acesso não autorizado'},{status:403});
 const body=await req.json().catch(()=>null);
 const id=typeof body?.id==='string'?body.id.trim():'';
 if(!id||id.length>100)return NextResponse.json({error:'Equipa inválida'},{status:400});
 const team=await prisma.team.findFirst({where:{id,...(scope.global?{}:{clubId:scope.clubId!})},select:{id:true,name:true,clubId:true}});
 if(!team)return NextResponse.json({error:'Equipa não encontrada'},{status:404});
 if(!scope.global&&!await canPerformClubAction({userId:scope.userId!,clubId:team.clubId,role:scope.role!,area:'TEAMS',action:'DELETE',teamId:id}))
  return NextResponse.json({error:'Sem permissão para eliminar esta equipa'},{status:403});
 let outcome:{deleted:boolean;dependencies:Record<string,number>};
 try{
  outcome=await prisma.$transaction(async tx=>{
   const [evaluations,matches,trainings,cycles,monthlyPlans,announcements]=await Promise.all([
    tx.evaluation.count({where:{teamId:id}}),
    tx.match.count({where:{teamId:id}}),
    tx.trainingSession.count({where:{teamId:id}}),
    tx.planningCycle.count({where:{teamId:id}}),
    tx.coachMonthlyPlan.count({where:{teamId:id}}),
    tx.announcement.count({where:{teamId:id}})
   ]);
   const dependencies={evaluations,matches,trainings,cycles,monthlyPlans,announcements};
   if(Object.values(dependencies).some(value=>value>0))return {deleted:false,dependencies};
   await tx.teamMembership.deleteMany({where:{teamId:id}});
   await tx.coachAssignment.deleteMany({where:{teamId:id}});
   await tx.team.delete({where:{id}});
   await writeSportsAudit(tx, {
    clubId: team.clubId,
    actorId: scope.userId!,
    entityType: 'TEAM',
    entityId: id,
    action: 'DELETED',
    before: { id: team.id, name: team.name, clubId: team.clubId },
    metadata: { dependencies },
   });
   return {deleted:true,dependencies};
  });
 }catch{
  return NextResponse.json({error:'A equipa tem associações ou registos que impedem a eliminação. Atualiza a página e consulta as dependências antes de tentar novamente.'},{status:409});
 }
 if(!outcome.deleted)return NextResponse.json({error:'Não é possível eliminar esta equipa porque existem registos desportivos associados. Remove ou arquiva primeiro esses registos através dos fluxos próprios.',dependencies:outcome.dependencies},{status:409});
 return NextResponse.json({success:true,deletedId:id});
}
