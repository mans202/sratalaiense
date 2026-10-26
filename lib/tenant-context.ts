import { prisma } from './db';
import { resolveClubMembership } from './tenant-policy';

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
