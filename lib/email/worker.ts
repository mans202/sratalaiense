import { multiClubEnabled } from '../tenant-context';
import { randomUUID } from "node:crypto";
import { prisma } from "../db";
import { deliverMail, MailDeliveryError, type MailMessage } from "../mail";
export const recipientTenantEligible = (membershipActive: boolean, clubActive: boolean) => membershipActive && clubActive;
export const retryDelay = (attempt: number) =>
  Math.min(3600000, 30000 * 2 ** Math.min(attempt - 1, 7));
export function outcomeForFailure(
  error: unknown,
  attempt: number,
  maxAttempts = 5,
) {
  if (error instanceof MailDeliveryError) {
    if (error.category === "UNKNOWN") return "UNKNOWN" as const;
    if (error.category === "PERMANENT") return "FAILED" as const;
    if (attempt >= maxAttempts)
      return ["PROVIDER_NETWORK", "PROVIDER_EMPTY_RESPONSE"].includes(
        error.safeCode,
      )
        ? ("UNKNOWN" as const)
        : ("FAILED" as const);
    return "RETRY" as const;
  }
  return "UNKNOWN" as const;
}

async function activityRecipientAuthorized(job: {
  recipientId: string;
  recipientEmail: string;
  activityNotification: {
    id: string;
    clubId: string | null;
    type: string;
    sourceType: string | null;
    sourceId: string | null;
    teamId: string | null;
    guardianAthleteIds: string[];
    coachAssignmentTeamId: string | null;
    recipientContextVersion: number;
  } | null;
}) {
  const notice = job.activityNotification;
  if (!notice || notice.recipientContextVersion !== 1 || !notice.sourceType || !notice.sourceId || !notice.teamId) return false;
  const user = await prisma.user.findFirst({
    where: { id: job.recipientId, email: job.recipientEmail, isActive: true, activityEmailEnabled: true },
    select: { id: true },
  });
  if (!user || !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(job.recipientEmail)) return false;

  const team = await prisma.team.findFirst({
    where: { id: notice.teamId, ...(notice.clubId ? { clubId: notice.clubId } : {}) },
    select: { id: true, clubId: true },
  });
  if (!team) return false;
  if (multiClubEnabled() && (!notice.clubId || team.clubId !== notice.clubId)) return false;
  if (team.clubId && !(await prisma.club.findFirst({ where: { id: team.clubId, isActive: true }, select: { id: true } }))) return false;

  let guardianEligible = false;
  if (notice.guardianAthleteIds.length) {
    const linked = await prisma.guardianLink.findMany({
      where: {
        userId: job.recipientId,
        athleteId: { in: notice.guardianAthleteIds },
        athlete: { isActive: true, ...(team.clubId ? { clubId: team.clubId } : {}) },
      },
      select: { athleteId: true },
    });
    const linkedIds = linked.map((row) => row.athleteId);
    if (linkedIds.length) {
      if (notice.type === "CALLUP_PUBLISHED" && notice.sourceType === "MATCH") {
        guardianEligible = !!await prisma.matchPlayerStat.findFirst({
          where: { matchId: notice.sourceId, athleteId: { in: linkedIds }, calledUp: true, match: { teamId: team.id, ...(team.clubId ? { clubId: team.clubId } : {}) } },
          select: { athleteId: true },
        });
      } else if (notice.type === "EVALUATION_PUBLISHED" && notice.sourceType === "EVALUATION") {
        guardianEligible = !!await prisma.evaluation.findFirst({
          where: { id: notice.sourceId, athleteId: { in: linkedIds }, teamId: team.id, status: "PUBLISHED", deletedAt: null, ...(team.clubId ? { clubId: team.clubId } : {}) },
          select: { id: true },
        });
      } else if (notice.type === "MATCH_CHANGED" && notice.sourceType === "MATCH") {
        const [membership, match] = await Promise.all([
          prisma.teamMembership.findFirst({ where: { teamId: team.id, athleteId: { in: linkedIds } }, select: { athleteId: true } }),
          prisma.match.findFirst({ where: { id: notice.sourceId, teamId: team.id, ...(team.clubId ? { clubId: team.clubId } : {}) }, select: { id: true } }),
        ]);
        guardianEligible = !!membership && !!match;
      } else if (notice.type === "TRAINING_CHANGED" && notice.sourceType === "TRAINING") {
        const [membership, training] = await Promise.all([
          prisma.teamMembership.findFirst({ where: { teamId: team.id, athleteId: { in: linkedIds } }, select: { athleteId: true } }),
          prisma.trainingSession.findFirst({ where: { id: notice.sourceId, teamId: team.id, ...(team.clubId ? { clubId: team.clubId } : {}) }, select: { id: true } }),
        ]);
        guardianEligible = !!membership && !!training;
      }
    }
  }

  let coachEligible = false;
  if (notice.coachAssignmentTeamId === team.id) {
    const [assignment, source] = await Promise.all([
      prisma.coachAssignment.findFirst({ where: { teamId: team.id, userId: job.recipientId }, select: { userId: true } }),
      notice.sourceType === "MATCH" && notice.type === "MATCH_CHANGED"
        ? prisma.match.findFirst({ where: { id: notice.sourceId, teamId: team.id, ...(team.clubId ? { clubId: team.clubId } : {}) }, select: { id: true } })
        : notice.sourceType === "TRAINING" && notice.type === "TRAINING_CHANGED"
          ? prisma.trainingSession.findFirst({ where: { id: notice.sourceId, teamId: team.id, ...(team.clubId ? { clubId: team.clubId } : {}) }, select: { id: true } })
          : Promise.resolve(null),
    ]);
    coachEligible = !!assignment && !!source;
  }
  return guardianEligible || coachEligible;
}
export async function processDelivery(
  id: string,
  sendMail: (
    message: MailMessage,
  ) => Promise<{ provider: string; messageId: string }> = deliverMail,
) {
  if (process.env.EMAIL_DELIVERY_ENABLED !== "true") return;
  const token = randomUUID(),
    now = new Date();
  const claim = await prisma.emailDelivery.updateMany({
    where: {
      id,
      OR: [
        { status: { in: ["PENDING", "RETRY"] }, nextAttemptAt: { lte: now } },
        { status: "PROCESSING", leaseUntil: { lt: now } },
      ],
    },
    data: {
      status: "PROCESSING",
      leaseToken: token,
      leaseUntil: new Date(Date.now() + 120000),
      attempts: { increment: 1 },
    },
  });
  if (!claim.count) return;
  const job = await prisma.emailDelivery.findUniqueOrThrow({
    where: { id },
    include: {
      announcement: { select: { status: true, deletedAt: true, clubId: true } },
      activityNotification: {
        select: {
          id: true, clubId: true, type: true, sourceType: true, sourceId: true,
          teamId: true, guardianAthleteIds: true, coachAssignmentTeamId: true,
          recipientContextVersion: true,
        },
      },
    },
  });
  const attempt = await prisma.emailAttempt.create({
    data: {
      deliveryId: id,
      number: job.attempts,
      idempotencyKey: job.idempotencyKey,
    },
  });
  const owner = { id, leaseToken: token, status: "PROCESSING" as const };
  const finish = async (
    status: "CANCELLED" | "UNKNOWN" | "ACCEPTED" | "RETRY" | "FAILED",
    data: Record<string, unknown> = {},
  ) => {
    await prisma.$transaction([
      prisma.emailDelivery.updateMany({
        where: owner,
        data: { status, leaseToken: null, leaseUntil: null, ...data },
      }),
      prisma.emailAttempt.update({
        where: { id: attempt.id },
        data: {
          outcome: status,
          finishedAt: new Date(),
          errorCode:
            typeof data.lastErrorCode === "string" ? data.lastErrorCode : null,
          providerMessageId:
            typeof data.providerMessageId === "string"
              ? data.providerMessageId
              : undefined,
        },
      }),
    ]);
  };
  if (job.activityNotification && process.env.ACTIVITY_EMAIL_DELIVERY_ENABLED !== "true") {
    await finish("CANCELLED", { lastErrorCode: "ACTIVITY_EMAIL_DELIVERY_DISABLED" });
    return;
  }
  if (job.announcement) {
    if (multiClubEnabled()) {
      const clubId = job.announcement.clubId;
      const membership = clubId ? await prisma.clubMembership.findFirst({
        where: { clubId, userId: job.recipientId, isActive: true, club: { isActive: true } },
        select: { userId: true },
      }) : null;
      const club = clubId ? await prisma.club.findFirst({ where: { id: clubId, isActive: true }, select: { id: true } }) : null;
      if (!recipientTenantEligible(!!membership, !!club)) {
        await finish("CANCELLED");
        return;
      }
    }
    if (
      job.announcement.deletedAt ||
      job.announcement.status !== "PUBLISHED" ||
      !(await prisma.user.findFirst({
        where: { id: job.recipientId, isActive: true },
        select: { id: true },
      }))
    ) {
      await finish("CANCELLED");
      return;
    }
  } else if (!(await activityRecipientAuthorized(job))) {
    await finish("CANCELLED", { lastErrorCode: "ACTIVITY_RECIPIENT_NOT_AUTHORIZED" });
    return;
  }
  if (
    job.attempts > job.maxAttempts ||
    (job.firstAttemptAt &&
      Date.now() - job.firstAttemptAt.getTime() > 23 * 3600000)
  ) {
    await finish("UNKNOWN", { lastErrorCode: "RETRY_WINDOW_EXPIRED" });
    return;
  }
  // A recovered SMTP lease is ambiguous: never blindly send again after a worker crash.
  if (
    job.attempts > 1 &&
    job.provider === "smtp" &&
    job.lastErrorCode === "SENDING"
  ) {
    await finish("UNKNOWN", { lastErrorCode: "SMTP_UNCONFIRMED" });
    return;
  }
  const provider = process.env.EMAIL_PROVIDER || "smtp";
  await prisma.emailDelivery.updateMany({
    where: owner,
    data: {
      firstAttemptAt: job.firstAttemptAt || now,
      provider,
      lastErrorCode: "SENDING",
    },
  });
  try {
    const content = { html: job.htmlBody, text: job.textBody };
    const result = await sendMail({
      to: job.recipientEmail,
      subject: job.subject,
      ...content,
      idempotencyKey: job.idempotencyKey,
    });
    await finish("ACCEPTED", {
      provider: result.provider,
      providerMessageId: result.messageId,
      acceptedAt: new Date(),
      lastErrorCode: null,
    });
  } catch (error) {
    const status = outcomeForFailure(error, job.attempts, job.maxAttempts);
    await finish(status, {
      lastErrorCode:
        error instanceof MailDeliveryError ? error.safeCode : "UNCONFIRMED",
      nextAttemptAt: new Date(Date.now() + retryDelay(job.attempts)),
    });
  }
}
export async function drainNoticeMail(announcementId?: string, deliveryId?: string) {
  if (process.env.EMAIL_DELIVERY_ENABLED !== "true") return { pending: false };
  const now = new Date();
  const where = {
    ...(announcementId ? { announcementId } : {}),
    ...(deliveryId ? { id: deliveryId } : {}),
    ...(multiClubEnabled() ? {
      AND: [{
        OR: [
          { announcement: { clubId: { not: null } } },
          { activityNotification: { clubId: { not: null } } },
        ],
      }],
    } : {}),
    OR: [
      {
        status: { in: ["PENDING", "RETRY"] as ("PENDING" | "RETRY")[] },
        nextAttemptAt: { lte: now },
      },
      { status: "PROCESSING" as const, leaseUntil: { lt: now } },
    ],
  };
  const jobs = await prisma.emailDelivery.findMany({
    where,
    select: { id: true },
    orderBy: { createdAt: "asc" },
    take: 25,
  });
  for (const job of jobs) await processDelivery(job.id);
  const pending = await prisma.emailDelivery.count({
    where: {
      ...(announcementId ? { announcementId } : {}),
      ...(deliveryId ? { id: deliveryId } : {}),
      ...(multiClubEnabled() ? {
        AND: [{
          OR: [
            { announcement: { clubId: { not: null } } },
            { activityNotification: { clubId: { not: null } } },
          ],
        }],
      } : {}),
      status: { in: ["PENDING", "RETRY", "PROCESSING"] },
    },
  });
  return { pending: pending > 0 };
}
