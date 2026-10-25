export type UserRole = 'ADMIN' | 'COORDINATOR' | 'ADMINISTRATIVE' | 'COACH' | 'GUARDIAN';
export function canManageUser(actor: UserRole, target: UserRole): boolean {
  return actor === 'ADMIN' || ((actor === 'COORDINATOR' || actor === 'ADMINISTRATIVE') && target !== 'ADMIN');
}
export function canAssignRole(actor: UserRole, role: UserRole): boolean {
  return actor === 'ADMIN' || ((actor === 'COORDINATOR' || actor === 'ADMINISTRATIVE') && role !== 'ADMIN');
}
export function mayChangeOwnAccess(actorId: string, targetId: string, changes: { role?: UserRole; isActive?: boolean }, currentRole: UserRole): boolean {
  if (actorId !== targetId) return true;
  return (changes.role === undefined || changes.role === currentRole) && changes.isActive !== false;
}
