import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '../../../lib/db';
import { currentUser, sessionContext } from '../../../lib/session';
import { currentClubScope } from '../../../lib/tenant-context';
import { canPerformClubAction } from '../../../lib/club-permissions';
import { guardianCanAccessAthlete } from '../../../lib/guardian-access';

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

  const evaluations = await prisma.evaluation.findMany({
    where: {
      athleteId,
      deletedAt: null,
      ...(scope ? { team: { clubId: scope.clubId } } : {}),
      ...(coachTeamIds ? { teamId: { in: coachTeamIds } } : {}),
      ...(isGuardian
        ? { status: 'PUBLISHED' }
        : ['SUPER_ADMIN', 'ADMIN', 'COORDINATOR', 'ADMINISTRATIVE'].includes(role)
          ? {}
          : { OR: [{ status: 'PUBLISHED' }, { authorId: user.id }] }),
    },
    select: {
      id: true,
      status: true,
      createdAt: true,
      author: { select: { name: true } },
      team: { select: { name: true, season: true } },
      scores: { select: { criterion: true, score: true } },
    },
    orderBy: { createdAt: 'asc' },
  });

  const seasons = [...new Map(visibleMemberships.map(m => [m.team.id, {
    id: m.team.id, name: m.team.name, season: m.team.season,
  }])).values()].sort((a, b) => a.season.localeCompare(b.season) || a.name.localeCompare(b.name));

  const published = evaluations.filter(e => e.status === 'PUBLISHED');
  const criteria = [...new Set(published.flatMap(e => e.scores.map(s => s.criterion)))].sort();
  const evolution = criteria.map(criterion => ({
    criterion,
    history: published.flatMap(e => e.scores
      .filter(s => s.criterion === criterion)
      .map(s => ({ date: e.createdAt, season: e.team?.season ?? 'Sem época', team: e.team?.name ?? 'Sem equipa', score: s.score }))),
  }));

  const matchStats = await prisma.matchPlayerStat.findMany({
    where: {
      athleteId,
      played: true,
      match: {
        status: 'COMPLETED',
        sheetStatus: 'CLOSED',
        archivedAt: null,
        ...(scope ? { clubId: scope.clubId, team: { clubId: scope.clubId } } : {}),
        ...(coachTeamIds ? { teamId: { in: coachTeamIds } } : {}),
        ...(isGuardian ? { teamId: { in: visibleTeamIds } } : {}),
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
    evolution,
    matchStats,
  });
}
