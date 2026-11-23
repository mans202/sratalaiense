import { cookies } from 'next/headers';
import { prisma } from './db';
import { resolveClubMembership } from './tenant-policy';

/** Enabled only after tenant migration/backfill and full API coverage. */
export function multiClubEnabled(): boolean {
  return process.env.SRA_MULTICLUB_ENABLED === 'true';
}

/** The club is resolved from persisted active membership, never caller input. */
export async function authorizedClubContext(userId: string, clubId: string) {
  if (!userId || !clubId) return null;
  const memberships = await prisma.clubMembership.findMany({
    where: { userId, isActive: true, club: { isActive: true } },
    include: { club: { select: { id: true, slug: true, isActive: true } } },
  });
  return resolveClubMembership(userId, clubId, memberships);
}

/** Fail closed when no unique active club is selected. Client cookie is only a selector. */
export async function currentClubScope(userId: string) {
  const memberships = await prisma.clubMembership.findMany({
    where: { userId, isActive: true, club: { isActive: true } },
    include: { club: { select: { isActive: true } } },
  });
  const activeScope = memberships.length === 1 ? memberships[0] : null;
  if (!activeScope) return null;
  const selected = (await cookies()).get('sra_active_club')?.value;
  if (selected && selected !== activeScope.clubId) return null;
  return resolveClubMembership(userId, activeScope.clubId, memberships);
}
