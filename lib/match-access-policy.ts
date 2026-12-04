export type MatchAnalysisRole = 'SUPER_ADMIN' | 'CLUB_MANAGER' | 'ADMIN' | 'COORDINATOR' | 'ADMINISTRATIVE' | 'COACH' | 'GUARDIAN';

/** Collective post-match analysis is restricted to global administrators and technical staff. */
const ANALYSIS_ROLES: readonly MatchAnalysisRole[] = ['SUPER_ADMIN', 'COORDINATOR', 'COACH'];

export function canManagePostMatchAnalysis(role: string): boolean {
  return ANALYSIS_ROLES.includes(role as MatchAnalysisRole);
}

/** A null requested club means an authenticated global administrator scope. */
export function matchBelongsToClub(matchClubId: string | null, clubId: string | null): boolean {
  return clubId === null ? true : matchClubId === clubId;
}
