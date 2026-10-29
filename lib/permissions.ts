export type Role = 'SUPER_ADMIN' | 'CLUB_MANAGER' | 'ADMIN' | 'COORDINATOR' | 'ADMINISTRATIVE' | 'COACH' | 'GUARDIAN';
export function canViewAthlete(role: Role, userId: string, guardianIds: string[], coachIds: string[]): boolean {
  if (role === 'SUPER_ADMIN' || role === 'CLUB_MANAGER' || role === 'ADMIN' || (role === 'COORDINATOR' || role === 'ADMINISTRATIVE')) return true;
  return role === 'COACH' ? coachIds.includes(userId) : guardianIds.includes(userId);
}
export function canViewEvaluation(role: Role, published: boolean): boolean {
  return role !== 'GUARDIAN' || published;
}
