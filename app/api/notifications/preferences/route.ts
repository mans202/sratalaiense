import { NextRequest, NextResponse } from "next/server";
import { currentUser } from "../../../../../lib/session";
import { prisma } from "../../../../../lib/db";
import { NoticeError } from "../../../../../lib/announcement-policy";
import { mutationGuard, noticeFailure } from "../../../../../lib/notice-http";

export async function GET() {
  try {
    const user = await currentUser();
    if (!user) throw new NoticeError("Inicia sessão para consultar as preferências.", 401);
    const record = await prisma.user.findFirst({
      where: { id: user.id, isActive: true },
      select: { activityEmailEnabled: true },
    });
    if (!record) throw new NoticeError("Conta não encontrada.", 404);
    return NextResponse.json(
      { activityEmailEnabled: record.activityEmailEnabled },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return noticeFailure(error);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await currentUser();
    if (!user) throw new NoticeError("Inicia sessão para alterar as preferências.", 401);
    mutationGuard(req);
    const body = await req.json().catch(() => null);
    if (!body || typeof body.activityEmailEnabled !== "boolean")
      throw new NoticeError("Preferência inválida.", 400);

    const updated = await prisma.$transaction(async (tx) => {
      const account = await tx.user.updateMany({
        where: { id: user.id, isActive: true },
        data: { activityEmailEnabled: body.activityEmailEnabled },
      });
      if (!account.count) throw new NoticeError("Conta não encontrada.", 404);
      let cancelled = 0;
      if (!body.activityEmailEnabled) {
        const result = await tx.emailDelivery.updateMany({
          where: {
            recipientId: user.id,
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
      return { activityEmailEnabled: body.activityEmailEnabled, cancelled };
    });
    return NextResponse.json(updated, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return noticeFailure(error);
  }
}
