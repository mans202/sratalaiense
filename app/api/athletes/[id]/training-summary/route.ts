import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '../../../../../lib/db';
import { currentUser, sessionContext } from '../../../../../lib/session';
import { currentClubScope } from '../../../../../lib/tenant-context';
import { guardianCanAccessAthlete } from '../../../../../lib/guardian-access';
import { canPerformClubAction } from '../../../../../lib/club-permissions';

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
  const session = await sessionContext();
  if (!session || session.user.id !== user.id) return NextResponse.json({ error: 'Sessão inválida' }, { status: 403 });
  const globalAdmin = user.role === 'SUPER_ADMIN' && !session?.impersonator;
  const scope = globalAdmin ? null : await currentClubScope(user.id);
  if (!globalAdmin && !scope) return NextResponse.json({ error: 'Clube não autorizado' }, { status: 403 });
  const role = scope?.role ?? user.role;
  const { id } = await params;
  const athlete = await prisma.athlete.findUnique({
    where: { id, ...(scope ? { clubId: scope.clubId } : {}) },
    select: { id: true, name: true, fullName: true, displayName: true, photoDataUrl: true, biography: true, memberships: { select: { teamId: true, team: { select: { id: true, name: true, season: true, clubId: true } } } }, guardians: { select: { userId: true } } },
  });
  if (!athlete) return NextResponse.json({ error: 'Atleta não encontrado' }, { status: 404 });
  const athleteTeamIds = athlete.memberships
    .filter(membership => !scope || membership.team.clubId === scope.clubId)
    .map(membership => membership.teamId);
  // Guardian access is based exclusively on an explicit family link. A generic
  // ATHLETES:VIEW permission must never widen a Guardian's scope to other athletes.
  const isGuardian = user.role === 'GUARDIAN' || role === 'GUARDIAN';
  const guardianAllowed = isGuardian && guardianCanAccessAthlete(user.id, athlete.guardians);
  // A coach may only see teams explicitly assigned to them, even when the
  // athlete is also registered in other teams belonging to the same club.
  const assignedTeamIds = role === 'COACH'
    ? (await prisma.coachAssignment.findMany({
        where: { userId: user.id, teamId: { in: athleteTeamIds } },
        select: { teamId: true },
      })).map(assignment => assignment.teamId)
    : athleteTeamIds;
  const teams = assignedTeamIds;
  const visibleMemberships = athlete.memberships.filter(membership => teams.includes(membership.teamId));
  const coachAssigned = role === 'COACH' && teams.length > 0;
  const canViewAthlete = !isGuardian && (globalAdmin || (!!scope && await canPerformClubAction({
    userId: user.id, clubId: scope.clubId, role: scope.role, area: 'ATHLETES', action: 'VIEW',
  })));
  if (isGuardian ? !guardianAllowed : (!canViewAthlete || (role === 'COACH' && !coachAssigned)))
    return NextResponse.json({ error: 'Acesso negado' }, { status: 403 });

  const athleteClubIds = [...new Set(visibleMemberships.map(m => m.team.clubId).filter((value): value is string => Boolean(value)))];
  const athleteClubs = athleteClubIds.length ? await prisma.club.findMany({ where: { id: { in: athleteClubIds } }, select: { id: true, name: true } }) : [];
  const athleteClubNames = new Map(athleteClubs.map(club => [club.id, club.name]));

  // Guardians have a narrow read policy: only their linked athlete, completed
  // matches and published evaluations. They never receive internal notes.
  const [canViewMatches, canViewEvaluations, canViewTraining] = globalAdmin || guardianAllowed
    ? [true, true, true]
    : await Promise.all([
      canPerformClubAction({ userId: user.id, clubId: scope!.clubId, role: scope!.role, area: 'MATCHES', action: 'VIEW' }),
      canPerformClubAction({ userId: user.id, clubId: scope!.clubId, role: scope!.role, area: 'EVALUATIONS', action: 'VIEW' }),
      canPerformClubAction({ userId: user.id, clubId: scope!.clubId, role: scope!.role, area: 'TRAINING', action: 'VIEW' }),
    ]);

  const matches = canViewMatches ? await prisma.match.findMany({
    where: { teamId: { in: teams }, ...(scope ? { clubId: scope.clubId } : {}), status: 'COMPLETED', sheetStatus: 'CLOSED', archivedAt: null },
    select: { id: true, kickoff: true, players: { where: { athleteId: id }, select: { calledUp: true, played: true, starter: true, minutes: true, goals: true, goalsConceded: true, assists: true } } },
    orderBy: { kickoff: 'desc' }, take: 1000,
  }) : [];
  const matchSummary = { total: matches.length, calledUp: 0, played: 0, starter: 0, substitute: 0, minutes: 0, goals: 0, goalsConceded: 0, assists: 0 };
  for (const match of matches) {
    const player = match.players[0];
    if (!player) continue;
    if (player.calledUp) matchSummary.calledUp++;
    if (player.played) {
      matchSummary.played++;
      if (player.starter) matchSummary.starter++;
      else matchSummary.substitute++;
      matchSummary.minutes += player.minutes;
      matchSummary.goals += player.goals;
      matchSummary.goalsConceded += player.goalsConceded;
      matchSummary.assists += player.assists;
    }
  }
  const evaluations = canViewEvaluations ? await prisma.evaluation.findMany({
    where: { athleteId: id, teamId: { in: teams }, deletedAt: null, ...(scope ? { team: { clubId: scope.clubId } } : {}), status: 'PUBLISHED' },
    select: { id: true, createdAt: true, team: { select: { name: true, season: true } }, scores: { select: { criterion: true, score: true } } },
    orderBy: { createdAt: 'desc' }, take: 40,
  }) : [];
  const sessions = canViewTraining ? await prisma.trainingSession.findMany({
    where: {
      teamId: { in: teams }, ...(scope ? { clubId: scope.clubId } : {}), status: { not: 'CANCELLED' },
      OR: [{ status: 'COMPLETED' }, { attendance: { some: { athleteId: id, participation: { not: 'UNRECORDED' } } } }],
    },
    include: { attendance: { where: { athleteId: id } } },
    orderBy: { startsAt: 'desc' }, take: 1000,
  }) : [];

  const counts: Record<string, number> = {
    PRESENT: 0, CONDITIONED: 0, JUSTIFIED_ABSENCE: 0, UNJUSTIFIED_ABSENCE: 0,
    INJURED: 0, EXCUSED: 0, SUSPENDED: 0, UNRECORDED: 0,
  };
  const volume: Record<string, { planned: number; actual: number }> = {};
  let minutes = 0, injuryMinutes = 0;
  for (const trainingSession of sessions) {
    const attendance = trainingSession.attendance[0];
    const state = attendance?.participation || (attendance?.present ? 'PRESENT' : 'UNRECORDED');
    counts[state] = (counts[state] || 0) + 1;
    const unit = trainingSession.volumeUnit || 'min';
    const entry = volume[unit] || (volume[unit] = { planned: 0, actual: 0 });
    entry.planned += trainingSession.volumeValue ?? trainingSession.durationMinutes;
    if (attendance && ['PRESENT', 'CONDITIONED'].includes(state)) {
      entry.actual += attendance.volumeValue;
      minutes += attendance.minutes;
    }
    if (state === 'INJURED') injuryMinutes += trainingSession.durationMinutes;
  }
  const recorded = sessions.length - counts.UNRECORDED;
  const attended = counts.PRESENT + counts.CONDITIONED;
  return NextResponse.json({
    athlete: { id: athlete.id, name: athlete.name, fullName: athlete.fullName, displayName: athlete.displayName, photoDataUrl: athlete.photoDataUrl, biography: athlete.biography, teams: visibleMemberships.map(m => ({ id: m.team.id, name: m.team.name, season: m.team.season, clubId: m.team.clubId, clubName: m.team.clubId ? athleteClubNames.get(m.team.clubId) || 'Clube não encontrado' : 'Clube por associar' })) },
    totalSessions: sessions.length, recorded, attended,
    attendanceRate: recorded ? Math.round(attended / recorded * 1000) / 10 : 0,
    counts, volume, minutes, injuryMinutes, matches: matchSummary, evaluations,
    history: sessions.map(trainingSession => ({
      id: trainingSession.id, date: trainingSession.startsAt, unit: trainingSession.volumeUnit,
      planned: trainingSession.volumeValue ?? trainingSession.durationMinutes,
      participation: trainingSession.attendance[0]?.participation || (trainingSession.attendance[0]?.present ? 'PRESENT' : 'UNRECORDED'),
      actual: trainingSession.attendance[0]?.volumeValue || 0, minutes: trainingSession.attendance[0]?.minutes || 0,
      notes: isGuardian ? '' : trainingSession.attendance[0]?.coachNotes || '',
    })),
  });
}
