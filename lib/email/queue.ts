import { randomUUID } from "node:crypto";
import { send } from "@vercel/queue";
export async function enqueueNoticeMail(announcementId: string) {
  if (process.env.EMAIL_DELIVERY_ENABLED !== "true") return;
  try {
    await send(
      "sra-notice-email",
      { announcementId },
      {
        idempotencyKey:
          "notice-dispatch/" + announcementId + "/" + randomUUID(),
        retentionSeconds: 86400,
      },
    );
  } catch {
    console.error("[notice-email] enqueue_failed", {
      category: "queue_unavailable",
    }); /* Outbox remains durable; scheduled reconciliation and manual retry can recover it. */
  }
}

/** Enqueue a single durable activity email after its database transaction commits. */
export async function enqueueActivityDeliveryMail(deliveryId: string) {
  if (process.env.EMAIL_DELIVERY_ENABLED !== "true" || process.env.ACTIVITY_EMAIL_DELIVERY_ENABLED !== "true" || !deliveryId) return;
  try {
    await send(
      "sra-notice-email",
      { deliveryId },
      {
        idempotencyKey: "activity-delivery/" + deliveryId,
        retentionSeconds: 86400,
      },
    );
  } catch {
    console.error("[notice-email] activity_enqueue_failed", {
      category: "queue_unavailable",
    });
    // The durable outbox remains recoverable by the scheduled worker.
  }
}
