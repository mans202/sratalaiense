import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { prisma } from '../../../lib/db';
import { currentUser, sessionContext } from '../../../lib/session';
import { currentClubScope } from '../../../lib/tenant-context';
import { canPerformClubAction } from '../../../lib/club-permissions';
import { guardianCanAccessAthlete } from '../../../lib/guardian-access';
import { parseServerPagination, serverPaginationMetadata } from '../../../lib/server-pagination';

export async function GET(req: NextRequest) {
  const user = await currentUser();
  if (!user || !['SUPER_ADMIN', 'CLUB_MANAGER', 'ADMIN', 'COORDINATOR', 'ADMINISTRATIVE', 'COACH', 'GUARDIAN'].includes(user.role))
    return NextResponse.json({ error: 'Acesso negado' }, { status: 403 });

  const session = await sessionContext();
  if (!session || session.user.id !== user.id)
    return NextResponse.json({ error: 'Sessão inválida' }, { status: 403 });

  const globalAdmin = user.role === 'SUPER_ADMIN' && !session.impersonator;
  const scope = globalAdmin ? null : await currentClubScope(user.id);
  if (!globalAdmin && !scope)
    return NextResponse.json({ error: 'Clube não autorizado' }, { status: 403 });

  const role = scope?.role ?? user.role;
  const isGuardian = role === 'GUARDIAN';
  if (!['SUPER_ADMIN', 'CLUB_MANAGER', 'ADMIN', 'COORDINATOR', 'ADMINISTRATIVE', 'COACH', 'GUARDIAN'].includes(role))
    return NextResponse.json({ error: 'Acesso negado' }, { status: 403 });

  if (scope && !isGuardian) {
    const checks = await Promise.all([
      canPerformClubAction({ userId: user.id, clubId: scope.clubId, role: scope.role, area: 'ATHLETES', action: 'VIEW' }),
      canPerformClubAction({ userId: user.id, clubId: scope.clubId, role: scope.role, area: 'EVALUATIONS', action: 'VIEW' }),
    ]);
    if (checks.some(value => !value))
      return NextResponse.json({ error: 'Sem permissão para consultar o histórico do atleta' }, { status: 403 });
  }

  const athleteId = req.nextUrl.searchParams.get('athleteId') || '';
  if (!athleteId) return NextResponse.json({ error: 'Atleta obrigatório' }, { status: 400 });

  const athlete = await prisma.athlete.findUnique({
    where: { id: athleteId, ...(scope ? { clubId: scope.clubId } : {}) },
    select: {
      id: true,
      name: true,
      fullName: true,
      displayName: true,
      photoDataUrl: true,
      guardians: { select: { userId: true } },
      memberships: {
        where: scope ? { team: { clubId: scope.clubId } } : {},
        select: { team: { select: { id: true, name: true, season: true, coaches: { select: { userId: true } } } } },
      },
    },
  });
  if (!athlete) return NextResponse.json({ error: 'Atleta não encontrado' }, { status: 404 });
  if (isGuardian && !guardianCanAccessAthlete(user.id, athlete.guardians))
    return NextResponse.json({ error: 'Acesso negado' }, { status: 403 });

  const coachTeamIds = role === 'COACH'
    ? athlete.memberships.filter(m => m.team.coaches.some(c => c.userId === user.id)).map(m => m.team.id)
    : null;
  if (role === 'COACH' && (!coachTeamIds || coachTeamIds.length === 0))
    return NextResponse.json({ error: 'Acesso negado' }, { status: 403 });

  const visibleMemberships = coachTeamIds
    ? athlete.memberships.filter(m => coachTeamIds.includes(m.team.id))
    : athlete.memberships;
  const visibleTeamIds = visibleMemberships.map(m => m.team.id);

  const baseEvaluationWhere: Prisma.EvaluationWhereInput = {
    athleteId,
    deletedAt: null,
    ...(scope ? { team: { clubId: scope.clubId } } : {}),
    ...(coachTeamIds ? { teamId: { in: coachTeamIds } } : {}),
    ...(isGuardian
      ? { status: 'PUBLISHED' as const }
      : ['SUPER_ADMIN', 'ADMIN', 'COORDINATOR', 'ADMINISTRATIVE'].includes(role)
        ? {}
        : { OR: [{ status: 'PUBLISHED' as const }, { authorId: user.id }] }),
  };
  const selectedSeason = req.nextUrl.searchParams.get('season')?.trim() || '';
  const evaluationWhere: Prisma.EvaluationWhereInput = selectedSeason
    ? { AND: [baseEvaluationWhere, { team: { season: selectedSeason } }] }
    : baseEvaluationWhere;
  const requestedEvaluationPage = parseServerPagination(
    new URLSearchParams({
      page: req.nextUrl.searchParams.get('evaluationPage') || '1',
      pageSize: req.nextUrl.searchParams.get('evaluationPageSize') || '10',
    }),
    { defaultPageSize: 10, maxPageSize: 100 },
  );
  const [evaluationTotal, publishedTotal, evaluationSeasonRows] = await Promise.all([
    prisma.evaluation.count({ where: evaluationWhere }),
    prisma.evaluation.count({ where: { AND: [evaluationWhere, { status: 'PUBLISHED' }] } }),
    prisma.evaluation.findMany({
      where: baseEvaluationWhere,
      select: { teamId: true, team: { select: { season: true } } },
      distinct: ['teamId'],
      take: 1000,
    }),
  ]);
  const evaluationTotalPages = Math.max(1, Math.ceil(evaluationTotal / requestedEvaluationPage.pageSize));
  const evaluationPage = Math.min(requestedEvaluationPage.page, evaluationTotalPages);
  const evaluationSkip = (evaluationPage - 1) * requestedEvaluationPage.pageSize;
  const evaluationSelect = {
    id: true,
    status: true,
    createdAt: true,
    author: { select: { name: true } },
    team: { select: { name: true, season: true } },
    scores: { select: { criterion: true, score: true } },
  } as const;
  const [evaluations, latestPublished, evolutionRows] = await Promise.all([
    prisma.evaluation.findMany({
      where: evaluationWhere,
      select: evaluationSelect,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: evaluationSkip,
      take: requestedEvaluationPage.pageSize,
    }),
    prisma.evaluation.findMany({
      where: { AND: [evaluationWhere, { status: 'PUBLISHED' }] },
      select: evaluationSelect,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 2,
    }),
    prisma.evaluation.findMany({
      where: { AND: [evaluationWhere, { status: 'PUBLISHED' }] },
      select: {
        id: true,
        createdAt: true,
        team: { select: { name: true, season: true } },
        scores: { select: { criterion: true, score: true } },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 1000,
    }),
  ]);
  const evaluationSeasons = [...new Set(evaluationSeasonRows.map(row => row.team?.season).filter((value): value is string => !!value))].sort().reverse();
  const seasons = [...new Map(visibleMemberships.map(m => [m.team.id, {
    id: m.team.id, name: m.team.name, season: m.team.season,
  }])).values()].sort((a, b) => a.season.localeCompare(b.season) || a.name.localeCompare(b.name));
  const chronologicalEvolutionRows = [...evolutionRows].reverse();
  const criteria = [...new Set(chronologicalEvolutionRows.flatMap(e => e.scores.map(s => s.criterion)))].sort();
  const evolution = criteria.map(criterion => ({
    criterion,
    history: chronologicalEvolutionRows.flatMap(e => e.scores
      .filter(s => s.criterion === criterion)
      .map(s => ({ date: e.createdAt, season: e.team?.season ?? 'Sem época', team: e.team?.name ?? 'Sem equipa', score: s.score }))),
  }));
  const evaluationPagination = serverPaginationMetadata(evaluationPage, requestedEvaluationPage.pageSize, evaluationTotal);
  const matchStats = await prisma.matchPlayerStat.findMany({
    where: {
      athleteId,
      played: true,
      ...(coachTeamIds ? {
        // A coach may see this athlete's cross-team appearance only when the
        // call-up explicitly originates from one of the coach's assigned teams.
        // Keep ordinary matches for assigned teams visible as before.
        OR: [
          { match: { teamId: { in: coachTeamIds } } },
          { calledUp: true, sourceTeamId: { in: coachTeamIds } },
        ],
      } : {}),
      match: {
        status: 'COMPLETED',
        sheetStatus: 'CLOSED',
        archivedAt: null,
        ...(scope ? { clubId: scope.clubId, team: { clubId: scope.clubId } } : {}),
      },
    },
    select: {
      minutes: true, goals: true, assists: true, rating: true, starter: true,
      match: { select: { id: true, kickoff: true, opponent: true, team: { select: { name: true, season: true } } } },
    },
    orderBy: { match: { kickoff: 'desc' } },
  });

  return NextResponse.json({
    athlete: { id: athlete.id, name: athlete.name, fullName: athlete.fullName, displayName: athlete.displayName, photoDataUrl: athlete.photoDataUrl },
    seasons,
    evaluations,
    evaluationPagination,
    evaluationStats: { total: evaluationTotal, published: publishedTotal, criteriaCount: criteria.length },
    evaluationSeasons,
    latestPublished: latestPublished[0] || null,
    previousPublished: latestPublished[1] || null,
    evolution,
    evolutionTruncated: evolutionRows.length === 1000,
    matchStats,
  });
}
