import { NextRequest, NextResponse } from 'next/server';
import { Prisma, Role } from '@prisma/client';
import { prisma } from '../../../../../lib/db';
import { sessionContext } from '../../../../../lib/session';
import { currentClubScope } from '../../../../../lib/tenant-context';
import { canAssignRole, canManageUser, mayChangeOwnAccess, mayManageProtectedGlobalAdmin } from '../../../../../lib/user-admin-policy';
import { canPerformClubAction } from '../../../../../lib/club-permissions';
import { writeSportsAudit } from '../../../../../lib/sports-audit';

const roles: Role[] = ['SUPER_ADMIN','CLUB_MANAGER','ADMIN', 'COORDINATOR', 'ADMINISTRATIVE', 'COACH', 'GUARDIAN'];
const select = { id: true, name: true, email: true, role: true, isActive: true } as const;
type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  const session = await sessionContext();
  const actor = session?.user;
  if (!actor || !['SUPER_ADMIN','CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE'].includes(actor.role))
    return NextResponse.json({ error: 'Acesso negado' }, { status: 403 });
  const global = actor.role === 'SUPER_ADMIN' && !session?.impersonator;
  const scope = global ? null : await currentClubScope(actor.id);
  if (!global && (!scope || !['CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE'].includes(scope.role))) return NextResponse.json({ error: 'Clube não autorizado' }, { status: 403 });
  const { id } = await params;
  if (!id || id.length > 100) return NextResponse.json({ error: 'Identificador inválido' }, { status: 400 });
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object' || Array.isArray(body))
    return NextResponse.json({ error: 'Pedido inválido' }, { status: 400 });
  const keys = Object.keys(body);
  if (!keys.length || keys.some(key => !['name', 'email', 'role', 'isActive', 'clubId'].includes(key)))
    return NextResponse.json({ error: 'Campos inválidos' }, { status: 400 });
  if (!global && !await canPerformClubAction({userId:actor.id,clubId:scope!.clubId,role:scope!.role,area:'USERS',action:body.role!==undefined?'MANAGE':'UPDATE'}))
    return NextResponse.json({ error: 'Sem permissão' }, { status: 403 });
  const changes: { name?: string; email?: string; role?: Role; isActive?: boolean } = {};
  const requestedClubId = body.clubId;
  if ('clubId' in body && (!global || typeof requestedClubId !== 'string' || !requestedClubId || !await prisma.club.findFirst({where:{id:requestedClubId,isActive:true},select:{id:true}})))
    return NextResponse.json({ error: 'Clube inválido ou alteração não autorizada' }, { status: 403 });
  if ('name' in body) {
    if (typeof body.name !== 'string' || !body.name.trim() || body.name.trim().length > 120)
      return NextResponse.json({ error: 'Nome inválido' }, { status: 400 });
    changes.name = body.name.trim();
  }
  if ('email' in body) {
    if (typeof body.email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim()) || body.email.trim().length > 254)
      return NextResponse.json({ error: 'Email inválido' }, { status: 400 });
    changes.email = body.email.trim().toLowerCase();
  }
  if ('role' in body) {
    if (!roles.includes(body.role) || !canAssignRole(scope?.role ?? actor.role, body.role))
      return NextResponse.json({ error: 'Perfil não permitido' }, { status: 403 });
    changes.role = body.role;
  }
  if ('isActive' in body) {
    if (typeof body.isActive !== 'boolean')
      return NextResponse.json({ error: 'Estado inválido' }, { status: 400 });
    changes.isActive = body.isActive;
  }
  try {
    const user = await prisma.$transaction(async tx => {
      const target = await tx.user.findUnique({ where: { id }, select });
      if (!target) return null;
      if (scope && await tx.clubMembership.count({ where: { clubId: scope.clubId, userId: id, isActive: true } }) === 0) return null;
      // User fields and the legacy role are global, not per-club. Prevent a local
      // administrator from mutating a shared account used by another club.
      if (scope && await tx.clubMembership.count({ where: { userId: id, isActive: true } }) > 1) throw new Error('SHARED_ACCOUNT');
      if (!mayManageProtectedGlobalAdmin(actor.id, id, actor.role, target.email) ||
          !canManageUser(scope?.role ?? actor.role, target.role) ||
          !mayChangeOwnAccess(actor.id, id, changes, target.role))
        throw new Error('FORBIDDEN');
      if (target.role === 'ADMIN' && (changes.role && changes.role !== 'ADMIN' || changes.isActive === false) && target.isActive) {
        const count = await tx.user.count({ where: { role: 'ADMIN', isActive: true } });
        if (count <= 1) throw new Error('LAST_ADMIN');
      }
      if (changes.role) await tx.clubMembership.updateMany({where:{userId:id,isActive:true},data:{role:changes.role}});
      if (typeof requestedClubId === 'string') {
        await tx.clubMembership.updateMany({where:{userId:id,isActive:true,clubId:{not:requestedClubId}},data:{isActive:false}});
        await tx.clubMembership.upsert({where:{clubId_userId:{clubId:requestedClubId,userId:id}},create:{clubId:requestedClubId,userId:id,role:changes.role ?? target.role,isActive:true},update:{role:changes.role ?? target.role,isActive:true}});
      }
      const updated = await tx.user.update({ where: { id }, data: changes, select });
      await writeSportsAudit(tx, {
        clubId: scope?.clubId ?? null, actorId: actor.id, entityType: 'USER', entityId: id,
        action: 'UPDATED', before: { role: target.role, isActive: target.isActive },
        after: { role: updated.role, isActive: updated.isActive },
        metadata: { changedFields: keys, clubAssociationChanged: typeof requestedClubId === 'string' },
      });
      return updated;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    if (!user) return NextResponse.json({ error: 'Utilizador não encontrado' }, { status: 404 });
    return NextResponse.json({ user });
  } catch (error) {
    if (error instanceof Error && error.message === 'FORBIDDEN')
      return NextResponse.json({ error: 'Não podes alterar esta conta ou os teus próprios privilégios' }, { status: 403 });
    if (error instanceof Error && error.message === 'SHARED_ACCOUNT')
      return NextResponse.json({ error: 'Conta partilhada entre clubes; gestão global necessária' }, { status: 409 });
    if (error instanceof Error && error.message === 'LAST_ADMIN')
      return NextResponse.json({ error: 'É obrigatório manter um administrador ativo' }, { status: 409 });
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')
      return NextResponse.json({ error: 'Email já registado' }, { status: 409 });
    return NextResponse.json({ error: 'Não foi possível atualizar o utilizador' }, { status: 500 });
  }
}
