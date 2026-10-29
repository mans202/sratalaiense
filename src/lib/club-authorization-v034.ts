/** v0.34 tenant authorization policy. Default deny; call at the server boundary. */
export type ClubRole = "SUPER_ADMIN" | "CLUB_MANAGER" | "ADMIN" | "COORDINATOR" | "ADMINISTRATIVE" | "COACH" | "GUARDIAN";
export type ClubAction = "read" | "manage" | "manage_members" | "manage_brand" | "finance" | "evaluate";
export interface TenantActor {
  id: string;
  role: ClubRole;
  isActive: boolean;
  memberships: readonly { clubId: string; role: ClubRole; isActive: boolean }[];
}
const CLUB_ACTIONS: Readonly<Record<ClubRole, readonly ClubAction[]>> = {
  SUPER_ADMIN: ["read", "manage", "manage_members", "manage_brand", "finance", "evaluate"],
  CLUB_MANAGER: ["read", "manage", "manage_members", "manage_brand", "finance", "evaluate"],
  ADMIN: ["read", "manage", "manage_members", "manage_brand", "finance", "evaluate"],
  COORDINATOR: ["read", "manage", "evaluate"],
  ADMINISTRATIVE: ["read", "finance"],
  COACH: ["read", "evaluate"],
  GUARDIAN: ["read"],
};
/** No club ID or inactive membership means no access, except for the global super-admin. */
export function canAccessClub(actor: TenantActor | null | undefined, clubId: string | null | undefined, action: ClubAction): boolean {
  if (!actor?.isActive || !clubId) return false;
  if (actor.role === "SUPER_ADMIN") return true;
  if (actor.memberships.length !== 1) return false;
  const membership = actor.memberships.find(m => m.clubId === clubId && m.isActive);
  if (!membership) return false;
  // A club membership can never grant global authority.
  const role = membership.role === "SUPER_ADMIN" ? "GUARDIAN" : membership.role;
  return CLUB_ACTIONS[role].includes(action);
}
/** All referenced resources must belong to the same club. */
export function sameClub(clubId: string | null | undefined, ...relatedClubIds: (string | null | undefined)[]): boolean {
  return !!clubId && relatedClubIds.length > 0 && relatedClubIds.every(id => id === clubId);
}
