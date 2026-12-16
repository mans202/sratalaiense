import { NextResponse } from 'next/server';
import { prisma } from '../../../lib/db';
import { currentUser } from '../../../lib/session';
import { currentClubScope } from '../../../lib/tenant-context';
import { canPerformClubAction } from '../../../lib/club-permissions';

export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Acesso negado' }, { status: 403 });
  const scope = user.role === 'SUPER_ADMIN' ? null : await currentClubScope(user.id);
  if (user.role !== 'SUPER_ADMIN' && !scope) return NextResponse.json({ error: 'Clube não autorizado' }, { status: 403 });
  const role = scope?.role ?? user.role;
  if (!['SUPER_ADMIN','CLUB_MANAGER','ADMIN', 'COORDINATOR', 'ADMINISTRATIVE', 'COACH'].includes(role))
    return NextResponse.json({ error: 'Acesso negado' }, { status: 403 });
  if (scope) {
    const checks = await Promise.all([
      canPerformClubAction({ userId: user.id, clubId: scope.clubId, role: scope.role, area: 'ATHLETES', action: 'VIEW' }),
      canPerformClubAction({ userId: user.id, clubId: scope.clubId, role: scope.role, area: 'EVALUATIONS', action: 'VIEW' }),
    ]);
    if (checks.some(value => !value)) return NextResponse.json({ error: 'Sem permissão para consultar atletas para avaliação' }, { status: 403 });
  }
  const privileged = ['SUPER_ADMIN','CLUB_MANAGER','ADMIN', 'COORDINATOR', 'ADMINISTRATIVE'].includes(role);
  // Coaches may evaluate any active athlete in their own club, but only in
  // the context of a team assigned to them. Never return another club's data.
  const coachTeams = !privileged && scope ? await prisma.team.findMany({
    where: { clubId: scope.clubId, coaches: { some: { userId: user.id } } },
    select: { id: true, name: true, season: true },
    orderBy: [{ season: 'desc' }, { name: 'asc' }],
  }) : [];
  const athletes = await prisma.athlete.findMany({
    where: {
      isActive: true,
      ...(scope ? { clubId: scope.clubId } : {}),
      ...(privileged ? {} : { clubId: scope!.clubId }),
    },
    select: { id: true, name: true, fullName: true, displayName: true, birthDate: true, memberships: { select: { team: {
      select: { id: true, name: true, season: true, clubId: true, coaches: { select: { userId: true } } },
    } } } },
    orderBy: { name: 'asc' },
  });
  return NextResponse.json({ athletes: athletes.map(a => ({
    id: a.id, name: a.name, fullName: a.fullName, displayName: a.displayName, birthDate: a.birthDate?.toISOString() ?? null,
    teams: privileged
      ? a.memberships.filter(m => !scope || m.team.clubId === scope.clubId).map(m => ({ id: m.team.id, name: m.team.name, season: m.team.season }))
      : coachTeams,
  })) });
}
