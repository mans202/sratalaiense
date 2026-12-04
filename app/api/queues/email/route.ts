import { handleCallback } from "@vercel/queue";
import { drainNoticeMail } from "../../../../lib/email/worker";
export const maxDuration = 300;
const callback = handleCallback(
  async (message: { announcementId?: string; deliveryId?: string }) => {
    if (!message || (typeof message.announcementId !== "string" && typeof message.deliveryId !== "string")) return;
    const result = await drainNoticeMail(message.announcementId, message.deliveryId);
    if (result.pending) throw new Error("EMAIL_OUTBOX_PENDING");
  },
  {
    retry: (_error, metadata) => ({
      afterSeconds: Math.min(
        3600,
        30 * 2 ** Math.min(metadata.deliveryCount, 7),
      ),
    }),
  },
);

export async function POST(request: Request) {
  return callback(request);
}
