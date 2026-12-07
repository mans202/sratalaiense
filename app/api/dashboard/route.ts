import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '../../../lib/db';
import { currentUser, sessionContext } from '../../../lib/session';
import { currentClubScope } from '../../../lib/tenant-context';
import { canAccessDashboard } from '../../../lib/sports-policy';
import { canPerformClubAction } from '../../../lib/club-permissions';
import {
  monthlyDashboardAttendance,
  monthlyDashboardEvaluations,
  summarizeDashboardAttendance,
  summarizeDashboardEvaluations,
  summarizeDashboardMatches,
  summarizeDashboardPlayerStats,
  summarizeDashboardCriterionEvolution,
} from '../../../lib/dashboard-analytics';

function dateRange(req: NextRequest) {
  const fromValue = req.nextUrl.searchParams.get('from') || '';
  const toValue = req.nextUrl.searchParams.get('to') || '';
  const valid = (value: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  };
  if ((fromValue && !valid(fromValue)) || (toValue && !valid(toValue))) return { error: 'Intervalo de datas inválido.' } as const;
  const from = fromValue ? new Date(`${fromValue}T00:00:00.000Z`) : null;
  const to = toValue ? new Date(`${toValue}T00:00:00.000Z`) : null;
  if (from && to && from > to) return { error: 'A data inicial não pode ser posterior à data final.' } as const;
  const range = from || to ? {
    ...(from ? { gte: from } : {}),
    ...(to ? { lt: new Date(to.getTime() + 24 * 60 * 60 * 1000) } : {}),
  } : undefined;
  return { range, from: fromValue || null, to: toValue || null } as const;
}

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

  const [canViewTeams, canViewAthletes, canViewEvaluations, canViewTraining, canViewMatches] = globalAdmin
    ? [true, true, true, true, true]
    : await Promise.all([
      canPerformClubAction({ userId: user.id, clubId: scope!.clubId, role: scope!.role, area: 'TEAMS', action: 'VIEW' }),
      canPerformClubAction({ userId: user.id, clubId: scope!.clubId, role: scope!.role, area: 'ATHLETES', action: 'VIEW' }),
      canPerformClubAction({ userId: user.id, clubId: scope!.clubId, role: scope!.role, area: 'EVALUATIONS', action: 'VIEW' }),
      canPerformClubAction({ userId: user.id, clubId: scope!.clubId, role: scope!.role, area: 'TRAINING', action: 'VIEW' }),
      canPerformClubAction({ userId: user.id, clubId: scope!.clubId, role: scope!.role, area: 'MATCHES', action: 'VIEW' }),
    ]);
  if (!canViewTeams && !canViewAthletes && !canViewEvaluations && !canViewTraining && !canViewMatches)
    return NextResponse.json({ error: 'Sem permissões para consultar os dados do painel.' }, { status: 403 });

  const season = req.nextUrl.searchParams.get('season') || '';
  const teamId = req.nextUrl.searchParams.get('teamId') || '';
  const dates = dateRange(req);
  if ('error' in dates) return NextResponse.json({ error: dates.error }, { status: 400 });
  if (season && !/^20\d{2}\/20\d{2}$/.test(season))
    return NextResponse.json({ error: 'Época inválida' }, { status: 400 });

  const isAdmin = role !== 'COACH';
  const baseTeamScope = {
    ...(scope ? { clubId: scope.clubId } : {}),
    ...(isAdmin ? {} : { coaches: { some: { userId: user.id } } }),
  };
  if (teamId && !canViewTeams) return NextResponse.json({ error: 'Sem permissão para filtrar por equipa.' }, { status: 403 });
  const [availableTeams, teams] = await Promise.all([
    canViewTeams
      ? prisma.team.findMany({ where: { ...baseTeamScope, ...(season ? { season } : {}) }, select: { id: true, name: true, season: true }, orderBy: [{ season: 'desc' }, { name: 'asc' }] })
      : Promise.resolve([]),
    prisma.team.findMany({
      where: { ...baseTeamScope, ...(season ? { season } : {}), ...(teamId ? { id: teamId } : {}) },
      select: {
        id: true, name: true, season: true,
        members: { select: { athleteId: true, athlete: { select: { isActive: true, clubId: true } } } },
        coaches: {
          ...(scope ? { where: { user: { clubMemberships: { some: { clubId: scope.clubId, isActive: true } } } } } : {}),
          select: { userId: true },
        },
      },
      orderBy: [{ season: 'desc' }, { name: 'asc' }],
    }),
  ]);
  if (teamId && teams.length === 0)
    return NextResponse.json({ error: 'Equipa não autorizada.' }, { status: 403 });

  const availableSeasons = canViewTeams ? await prisma.team.findMany({
    where: baseTeamScope,
    select: { season: true },
    distinct: ['season'],
    orderBy: { season: 'desc' },
  }) : [];
  const teamIds = teams.map((team) => team.id);
  const isVisibleMember = (member: { athlete: { isActive: boolean; clubId: string | null } }) =>
    member.athlete.isActive && (!scope || member.athlete.clubId === scope.clubId);
  const athleteIds = [...new Set(teams.flatMap((team) => team.members.filter(isVisibleMember).map((member) => member.athleteId)))];
  const dateFilter = dates.range;
  const [activeAthletes, evaluations, trainingSessions, matches, playerStatRows] = await Promise.all([
    canViewAthletes && athleteIds.length
      ? prisma.athlete.count({ where: { id: { in: athleteIds }, isActive: true, ...(scope ? { clubId: scope.clubId } : {}) } })
      : Promise.resolve(0),
    canViewEvaluations && teamIds.length
      ? prisma.evaluation.findMany({
        where: {
          teamId: { in: teamIds },
          deletedAt: null,
          ...(scope ? { team: { clubId: scope.clubId }, athlete: { clubId: scope.clubId } } : {}),
          ...(dateFilter ? { createdAt: dateFilter } : {}),
          ...(isAdmin ? {} : { OR: [{ status: 'PUBLISHED' as const }, { authorId: user.id }] }),
        },
        select: { id: true, status: true, createdAt: true, athleteId: true, teamId: true, scores: { select: { criterion: true, score: true } } },
        orderBy: { createdAt: 'desc' },
        take: 2000,
      })
      : Promise.resolve([]),
    canViewTraining && teamIds.length
      ? prisma.trainingSession.findMany({
        where: { teamId: { in: teamIds }, ...(scope ? { clubId: scope.clubId } : {}), ...(dateFilter ? { startsAt: dateFilter } : {}) },
        select: {
          id: true, teamId: true, startsAt: true, status: true,
          attendance: {
            ...(scope ? { where: { athlete: { clubId: scope.clubId } } } : {}),
            select: { participation: true },
          },
        },
        orderBy: { startsAt: 'asc' },
        take: 3000,
      })
      : Promise.resolve([]),
    canViewMatches && teamIds.length
      ? prisma.match.findMany({
        where: { teamId: { in: teamIds }, ...(scope ? { clubId: scope.clubId } : {}), ...(dateFilter ? { kickoff: dateFilter } : {}), archivedAt: null, OR: [{ status: { not: 'COMPLETED' } }, { status: 'COMPLETED', sheetStatus: 'CLOSED' }] },
        select: { id: true, teamId: true, kickoff: true, status: true, goalsFor: true, goalsAgainst: true },
        orderBy: { kickoff: 'asc' },
        take: 3000,
      })
      : Promise.resolve([]),
    canViewMatches && canViewAthletes && teamIds.length
      ? prisma.matchPlayerStat.findMany({
        where: {
          played: true,
          ...(scope ? { athlete: { clubId: scope.clubId } } : {}),
          match: { teamId: { in: teamIds }, status: 'COMPLETED', sheetStatus: 'CLOSED', archivedAt: null, ...(scope ? { clubId: scope.clubId } : {}), ...(dateFilter ? { kickoff: dateFilter } : {}) },
        },
        select: { minutes: true, goals: true, assists: true, athleteId: true, match: { select: { teamId: true } }, athlete: { select: { name: true, fullName: true, jerseyNumber: true } } },
        take: 6000,
      })
      : Promise.resolve([]),
  ]);

  const evaluationSummary = summarizeDashboardEvaluations(evaluations);
  const teamSeasonById = new Map(teams.map(team => [team.id, team.season]));
  const criterionEvolution = summarizeDashboardCriterionEvolution(evaluations.flatMap(evaluation => {
    if (!evaluation.teamId) return [];
    const teamSeason = teamSeasonById.get(evaluation.teamId);
    if (!teamSeason) return [];
    return [{ teamId: evaluation.teamId, season: teamSeason, status: evaluation.status, scores: evaluation.scores }];
  }));
  const trainingSummary = summarizeDashboardAttendance(trainingSessions);
  const matchSummary = summarizeDashboardMatches(matches);
  const playerStats = summarizeDashboardPlayerStats(playerStatRows.map((row) => ({
    teamId: row.match.teamId, athleteId: row.athleteId, name: row.athlete.name, fullName: row.athlete.fullName,
    jerseyNumber: row.athlete.jerseyNumber, minutes: row.minutes, goals: row.goals, assists: row.assists,
  })));
  const visibleTeams = canViewTeams ? teams : [];
  const coachCount = canViewTeams ? new Set(teams.flatMap((team) => team.coaches.map((coach) => coach.userId))).size : 0;
  const seasons = [...new Set(visibleTeams.map((team) => team.season))].sort().reverse().map((value) => ({
    season: value,
    teams: visibleTeams.filter((team) => team.season === value).length,
    athletes: canViewAthletes ? new Set(visibleTeams.filter((team) => team.season === value).flatMap((team) => team.members.filter(isVisibleMember).map((member) => member.athleteId))).size : 0,
  }));
  const teamSummaries = visibleTeams.map((team) => {
    const teamTraining = trainingSessions.filter((item) => item.teamId === team.id);
    const teamMatches = matches.filter((item) => item.teamId === team.id);
    const teamEvaluations = evaluations.filter((item) => item.teamId === team.id);
    return {
      id: team.id,
      name: team.name,
      season: team.season,
      athletes: canViewAthletes ? new Set(team.members.filter(isVisibleMember).map((member) => member.athleteId)).size : null,
      trainings: canViewTraining ? summarizeDashboardAttendance(teamTraining) : null,
      matches: canViewMatches ? summarizeDashboardMatches(teamMatches) : null,
      evaluations: canViewEvaluations ? summarizeDashboardEvaluations(teamEvaluations) : null,
      playerLeaders: canViewMatches && canViewAthletes ? playerStats.filter((item) => item.teamId === team.id).slice(0, 5) : [],
    };
  });
  const recent = evaluations.slice(0, 8).map((evaluation) => ({
    id: evaluation.id, athleteId: evaluation.athleteId, status: evaluation.status, date: evaluation.createdAt,
  }));

  const dashboardPayload = {
    version: '0.61',
    filters: { selectedSeason: season, selectedTeamId: teamId, from: dates.from, to: dates.to },
    availableSeasons: availableSeasons.map((item) => item.season),
    seasons,
    availableTeams: canViewTeams ? availableTeams.map(({ id, name, season: teamSeason }) => ({ id, name, season: teamSeason })) : [],
    scope: globalAdmin ? 'GLOBAL' : isAdmin ? 'CLUB' : 'ASSIGNED_TEAMS',
    permissions: { teams: canViewTeams, athletes: canViewAthletes, evaluations: canViewEvaluations, training: canViewTraining, matches: canViewMatches, playerStats: canViewMatches && canViewAthletes },
    counts: {
      teams: canViewTeams ? visibleTeams.length : null,
      athletes: canViewAthletes ? activeAthletes : null,
      coaches: canViewTeams ? coachCount : null,
      evaluations: canViewEvaluations ? evaluationSummary.total : null,
      published: canViewEvaluations ? evaluationSummary.published : null,
      drafts: canViewEvaluations ? evaluationSummary.drafts : null,
    },
    average: canViewEvaluations ? evaluationSummary.average : null,
    training: canViewTraining ? trainingSummary : null,
    attendanceTrend: canViewTraining ? monthlyDashboardAttendance(trainingSessions) : [],
    evaluationTrend: canViewEvaluations ? monthlyDashboardEvaluations(evaluations) : [],
    criterionEvolution: canViewEvaluations ? criterionEvolution : [],
    matches: canViewMatches ? matchSummary : null,
    playerLeaders: canViewMatches && canViewAthletes ? playerStats.slice(0, 8) : [],
    teams: teamSummaries,
    recent: canViewEvaluations && canViewAthletes ? recent : [],
  };
  if (req.nextUrl.searchParams.get('format') === 'csv') {
    const csvCell = (value: string | number | null | undefined) => {
      let text = value === null || value === undefined ? '' : String(value);
      if (['=', '+', '-', '@', '\t', '\r'].some(prefix => text.startsWith(prefix))) text = "'" + text;
      return '"' + text.replace(/"/g, '""') + '"';
    };
    const rows: (string | number | null | undefined)[][] = [[
      'Tipo', 'Época', 'Equipa', 'Atletas', 'Treinos concluídos', 'Assiduidade (%)',
      'Jogos concluídos', 'Vitórias', 'Empates', 'Derrotas', 'Golos marcados',
      'Golos sofridos', 'Avaliações publicadas', 'Média avaliações (/5)',
      'Atleta', 'Minutos', 'Golos', 'Assistências',
    ]];
    for (const team of teamSummaries) {
      rows.push(['Equipa', team.season, team.name, team.athletes, team.trainings?.completed,
        team.trainings?.rate, team.matches?.completed, team.matches?.wins, team.matches?.draws,
        team.matches?.losses, team.matches?.goalsFor, team.matches?.goalsAgainst,
        team.evaluations?.published, team.evaluations?.average]);
      for (const player of team.playerLeaders) rows.push([
        'Atleta', team.season, team.name, null, null, null, null, null, null, null,
        null, null, null, null, player.name, player.minutes, player.goals, player.assists,
      ]);
    }
    const csv = '\uFEFF' + rows.map(row => row.map(csvCell).join(';')).join('\r\n');
    return new NextResponse(csv, { headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="new-game-relatorio-desportivo.csv"',
      'Cache-Control': 'private, no-store',
    }});
  }
  return NextResponse.json(dashboardPayload);
}
