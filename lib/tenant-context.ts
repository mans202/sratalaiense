import { cookies } from 'next/headers';
import { prisma } from './db';
import { resolveClubMembership } from './tenant-policy';

/** Enabled only after tenant migration/backfill and full API coverage. */
export function multiClubEnabled(): boolean {
  return process.env.SRA_MULTICLUB_ENABLED === 'true';
}

/** The club is resolved from persisted membership, never trusted from request input alone. */
export async function authorizedClubContext(userId: string, clubId: string) {
  if (!userId || !clubId) return null;
  const membership = await prisma.clubMembership.findUnique({
    where: { clubId_userId: { clubId, userId } },
    include: { club: { select: { id: true, slug: true, isActive: true } } },
  });
  if (!membership || !membership.club.isActive) return null;
  return resolveClubMembership(userId, clubId, [membership]);
}

/** Fail closed when no active club is selected. Client cookie is only a selector. */
export async function currentClubScope(userId: string) {
  const clubId = (await cookies()).get('sra_active_club')?.value;
  return clubId ? authorizedClubContext(userId, clubId) : null;
}
