import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '../../../lib/db';
import { currentUser, sessionContext } from '../../../lib/session';
import { currentClubScope } from '../../../lib/tenant-context';
import { canAccessDashboard } from '../../../lib/sports-policy';
import { canPerformClubAction } from '../../../lib/club-permissions';

export async function GET(req: NextRequest) {
  const user = await currentUser();
  if (!user || !canAccessDashboard(user)) return NextResponse.json({ error: 'Acesso negado' }, { status: 403 });
  const session = await sessionContext();
  const globalAdmin = user.role === 'SUPER_ADMIN' && !session?.impersonator;
  const scope = globalAdmin ? null : await currentClubScope(user.id);
  if (!globalAdmin && !scope) return NextResponse.json({ error: 'Clube não autorizado' }, { status: 403 });
  const role = scope?.role ?? user.role;
  if (!['SUPER_ADMIN', 'CLUB_MANAGER', 'ADMIN', 'COORDINATOR', 'ADMINISTRATIVE', 'COACH'].includes(role))
    return NextResponse.json({ error: 'Acesso negado' }, { status: 403 });

  const [canViewTeams, canViewAthletes, canViewEvaluations] = globalAdmin
    ? [true, true, true]
    : await Promise.all([
      canPerformClubAction({ userId: user.id, clubId: scope!.clubId, role: scope!.role, area: 'TEAMS', action: 'VIEW' }),
      canPerformClubAction({ userId: user.id, clubId: scope!.clubId, role: scope!.role, area: 'ATHLETES', action: 'VIEW' }),
      canPerformClubAction({ userId: user.id, clubId: scope!.clubId, role: scope!.role, area: 'EVALUATIONS', action: 'VIEW' }),
    ]);
  if (!canViewTeams && !canViewAthletes && !canViewEvaluations)
    return NextResponse.json({ error: 'Sem permissões para consultar os dados do painel.' }, { status: 403 });

  const isAdmin = role !== 'COACH';
  const season = req.nextUrl.searchParams.get('season') || '';
  if (season && !/^20\d{2}\/20\d{2}$/.test(season))
    return NextResponse.json({ error: 'Época inválida' }, { status: 400 });

  const baseTeamScope = {
    ...(scope ? { clubId: scope.clubId } : {}),
    ...(isAdmin ? {} : { coaches: { some: { userId: user.id } } }),
  };
  const [availableTeams, teams] = await Promise.all([
    canViewTeams ? prisma.team.findMany({
      where: baseTeamScope, select: { season: true }, distinct: ['season'], orderBy: { season: 'desc' },
    }) : Promise.resolve([]),
    prisma.team.findMany({
      where: { ...baseTeamScope, ...(season ? { season } : {}) },
      select: { id: true, name: true, season: true, members: { select: { athleteId: true } }, coaches: { select: { userId: true } } },
      orderBy: [{ season: 'desc' }, { name: 'asc' }],
    }),
  ]);

  const athleteIds = [...new Set(teams.flatMap(team => team.members.map(member => member.athleteId)))];
  const athleteFilter = { id: { in: athleteIds }, ...(scope ? { clubId: scope.clubId } : {}) };
  const evaluationFilter = {
    teamId: { in: teams.map(team => team.id) },
    ...(scope ? { team: { clubId: scope.clubId } } : {}),
    ...(isAdmin ? {} : { OR: [{ status: 'PUBLISHED' as const }, { authorId: user.id }] }),
  };
  const [athletes, evaluations] = await Promise.all([
    canViewAthletes ? prisma.athlete.count({ where: athleteFilter }) : Promise.resolve(0),
    canViewEvaluations ? prisma.evaluation.findMany({
      where: evaluationFilter,
      select: { id: true, status: true, createdAt: true, athleteId: true, scores: { select: { criterion: true, score: true } } },
      orderBy: { createdAt: 'desc' },
    }) : Promise.resolve([]),
  ]);
  const visibleTeams = canViewTeams ? teams : [];
  const coachCount = canViewTeams ? new Set(teams.flatMap(team => team.coaches.map(coach => coach.userId))).size : 0;
  const published = evaluations.filter(evaluation => evaluation.status === 'PUBLISHED');
  const scores = published.flatMap(evaluation => evaluation.scores.map(score => score.score));
  const average = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null;
  const seasons = [...new Set(visibleTeams.map(team => team.season))].sort().reverse().map(value => ({
    season: value,
    teams: visibleTeams.filter(team => team.season === value).length,
    athletes: canViewAthletes ? new Set(visibleTeams.filter(team => team.season === value).flatMap(team => team.members.map(member => member.athleteId))).size : 0,
  }));
  const recent = evaluations.slice(0, 8).map(evaluation => ({
    id: evaluation.id, athleteId: evaluation.athleteId, status: evaluation.status, date: evaluation.createdAt,
  }));
  return NextResponse.json({
    evaluationScope: 'TEAM_SEASON',
    selectedSeason: season,
    availableSeasons: availableTeams.map(team => team.season),
    scope: isAdmin ? 'GLOBAL' : 'ASSIGNED_TEAMS',
    counts: {
      teams: visibleTeams.length, athletes, coaches: coachCount,
      evaluations: evaluations.length, published: published.length, drafts: evaluations.length - published.length,
    },
    average, seasons, recent,
  });
}
