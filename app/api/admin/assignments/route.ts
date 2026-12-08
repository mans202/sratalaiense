import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '../../../../lib/db';
import { sessionContext } from '../../../../lib/session';
import { currentClubScope } from '../../../../lib/tenant-context';
import { canPerformClubAction, type Action } from '../../../../lib/club-permissions';
import { canAccessSportsAdministration } from '../../../../lib/sports-admin-access';
import { writeSportsAudit } from '../../../../lib/sports-audit';

const denied = () => NextResponse.json({ error: 'Acesso negado' }, { status: 403 });
async function access(action: Action = 'VIEW') {
  const session = await sessionContext();
  if (!session || session.impersonator || !session.user.isActive || !canAccessSportsAdministration(session.user.role)) return null;
  if (session.user.role === 'SUPER_ADMIN') return { global: true, clubId: null, canEdit: true, role:'SUPER_ADMIN', userId:session.user.id };
  const scope = await currentClubScope(session.user.id);
  if (!scope || !await canPerformClubAction({userId:session.user.id,clubId:scope.clubId,role:scope.role,area:'TEAMS',action})) return null;
  return { global: false, clubId: scope.clubId, canEdit: action !== 'VIEW', role:scope.role, userId:session.user.id };
}
export async function GET() {
  const scope = await access('VIEW');
  if (!scope) return denied();
  const teamWhere = scope.global ? {} : {
    clubId: scope.clubId!,
    ...(scope.role === 'COACH' ? { coaches: { some: { userId: scope.userId } } } : {}),
    ...(scope.role === 'GUARDIAN' ? { members: { some: { athlete: { guardians: { some: { userId: scope.userId } } } } } } : {}),
  };
  const [memberships, coaches, users] = await Promise.all([
    prisma.teamMembership.findMany({ where: { team: teamWhere, ...(scope.role === 'GUARDIAN' ? { athlete: { guardians: { some: { userId: scope.userId } } } } : {}) }, include: { athlete: { select: { id: true, name: true } } } }),
    scope.role === 'GUARDIAN' ? Promise.resolve([]) : prisma.coachAssignment.findMany({ where: { team: teamWhere }, include: { user: { select: { id: true, name: true, email: true } } } }),
    scope.global || ['CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE','COACH'].includes(scope.role!)
      ? prisma.user.findMany({ where: { role: 'COACH', isActive: true, ...(scope.global ? {} : { clubMemberships: { some: { clubId: scope.clubId!, role: 'COACH', isActive: true } } }) }, select: { id: true, name: true, email: true } })
      : Promise.resolve([]),
  ]);
  const canCreate = scope.global || await canPerformClubAction({userId:scope.userId!,clubId:scope.clubId,role:scope.role!,area:'TEAMS',action:'CREATE'});
  const canDelete = scope.global || await canPerformClubAction({userId:scope.userId!,clubId:scope.clubId,role:scope.role!,area:'TEAMS',action:'DELETE'});
  return NextResponse.json({ memberships, coaches, users, canCreate, canDelete });
}
async function mutate(req: NextRequest, remove: boolean) {
  const scope = await access(remove ? 'DELETE' : 'CREATE');
  if (!scope) return denied();
  const b = await req.json().catch(() => null);
  const teamId = typeof b?.teamId === 'string' ? b.teamId.trim() : '';
  const targetId = typeof b?.targetId === 'string' ? b.targetId.trim() : '';
  if (!teamId || teamId.length > 100 || !targetId || targetId.length > 100 || !['athlete', 'coach'].includes(b?.kind)) return NextResponse.json({ error: 'Dados inválidos' }, { status: 400 });
  const team = await prisma.team.findUnique({ where: { id: teamId }, select: { clubId: true } });
  if (!team || !team.clubId || (!scope.global && team.clubId !== scope.clubId)) return NextResponse.json({ error: 'Equipa não encontrada' }, { status: 404 });
  if (!scope.global && !await canPerformClubAction({userId:scope.userId!,clubId:team.clubId,role:scope.role!,area:'TEAMS',action:remove?'DELETE':'CREATE',teamId}))
    return denied();
  if (b.kind === 'coach') {
    if (!scope.global && !['CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE'].includes(scope.role!)) return denied();
    const member = await prisma.clubMembership.findUnique({ where: { clubId_userId: { clubId: team.clubId, userId: targetId } }, include: { user: { select: { isActive: true } } } });
    if (!member || !member.isActive || !member.user.isActive || member.role !== 'COACH') return NextResponse.json({ error: 'Treinador não pertence ao clube' }, { status: 403 });
    await prisma.$transaction(async tx => {
      const key = { teamId_userId: { teamId, userId: targetId } };
      const previous = await tx.coachAssignment.findUnique({ where: key, select: { teamId: true, userId: true } });
      if (remove) await tx.coachAssignment.deleteMany({ where: { teamId, userId: targetId } });
      else if (!previous) await tx.coachAssignment.create({ data: { teamId, userId: targetId } });
      if ((remove && previous) || (!remove && !previous)) await writeSportsAudit(tx, {
        clubId: team.clubId, actorId: scope.userId!, entityType: 'COACH_ASSIGNMENT',
        entityId: `${teamId}:${targetId}`, action: remove ? 'REMOVED' : 'ASSIGNED',
        before: previous, after: remove ? null : { teamId, userId: targetId },
        metadata: { kind: 'coach', teamId, targetId },
      });
    });
  } else {
    const athlete = await prisma.athlete.findUnique({ where: { id: targetId }, select: { clubId: true } });
    if (!athlete || athlete.clubId !== team.clubId) return NextResponse.json({ error: 'Atleta não pertence ao clube' }, { status: 403 });
    await prisma.$transaction(async tx => {
      const key = { teamId_athleteId: { teamId, athleteId: targetId } };
      const previous = await tx.teamMembership.findUnique({ where: key, select: { teamId: true, athleteId: true } });
      if (remove) await tx.teamMembership.deleteMany({ where: { teamId, athleteId: targetId } });
      else if (!previous) await tx.teamMembership.create({ data: { teamId, athleteId: targetId } });
      if ((remove && previous) || (!remove && !previous)) await writeSportsAudit(tx, {
        clubId: team.clubId, actorId: scope.userId!, entityType: 'TEAM_MEMBERSHIP',
        entityId: `${teamId}:${targetId}`, action: remove ? 'REMOVED' : 'ASSIGNED',
        before: previous, after: remove ? null : { teamId, athleteId: targetId },
        metadata: { kind: 'athlete', teamId, targetId },
      });
    });
  }
  return NextResponse.json({ ok: true });
}
export async function POST(req: NextRequest) { return mutate(req, false); }
export async function DELETE(req: NextRequest) { return mutate(req, true); }
