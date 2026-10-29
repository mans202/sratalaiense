import { prisma } from './db';
import { canAccessClub, sameClub, type ClubAction, type TenantActor } from './club-authorization-v034';

/** Resolve membership from the database, never from a caller-controlled role or club. */
export async function resolveTenantActor(user: { id: string; role: TenantActor['role']; isActive: boolean }): Promise<TenantActor> {
  const memberships = await prisma.clubMembership.findMany({
    where: { userId: user.id, isActive: true, club: { isActive: true } },
    select: { clubId: true, role: true, isActive: true },
  });
  return { ...user, memberships };
}

export async function authorizeAthleteRelation(actor: TenantActor, clubId: string, athleteId: string, action: ClubAction = 'manage') {
  if (!canAccessClub(actor, clubId, action)) return false;
  const athlete = await prisma.athlete.findUnique({ where: { id: athleteId }, select: { clubId: true } });
  return sameClub(clubId, athlete?.clubId);
}

export async function authorizeRosterRelation(actor: TenantActor, clubId: string, athleteId: string, teamId: string) {
  if (!canAccessClub(actor, clubId, 'manage')) return false;
  const [athlete, team] = await Promise.all([
    prisma.athlete.findUnique({ where: { id: athleteId }, select: { clubId: true } }),
    prisma.team.findUnique({ where: { id: teamId }, select: { clubId: true } }),
  ]);
  return sameClub(clubId, athlete?.clubId, team?.clubId);
}

export async function authorizeCoachRelation(actor: TenantActor, clubId: string, coachId: string, teamId: string) {
  if (!canAccessClub(actor, clubId, 'manage_members')) return false;
  const [team, membership] = await Promise.all([
    prisma.team.findUnique({ where: { id: teamId }, select: { clubId: true } }),
    prisma.clubMembership.findUnique({ where: { clubId_userId: { clubId, userId: coachId } }, select: { role: true, isActive: true } }),
  ]);
  return sameClub(clubId, team?.clubId) && membership?.isActive === true && membership.role === 'COACH';
}

export async function authorizeGuardianRelation(actor: TenantActor, clubId: string, guardianId: string, athleteId: string) {
  if (!canAccessClub(actor, clubId, 'manage_members')) return false;
  const [athlete, membership] = await Promise.all([
    prisma.athlete.findUnique({ where: { id: athleteId }, select: { clubId: true } }),
    prisma.clubMembership.findUnique({ where: { clubId_userId: { clubId, userId: guardianId } }, select: { role: true, isActive: true } }),
  ]);
  return sameClub(clubId, athlete?.clubId) && membership?.isActive === true && membership.role === 'GUARDIAN';
}
