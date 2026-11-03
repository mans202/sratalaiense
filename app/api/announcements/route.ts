import { currentClubScope, multiClubEnabled } from "../../../lib/tenant-context";
import { NextRequest, NextResponse, after } from "next/server";
import { currentUser, sessionContext } from "../../../lib/session";
import { prisma } from "../../../lib/db";
import {
  authorsNotices,
  NoticeError,
  parsePage,
  requestKey,
} from "../../../lib/announcement-policy";
import { createNotice } from "../../../lib/announcement-service";
import { mutationGuard, noticeFailure } from "../../../lib/notice-http";
import { enqueueNoticeMail } from "../../../lib/email/queue";
import { canPerformClubAction } from "../../../lib/club-permissions";
export async function GET(req: NextRequest) {
  try {
    const user = await currentUser();
    if (!user)
      throw new NoticeError("Inicia sessão para consultar os avisos.", 401);
    const session = await sessionContext();
    const globalAdmin = user.role === 'SUPER_ADMIN' && !session?.impersonator;
    const scope = globalAdmin ? null : await currentClubScope(user.id);
    if (!globalAdmin && !scope) throw new NoticeError("Clube não autorizado.", 403);
    if (!authorsNotices(scope?.role ?? user.role) || (scope && !await canPerformClubAction({userId:user.id,clubId:scope.clubId,role:scope.role,area:'COMMUNICATIONS',action:'VIEW'})))
      throw new NoticeError("Sem permissão para gerir avisos.", 403);
    const q = req.nextUrl.searchParams;
    const page = parsePage(q.get("page"));
    const search = (q.get("q") || "").trim().slice(0, 160),
      status = q.get("status") || "ACTIVE",
      teamId = q.get("teamId") || "";
    if (!["ACTIVE", "DRAFT", "PUBLISHED", "ARCHIVED", "ALL"].includes(status))
      throw new NoticeError("Filtro de estado inválido.");
    const where = {
      ...(scope ? { clubId: scope.clubId } : {}),
      ...((scope?.role ?? user.role) === "COACH"
        ? {
            authorId: user.id,
            team: { coaches: { some: { userId: user.id } } },
          }
        : {}),
      ...(status === "ACTIVE"
        ? { deletedAt: null }
        : status === "ALL"
          ? {}
          : { status: status as "DRAFT" | "PUBLISHED" | "ARCHIVED" }),
      ...(teamId ? { teamId } : {}),
      ...(search
        ? {
            OR: [
              { title: { contains: search, mode: "insensitive" as const } },
              { body: { contains: search, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };
    const [total, items] = await prisma.$transaction([
      prisma.announcement.count({ where }),
      prisma.announcement.findMany({
        where,
        select: {
          id: true,
          title: true,
          body: true,
          audience: true,
          status: true,
          version: true,
          authorId: true,
          createdAt: true,
          updatedAt: true,
          publishedAt: true,
          deletedAt: true,
          teamId: true,
          team: { select: { name: true } },
          author: { select: { name: true } },
          _count: { select: { notifications: true } },
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: (page - 1) * 20,
        take: 20,
      }),
    ]);
    const counts = await prisma.emailDelivery.groupBy({
      by: ["announcementId", "status"],
      where: { announcementId: { in: items.map((x) => x.id) } },
      _count: { _all: true },
    });
    return NextResponse.json(
      {
        items: items.map((x) => ({
          ...x,
          emailCounts: Object.fromEntries(
            counts
              .filter((c) => c.announcementId === x.id)
              .map((c) => [c.status, c._count._all]),
          ),
        })),
        total,
        page,
        pageSize: 20,
        role: scope?.role ?? user.role,
        emailDispatchEnabled: process.env.EMAIL_DELIVERY_ENABLED === "true",
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return noticeFailure(error);
  }
}
export async function POST(req: NextRequest) {
  try {
    const user = await currentUser();
    if (!user)
      throw new NoticeError("Inicia sessão para publicar avisos.", 401);
    const session = await sessionContext();
    const globalAdmin = user.role === 'SUPER_ADMIN' && !session?.impersonator;
    const scope = globalAdmin ? null : await currentClubScope(user.id);
    if (!globalAdmin && !scope) throw new NoticeError("Clube não autorizado.", 403);
    if (!authorsNotices(scope?.role ?? user.role)) throw new NoticeError("Sem permissão para publicar avisos.", 403);
    mutationGuard(req);
    const input = await req.json();
    const action = input?.intent === 'PUBLISH' ? 'PUBLISH' : 'CREATE';
    if (scope && !await canPerformClubAction({userId:user.id,clubId:scope.clubId,role:scope.role,area:'COMMUNICATIONS',action})) throw new NoticeError("Sem permissão para publicar avisos.", 403);
    const result = await createNotice(
      { ...user, role: scope?.role ?? user.role },
      input,
      requestKey(req.headers.get("idempotency-key")),
      scope?.clubId,
    );
    if (result.status === "PUBLISHED")
      after(() => enqueueNoticeMail(result.id));
    return NextResponse.json(result, { status: result.replayed ? 200 : 201 });
  } catch (error) {
    return noticeFailure(error);
  }
}
