import { currentClubScope, multiClubEnabled } from "../../../../lib/tenant-context";
import { NextRequest, NextResponse, after } from "next/server";
import { randomUUID } from "node:crypto";
import { currentUser, sessionContext } from "../../../../lib/session";
import { prisma } from "../../../../lib/db";
import {
  authorsNotices,
  managesNotices,
  NoticeError,
  parsePage,
} from "../../../../lib/announcement-policy";
import { updateNotice } from "../../../../lib/announcement-service";
import { writeSportsAudit } from "../../../../lib/sports-audit";
import { mutationGuard, noticeFailure } from "../../../../lib/notice-http";
import { enqueueNoticeMail } from "../../../../lib/email/queue";
import { canPerformClubAction } from "../../../../lib/club-permissions";
type Params = { params: Promise<{ id: string }> };
export async function GET(req: NextRequest, { params }: Params) {
  try {
    const user = await currentUser();
    if (!user)
      throw new NoticeError("Inicia sessão para consultar o aviso.", 401);
    const session = await sessionContext();
    const globalAdmin = user.role === "SUPER_ADMIN" && !session?.impersonator;
    const scope = globalAdmin ? null : await currentClubScope(user.id);
    if (!globalAdmin && !scope) throw new NoticeError("Clube não autorizado.", 403);
    if (!authorsNotices(scope?.role ?? user.role) || (scope && !await canPerformClubAction({userId:user.id,clubId:scope.clubId,role:scope.role,area:'COMMUNICATIONS',action:'VIEW'})))
      throw new NoticeError("Sem permissão para gerir avisos.", 403);
    const { id } = await params,
      page = parsePage(req.nextUrl.searchParams.get("page"));
    const a = await prisma.announcement.findFirst({
      where: {
        id,
        ...(scope ? { clubId: scope.clubId } : {}),
        ...((scope?.role ?? user.role) === "COACH"
          ? {
              authorId: user.id,
              team: { coaches: { some: { userId: user.id } } },
            }
          : {}),
      },
      include: {
        team: { select: { name: true } },
        author: { select: { name: true } },
        _count: { select: { notifications: true } },
        revisions: {
          select: { version: true, title: true, createdAt: true },
          orderBy: { version: "desc" },
          take: 10,
        },
      },
    });
    if (!a) throw new NoticeError("Aviso não encontrado.", 404);
    const recipients = await prisma.notification.findMany({
      where: { announcementId: id },
      select: {
        userId: true,
        readAt: true,
        user: { select: { name: true, email: true, role: true } },
      },
      orderBy: { userId: "asc" },
      skip: (page - 1) * 25,
      take: 25,
    });
    const deliveries = await prisma.emailDelivery.findMany({
      where: {
        announcementId: id,
        recipientId: { in: recipients.map((r) => r.userId) },
      },
      select: {
        recipientId: true,
        status: true,
        attempts: true,
        acceptedAt: true,
        deliveredAt: true,
        lastErrorCode: true,
        announcementVersion: true,
      },
    });
    return NextResponse.json(
      {
        announcement: a,
        recipients: recipients.map((r) => ({
          userId: r.userId,
          name: r.user.name,
          role: r.user.role,
          email: managesNotices(scope?.role ?? user.role) ? r.user.email : undefined,
          readAt: r.readAt,
          delivery: deliveries.find((d) => d.recipientId === r.userId) || null,
        })),
        total: a._count.notifications,
        page,
        pageSize: 25,
        canManage: managesNotices(scope?.role ?? user.role),
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return noticeFailure(error);
  }
}
export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const user = await currentUser();
    if (!user) throw new NoticeError("Inicia sessão para alterar avisos.", 401);
    const session = await sessionContext();
    const globalAdmin = user.role === "SUPER_ADMIN" && !session?.impersonator;
    const scope = globalAdmin ? null : await currentClubScope(user.id);
    if (!globalAdmin && !scope) throw new NoticeError("Clube não autorizado.", 403);
    mutationGuard(req);
    const { id } = await params;
    const value = await req.json();
    const permission: 'MANAGE'|'DELETE'|'UPDATE'|'PUBLISH' = value?.action === 'RETRY_EMAIL' ? 'MANAGE' : value?.action === 'ARCHIVE' ? 'DELETE' : value?.intent === 'PUBLISH' ? 'PUBLISH' : 'UPDATE';
    if (scope && !await canPerformClubAction({userId:user.id,clubId:scope.clubId,role:scope.role,area:'COMMUNICATIONS',action:permission})) throw new NoticeError("Sem permissão para alterar avisos.",403);
    if (value?.action === "RETRY_EMAIL") {
      if (!managesNotices(scope?.role ?? user.role))
        throw new NoticeError("Sem permissão para reenviar emails.", 403);
      const a = await prisma.announcement.findFirst({ where: { id, ...(scope ? { clubId: scope.clubId } : {}) } });
      if (!a || a.deletedAt || a.status !== "PUBLISHED")
        throw new NoticeError("O aviso não está publicado.", 409);
      // Never reset accepted/delivered/ambiguous outcomes: their recipients may already have received mail.
      const eligible = await prisma.emailDelivery.findMany({
        where: { announcementId: id, status: { in: ["FAILED", "RETRY"] } },
        select: { id: true, status: true, attempts: true },
      });
      const queuedCount = await prisma.$transaction(async tx => {
        let queued = 0;
        for (const job of eligible) {
          const result = await tx.emailDelivery.updateMany({
            where: { id: job.id, status: job.status, attempts: job.attempts },
            data: {
              status: "PENDING",
              nextAttemptAt: new Date(),
              maxAttempts: { increment: 5 },
              retryRequestedById: user.id,
              retryRequestedAt: new Date(),
              ...(job.status === "FAILED"
                ? {
                    firstAttemptAt: null,
                    idempotencyKey:
                      "notice-retry/" + job.id + "/" + randomUUID(),
                  }
                : {}),
            },
          });
          queued += result.count;
        }
        await writeSportsAudit(tx, { clubId: a.clubId, actorId: user.id, entityType: 'ANNOUNCEMENT', entityId: id, action: 'EMAIL_RETRY_REQUESTED', before: { eligibleJobs: eligible.length }, after: { queuedJobs: queued } });
        return queued;
      });
      after(() => enqueueNoticeMail(id));
      return NextResponse.json({ id, queued: queuedCount > 0, queuedCount }, { status: 202 });
    }
    const result = await updateNotice({ ...user, role: scope?.role ?? user.role }, id, value, scope?.clubId);
    if (result.status === "PUBLISHED") after(() => enqueueNoticeMail(id));
    return NextResponse.json(result);
  } catch (error) {
    return noticeFailure(error);
  }
}
export async function DELETE(req: NextRequest, context: Params) {
  try {
    const user = await currentUser();
    if (!user)
      throw new NoticeError("Inicia sessão para arquivar avisos.", 401);
    const session = await sessionContext();
    const globalAdmin = user.role === "SUPER_ADMIN" && !session?.impersonator;
    const scope = globalAdmin ? null : await currentClubScope(user.id);
    if (!globalAdmin && !scope) throw new NoticeError("Clube não autorizado.", 403);
    mutationGuard(req);
    const { id } = await context.params;
    const b = await req.json();
    if (scope && !await canPerformClubAction({userId:user.id,clubId:scope.clubId,role:scope.role,area:'COMMUNICATIONS',action:'DELETE'})) throw new NoticeError("Sem permissão para arquivar avisos.",403);
    return NextResponse.json(
      await updateNotice({ ...user, role: scope?.role ?? user.role }, id, { action: "ARCHIVE", version: b.version }, scope?.clubId),
    );
  } catch (error) {
    return noticeFailure(error);
  }
}
