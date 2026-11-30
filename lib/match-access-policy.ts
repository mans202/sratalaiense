export type MatchAnalysisRole = 'SUPER_ADMIN' | 'CLUB_MANAGER' | 'ADMIN' | 'COORDINATOR' | 'ADMINISTRATIVE' | 'COACH' | 'GUARDIAN';

const ANALYSIS_ROLES: readonly MatchAnalysisRole[] = ['SUPER_ADMIN', 'COORDINATOR', 'COACH'];

export function canManagePostMatchAnalysis(role: string): boolean {
  return ANALYSIS_ROLES.includes(role as MatchAnalysisRole);
}

export function matchBelongsToClub(matchClubId: string | null, clubId: string | null): boolean {
  return clubId === null || matchClubId === clubId;
}
