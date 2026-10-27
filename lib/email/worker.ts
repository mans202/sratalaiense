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
    include: { announcement: { select: { status: true, deletedAt: true, clubId: true } } },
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
export async function drainNoticeMail(announcementId?: string) {
  if (process.env.EMAIL_DELIVERY_ENABLED !== "true") return { pending: false };
  const now = new Date();
  const where = {
    ...(announcementId ? { announcementId } : {}),
    ...(multiClubEnabled() ? { announcement: { clubId: { not: null } } } : {}),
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
      ...(multiClubEnabled() ? { announcement: { clubId: { not: null } } } : {}),
      status: { in: ["PENDING", "RETRY", "PROCESSING"] },
    },
  });
  return { pending: pending > 0 };
}
