import { createHash, randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { writeSportsAudit } from "./sports-audit";
import { appOrigin, institutionalEmail } from "./email/template";
import {
  authorsNotices,
  canPublish,
  canEditNotice,
  managesNotices,
  NoticeError,
  parseNotice,
  type NoticeActor,
  type NoticeInput,
} from "./announcement-policy";
type DB = Prisma.TransactionClient;
async function assigned(db: DB, user: NoticeActor, teamId: string | null) {
  return (
    !!teamId &&
    !!(await db.coachAssignment.findUnique({
      where: { teamId_userId: { teamId, userId: user.id } },
    }))
  );
}
async function authorize(db: DB, user: NoticeActor, input: NoticeInput, clubId?: string) {
  if (!authorsNotices(user.role))
    throw new NoticeError("Sem permissão para publicar avisos.", 403);
  const ownTeam =
    user.role === "COACH" ? await assigned(db, user, input.teamId) : false;
  if (!canPublish(user.role, input.audience, ownTeam))
    throw new NoticeError("Sem permissão para estes destinatários.", 403);
  if (
    input.teamId &&
    !(await db.team.findUnique({
      where: { id: input.teamId, ...(clubId ? { clubId } : {}) },
      select: { id: true },
    }))
  )
    throw new NoticeError("A equipa selecionada não está autorizada ou já não está disponível.", clubId ? 403 : 400);
}
async function publish(db: DB, id: string) {
  const notice = await db.announcement.findUniqueOrThrow({ where: { id } });
  const users = await db.user.findMany({
    where: {
      isActive: true,
      ...(notice.clubId ? { clubMemberships: { some: { clubId: notice.clubId, isActive: true } } } : {}),
      ...(notice.audience === "ALL"
        ? {}
        : {
            OR: [
              { role: { in: ["ADMIN", "COORDINATOR", "ADMINISTRATIVE"] } },
              { coaches: { some: { teamId: notice.teamId! } } },
              {
                guardians: {
                  some: {
                    athlete: {
                      memberships: { some: { teamId: notice.teamId! } },
                    },
                  },
                },
              },
            ],
          }),
    },
    select: { id: true, email: true, name: true },
  });
  if (!users.length)
    throw new NoticeError(
      "Não existem destinatários ativos para este aviso.",
      422,
    );
  await db.notification.createMany({
    data: users.map((u) => ({
      id: randomUUID(),
      announcementId: id,
      userId: u.id,
    })),
    skipDuplicates: true,
  });
  await db.emailDelivery.createMany({
    data: users.map((u) => {
      const content = institutionalEmail({
        title: notice.title,
        body: notice.body,
        recipientName: u.name,
        action: {
          label: "Consultar notificações",
          url: appOrigin() + "/notificacoes",
        },
      });
      return {
        id: randomUUID(),
        announcementId: id,
        recipientId: u.id,
        recipientEmail: u.email,
        recipientName: u.name,
        subject: notice.title,
        body: notice.body,
        htmlBody: content.html,
        textBody: content.text,
        announcementVersion: notice.version,
        idempotencyKey: "notice/" + id + "/" + u.id,
      };
    }),
    skipDuplicates: true,
  });
  await db.announcement.update({
    where: { id },
    data: { status: "PUBLISHED", publishedAt: new Date(), emailEnabled: true },
  });
  return users.length;
}
export async function createNotice(
  user: NoticeActor,
  value: unknown,
  key: string,
  clubId?: string,
) {
  if (!authorsNotices(user.role))
    throw new NoticeError("Sem permissão para gerir avisos.", 403);
  const input = parseNotice(value);
  const fingerprint = createHash("sha256")
    .update(JSON.stringify(input))
    .digest("hex");
  const scopedKey = user.id + ":" + key;
  return prisma.$transaction(
    async (db) => {
      await authorize(db, user, input, clubId);
      const existing = await db.announcement.findUnique({
        where: { requestKey: scopedKey },
      });
      if (existing) {
        if (clubId && existing.clubId !== clubId) throw new NoticeError('Chave de pedido indisponível.', 409);
        if (existing.requestHash !== fingerprint)
          throw new NoticeError(
            "Este pedido já foi usado com conteúdo diferente.",
            409,
          );
        return { id: existing.id, status: existing.status, replayed: true };
      }
      const a = await db.announcement.create({
        data: {
          title: input.title,
          body: input.body,
          authorId: user.id,
          ...(clubId ? { clubId } : {}),
          audience: input.audience,
          teamId: input.teamId,
          status: "DRAFT",
          requestKey: scopedKey,
          requestHash: fingerprint,
        },
      });
      await db.announcementRevision.create({
        data: {
          announcementId: a.id,
          actorId: user.id,
          version: a.version,
          title: a.title,
          body: a.body,
        },
      });
      const recipientCount = input.intent === "PUBLISH" ? await publish(db, a.id) : 0;
      await writeSportsAudit(db, { clubId: a.clubId ?? clubId ?? null, actorId: user.id, entityType: "ANNOUNCEMENT", entityId: a.id, action: input.intent === "PUBLISH" ? "PUBLISHED" : "CREATED", after: { title: a.title, audience: a.audience, teamId: a.teamId, status: input.intent === "PUBLISH" ? "PUBLISHED" : "DRAFT" }, metadata: { version: a.version, recipientCount } });
      return {
        id: a.id,
        status: input.intent === "PUBLISH" ? "PUBLISHED" : "DRAFT",
        replayed: false,
      };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}
export async function updateNotice(
  user: NoticeActor,
  id: string,
  value: unknown,
  clubId?: string,
) {
  if (!authorsNotices(user.role))
    throw new NoticeError("Sem permissão para gerir avisos.", 403);
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new NoticeError("Pedido inválido.");
  const v = value as Record<string, unknown>;
  if (!Number.isInteger(v.version) || Number(v.version) < 1)
    throw new NoticeError("Atualiza o detalhe do aviso antes de guardar.", 409);
  return prisma.$transaction(
    async (db) => {
      const old = await db.announcement.findFirst({
        where: {
          id,
          ...(clubId ? { clubId } : {}),
          ...(user.role === "COACH"
            ? {
                authorId: user.id,
                team: { coaches: { some: { userId: user.id } } },
              }
            : {}),
        },
      });
      if (!old) throw new NoticeError("Aviso não encontrado.", 404);
      if (!canEditNotice(user, old, await assigned(db, user, old.teamId)))
        throw new NoticeError("Sem permissão para alterar este aviso.", 403);
      if (old.version !== v.version)
        throw new NoticeError(
          "Este aviso foi alterado por outra pessoa. Atualiza o detalhe antes de guardar.",
          409,
        );
      if (v.action === "ARCHIVE" || v.action === "RESTORE") {
        if (!managesNotices(user.role))
          throw new NoticeError("Sem permissão para arquivar avisos.", 403);
        const archive = v.action === "ARCHIVE";
        const updated = await db.announcement.update({
          where: { id },
          data: {
            status: archive
              ? "ARCHIVED"
              : old.publishedAt
                ? "PUBLISHED"
                : "DRAFT",
            deletedAt: archive ? new Date() : null,
            version: { increment: 1 },
          },
        });
        if (archive)
          await db.emailDelivery.updateMany({
            where: { announcementId: id, status: { in: ["PENDING", "RETRY"] } },
            data: { status: "CANCELLED" },
          });
        await writeSportsAudit(db, { clubId: old.clubId ?? clubId ?? null, actorId: user.id, entityType: "ANNOUNCEMENT", entityId: id, action: archive ? "ARCHIVED" : "RESTORED", before: { title: old.title, status: old.status, version: old.version, deletedAt: old.deletedAt }, after: { title: updated.title, status: updated.status, version: updated.version, deletedAt: updated.deletedAt } });
        return {
          id,
          status: archive
            ? "ARCHIVED"
            : old.publishedAt
              ? "PUBLISHED"
              : "DRAFT",
        };
      }
      if (old.deletedAt)
        throw new NoticeError("Restaura o aviso antes de o editar.", 409);
      const input = parseNotice(v);
      await authorize(db, user, input, clubId);
      if (
        old.publishedAt &&
        (old.teamId !== input.teamId || old.audience !== input.audience)
      )
        throw new NoticeError(
          "Os destinatários de um aviso publicado não podem ser alterados. Cria um novo aviso.",
          409,
        );
      if (old.publishedAt && input.intent === "PUBLISH")
        throw new NoticeError(
          "Este aviso já foi publicado. Guarda a edição sem reenviar.",
          409,
        );
      const a = await db.announcement.update({
        where: { id },
        data: {
          title: input.title,
          body: input.body,
          teamId: input.teamId,
          audience: input.audience,
          version: { increment: 1 },
        },
      });
      await db.announcementRevision.create({
        data: {
          announcementId: id,
          actorId: user.id,
          version: a.version,
          title: a.title,
          body: a.body,
        },
      });
      const recipientCount = !old.publishedAt && input.intent === "PUBLISH" ? await publish(db, id) : 0;
      await writeSportsAudit(db, { clubId: old.clubId ?? clubId ?? null, actorId: user.id, entityType: "ANNOUNCEMENT", entityId: id, action: !old.publishedAt && input.intent === "PUBLISH" ? "PUBLISHED" : "UPDATED", before: { title: old.title, audience: old.audience, teamId: old.teamId, status: old.status, version: old.version }, after: { title: a.title, audience: a.audience, teamId: a.teamId, status: !old.publishedAt && input.intent === "PUBLISH" ? "PUBLISHED" : a.status, version: a.version }, metadata: { recipientCount } });
      return {
        id,
        status:
          !old.publishedAt && input.intent === "PUBLISH"
            ? "PUBLISHED"
            : old.status,
      };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}
