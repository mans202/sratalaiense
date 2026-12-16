export type V055Role = 'SUPER_ADMIN' | 'CLUB_MANAGER' | 'ADMIN' | 'COORDINATOR' | 'ADMINISTRATIVE' | 'COACH' | 'GUARDIAN';

export function canManageAthleteStatus(role: V055Role, isCoachAssignedToAthleteTeam: boolean): boolean {
  return ['SUPER_ADMIN', 'CLUB_MANAGER', 'ADMIN', 'COORDINATOR'].includes(role) || (role === 'COACH' && isCoachAssignedToAthleteTeam);
}

export function canReopenEvaluation(actorId: string, authorId: string, role: V055Role): boolean {
  return actorId === authorId || role === 'COORDINATOR' || role === 'SUPER_ADMIN';
}

export function canCallUpFromAnotherTeam(input: {
  role: V055Role;
  matchTeamId: string;
  sourceTeamId: string;
  matchClubId: string | null;
  sourceTeamClubId: string | null;
  athleteClubId: string | null;
  athleteActive: boolean;
  hasSourceMembership: boolean;
}): boolean {
  if (!input.hasSourceMembership || !input.athleteActive) return false;
  if (input.matchClubId !== input.athleteClubId || input.matchClubId !== input.sourceTeamClubId) return false;
  if (input.sourceTeamId === input.matchTeamId) return true;
  return !!input.matchClubId && (input.role === 'COACH' || input.role === 'COORDINATOR');
}

/** Coaches may only select cross-team athletes from teams explicitly assigned to them. */
export function canCoachAccessSourceTeam(role: V055Role, matchTeamId: string, sourceTeamId: string, assignedTeamIds: readonly string[]): boolean {
  if (sourceTeamId === matchTeamId) return true;
  if (role !== 'COACH') return true;
  // The coach must be assigned to the destination match team. The source
  // team may be another age group in the same club; tenant membership is
  // validated separately by canCallUpFromAnotherTeam and the API route.
  return assignedTeamIds.includes(matchTeamId);
}
