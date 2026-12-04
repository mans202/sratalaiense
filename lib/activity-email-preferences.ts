import type { Prisma } from "@prisma/client";

export async function setActivityEmailPreference(
  tx: Prisma.TransactionClient,
  userId: string,
  enabled: boolean,
) {
  const account = await tx.user.updateMany({
    where: { id: userId, isActive: true },
    data: { activityEmailEnabled: enabled },
  });
  if (!account.count) throw new Error("ACCOUNT_NOT_FOUND");

  let cancelled = 0;
  if (!enabled) {
    const result = await tx.emailDelivery.updateMany({
      where: {
        recipientId: userId,
        activityNotificationId: { not: null },
        status: { in: ["PENDING", "RETRY"] },
      },
      data: {
        status: "CANCELLED",
        leaseToken: null,
        leaseUntil: null,
        lastErrorCode: "RECIPIENT_OPTED_OUT",
      },
    });
    cancelled = result.count;
  }
  return { activityEmailEnabled: enabled, cancelled };
}
