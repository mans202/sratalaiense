import { currentClubScope } from "../../../lib/tenant-context";
import { canPerformClubAction } from "../../../lib/club-permissions";
import { NextRequest, NextResponse, after } from "next/server";
import { createHash } from "node:crypto";
import { createNotice } from "../../../lib/announcement-service";
import { enqueueNoticeMail } from "../../../lib/email/queue";
import { requestKey } from "../../../lib/announcement-policy";
import { currentUser, sessionContext } from "../../../lib/session";
import { prisma } from "../../../lib/db";
import { NoticeError, parsePage } from "../../../lib/announcement-policy";
import { mutationGuard, noticeFailure } from "../../../lib/notice-http";
// Compatibility for cached v0.19 clients: publish immediately; deduplicate identical
// legacy submissions per actor/day when the old client has no request key.
export async function POST(req: NextRequest) {
  try {
    const user = await currentUser();
    if (!user)
      throw new NoticeError("Inicia sessão para publicar avisos.", 401);
    const session = await sessionContext();
    if (user.role !== 'SUPER_ADMIN' || session?.impersonator)
      throw new NoticeError("Publicação legada reservada ao administrador global.", 403);
    mutationGuard(req);
    const input = await req.json();
    const legacyKey =
      req.headers.get("idempotency-key") ||
      createHash("sha256")
        .update(JSON.stringify(input) + new Date().toISOString().slice(0, 10))
        .digest("hex");
    const result = await createNotice(
      user,
      { ...input, intent: "PUBLISH" },
      requestKey(legacyKey),
    );
    if (result.status === "PUBLISHED")
      after(() => enqueueNoticeMail(result.id));
    const recipientCount = await prisma.notification.count({
      where: { announcementId: result.id },
    });
    return NextResponse.json(
      { ...result, recipientCount },
      { status: result.replayed ? 200 : 201 },
    );
  } catch (error) {
    return noticeFailure(error);
  }
}
export async function GET(req: NextRequest) {
  try {
    const user = await currentUser();
    if (!user)
      throw new NoticeError("Inicia sessão para consultar notificações.", 401);
    const session = await sessionContext();
    const globalAdmin = user.role === 'SUPER_ADMIN' && !session?.impersonator;
    const scope = globalAdmin ? null : await currentClubScope(user.id);
    if (!globalAdmin && !scope) throw new NoticeError("Clube não autorizado.", 403);
    if (!globalAdmin && !await canPerformClubAction({ userId: user.id, clubId: scope!.clubId, role: scope!.role, area: 'COMMUNICATIONS', action: 'VIEW' })) throw new NoticeError("Sem permissão para consultar notificações.", 403);
    const page = parsePage(req.nextUrl.searchParams.get("page")),
      filter = req.nextUrl.searchParams.get("filter") || "ALL",
      q = (req.nextUrl.searchParams.get("q") || "").trim().slice(0, 160);
    if (!["ALL", "UNREAD", "READ"].includes(filter))
      throw new NoticeError("Filtro inválido.");
    const base = {
      userId: user.id,
      announcement: { deletedAt: null, status: "PUBLISHED" as const, ...(scope ? { clubId: scope.clubId } : {}) },
    };
    const where = {
      ...base,
      ...(filter === "UNREAD"
        ? { readAt: null }
        : filter === "READ"
          ? { readAt: { not: null } }
          : {}),
      announcement: {
        ...base.announcement,
        ...(q
          ? {
              OR: [
                { title: { contains: q, mode: "insensitive" as const } },
                { body: { contains: q, mode: "insensitive" as const } },
              ],
            }
          : {}),
      },
    };
    const [total, unread, notifications] = await prisma.$transaction([
      prisma.notification.count({ where }),
      prisma.notification.count({ where: { ...base, readAt: null } }),
      prisma.notification.findMany({
        where,
        select: {
          id: true,
          readAt: true,
          announcement: {
            select: {
              id: true,
              title: true,
              body: true,
              createdAt: true,
              publishedAt: true,
              updatedAt: true,
              version: true,
              team: { select: { name: true } },
            },
          },
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: (page - 1) * 20,
        take: 20,
      }),
    ]);
    return NextResponse.json(
      { notifications, total, unread, page, pageSize: 20 },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return noticeFailure(error);
  }
}
export async function PATCH(req: NextRequest) {
  try {
    const user = await currentUser();
    if (!user)
      throw new NoticeError("Inicia sessão para alterar notificações.", 401);
    const session = await sessionContext();
    const globalAdmin = user.role === 'SUPER_ADMIN' && !session?.impersonator;
    const scope = globalAdmin ? null : await currentClubScope(user.id);
    if (!globalAdmin && !scope) throw new NoticeError("Clube não autorizado.", 403);
    if (!globalAdmin && !await canPerformClubAction({ userId: user.id, clubId: scope!.clubId, role: scope!.role, area: 'COMMUNICATIONS', action: 'VIEW' })) throw new NoticeError("Sem permissão para alterar notificações.", 403);
    mutationGuard(req);
    const data = await req.json();
    if (typeof data?.id !== "string" || !data.id || data.id.length > 100)
      throw new NoticeError("Notificação inválida.");
    const where = {
      id: data.id,
      userId: user.id,
      announcement: { deletedAt: null, status: "PUBLISHED" as const, ...(scope ? { clubId: scope.clubId } : {}) },
    };
    const item = await prisma.notification.findFirst({
      where,
      select: { id: true, readAt: true },
    });
    if (!item) throw new NoticeError("Notificação não encontrada.", 404);
    if (!item.readAt)
      await prisma.notification.updateMany({
        where: { ...where, readAt: null },
        data: { readAt: new Date() },
      });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return noticeFailure(error);
  }
}
