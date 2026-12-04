export const SPORTS_ADMIN_ROLES = ['SUPER_ADMIN', 'CLUB_MANAGER', 'ADMIN', 'COORDINATOR', 'ADMINISTRATIVE', 'COACH'] as const;

export type SportsAdminRole = (typeof SPORTS_ADMIN_ROLES)[number];

export function canAccessSportsAdministration(role: string | null | undefined): role is SportsAdminRole {
  return typeof role === 'string' && (SPORTS_ADMIN_ROLES as readonly string[]).includes(role);
}
