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
