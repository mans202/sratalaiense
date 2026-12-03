import type { Prisma } from "@prisma/client";

export type ActivityEventType =
  | "CALLUP_PUBLISHED"
  | "EVALUATION_PUBLISHED"
  | "MATCH_CHANGED"
  | "TRAINING_CHANGED";

type EventInput = {
  clubId: string | null;
  teamId: string;
  eventKey: string;
  type: ActivityEventType;
  title: string;
  body: string;
  href: string;
  athleteId?: string;
  includeCoaches?: boolean;
};

/**
 * Creates in-app activity notifications inside the caller's transaction.
 * Recipients are resolved from persisted team memberships, GuardianLinks and
 * CoachAssignments; callers cannot supply arbitrary recipient user IDs.
 */
export async function emitTeamActivityNotification(
  tx: Prisma.TransactionClient,
  input: EventInput,
) {
  if (!input.eventKey || input.eventKey.length > 180) {
    throw new Error("Invalid activity notification event key");
  }
  if (!input.href.startsWith("/") || input.href.startsWith("//")) {
    throw new Error("Activity notification links must be relative application paths");
  }

  const team = await tx.team.findFirst({
    where: {
      id: input.teamId,
      ...(input.clubId ? { clubId: input.clubId } : {}),
    },
    select: { id: true, clubId: true },
  });
  if (!team) throw new Error("Notification team is outside the authorized club");

  const athleteIds = input.athleteId
    ? [input.athleteId]
    : (await tx.teamMembership.findMany({
        where: { teamId: team.id, athlete: { isActive: true, ...(team.clubId ? { clubId: team.clubId } : {}) } },
        select: { athleteId: true },
      })).map((membership) => membership.athleteId);

  const guardianRows = athleteIds.length
    ? await tx.guardianLink.findMany({
        where: {
          athleteId: { in: athleteIds },
          athlete: { isActive: true, ...(team.clubId ? { clubId: team.clubId } : {}) },
          user: { isActive: true },
        },
        select: { userId: true },
      })
    : [];

  const coachRows = input.includeCoaches
    ? await tx.coachAssignment.findMany({
        where: { teamId: team.id, user: { isActive: true } },
        select: { userId: true },
      })
    : [];

  const recipients = [...new Set([
    ...guardianRows.map((row) => row.userId),
    ...coachRows.map((row) => row.userId),
  ])];

  if (!recipients.length) return { count: 0 };

  const result = await tx.activityNotification.createMany({
    data: recipients.map((userId) => ({
      userId,
      clubId: team.clubId,
      eventKey: input.eventKey,
      type: input.type,
      title: input.title.slice(0, 160),
      body: input.body.slice(0, 500),
      href: input.href.slice(0, 300),
    })),
    skipDuplicates: true,
  });
  return { count: result.count };
}
