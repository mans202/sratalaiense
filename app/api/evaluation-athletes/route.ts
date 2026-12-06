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
  const athletes = await prisma.athlete.findMany({
    where: {
      isActive: true,
      ...(scope ? { clubId: scope.clubId } : {}),
      ...(!privileged ? { memberships: { some: { team: {
        coaches: { some: { userId: user.id } },
        ...(scope ? { clubId: scope.clubId } : {}),
      } } } } : {}),
    },
    select: { id: true, name: true, fullName: true, displayName: true, birthDate: true, memberships: { select: { team: {
      select: { id: true, name: true, season: true, clubId: true, coaches: { select: { userId: true } } },
    } } } },
    orderBy: { name: 'asc' },
  });
  return NextResponse.json({ athletes: athletes.map(a => ({
    id: a.id, name: a.name, fullName: a.fullName, displayName: a.displayName, birthDate: a.birthDate?.toISOString() ?? null,
    teams: a.memberships
      .filter(m => (!scope || m.team.clubId === scope.clubId) &&
        (privileged || m.team.coaches.some(c => c.userId === user.id)))
      .map(m => ({ id: m.team.id, name: m.team.name, season: m.team.season })),
  })) });
}
