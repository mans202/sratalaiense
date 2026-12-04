import { NextRequest, NextResponse } from "next/server";
import { sessionContext } from "../../../../lib/session";
import { prisma } from "../../../../lib/db";
import { NoticeError } from "../../../../lib/announcement-policy";
import { mutationGuard, noticeFailure } from "../../../../lib/notice-http";
import { setActivityEmailPreference } from "../../../../lib/activity-email-preferences";

export async function GET() {
  try {
    const session = await sessionContext();
    if (!session) throw new NoticeError("Inicia sessão para consultar as preferências.", 401);
    if (session.impersonator) throw new NoticeError("Não podes alterar preferências durante a impersonação.", 403);
    const user = session.user;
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
    const session = await sessionContext();
    if (!session) throw new NoticeError("Inicia sessão para alterar as preferências.", 401);
    if (session.impersonator) throw new NoticeError("Não podes alterar preferências durante a impersonação.", 403);
    const user = session.user;
    mutationGuard(req);
    const body = await req.json().catch(() => null);
    if (!body || typeof body.activityEmailEnabled !== "boolean")
      throw new NoticeError("Preferência inválida.", 400);

    const updated = await prisma.$transaction((tx) =>
      setActivityEmailPreference(tx, user.id, body.activityEmailEnabled),
    ).catch((error: unknown) => {
      if (error instanceof Error && error.message === "ACCOUNT_NOT_FOUND")
        throw new NoticeError("Conta não encontrada.", 404);
      throw error;
    });
    return NextResponse.json(updated, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return noticeFailure(error);
  }
}
