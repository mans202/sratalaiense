export type UserRole = 'SUPER_ADMIN' | 'CLUB_MANAGER' | 'ADMIN' | 'COORDINATOR' | 'ADMINISTRATIVE' | 'COACH' | 'GUARDIAN';
export function canManageUser(actor: UserRole, target: UserRole): boolean {
  return actor === 'SUPER_ADMIN' || ((actor === 'ADMIN' || actor === 'CLUB_MANAGER') && target !== 'SUPER_ADMIN' && target !== 'CLUB_MANAGER') || ((actor === 'COORDINATOR' || actor === 'ADMINISTRATIVE') && !['SUPER_ADMIN', 'CLUB_MANAGER', 'ADMIN'].includes(target));
}
export function canAssignRole(actor: UserRole, role: UserRole): boolean {
  return actor === 'SUPER_ADMIN' || ((actor === 'ADMIN' || actor === 'CLUB_MANAGER') && role !== 'SUPER_ADMIN' && role !== 'CLUB_MANAGER') || ((actor === 'COORDINATOR' || actor === 'ADMINISTRATIVE') && !['SUPER_ADMIN', 'CLUB_MANAGER', 'ADMIN'].includes(role));
}
export function mayChangeOwnAccess(actorId: string, targetId: string, changes: { role?: UserRole; isActive?: boolean }, currentRole: UserRole): boolean {
  if (actorId !== targetId) return true;
  return (changes.role === undefined || changes.role === currentRole) && changes.isActive !== false;
}

export const PROTECTED_GLOBAL_ADMIN_EMAIL = 'mans202+sra@gmail.com';
export function mayManageProtectedGlobalAdmin(actorId:string,targetId:string,actorRole:UserRole,targetEmail:string):boolean {
  if (targetEmail.trim().toLowerCase() !== PROTECTED_GLOBAL_ADMIN_EMAIL) return true;
  return actorId === targetId || actorRole === 'SUPER_ADMIN';
}
