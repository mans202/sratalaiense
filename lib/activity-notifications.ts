import type { Prisma } from "@prisma/client";
import { institutionalEmail, activityAppOrigin } from "./email/template";

export type ActivityEventType =
  | "CALLUP_PUBLISHED"
  | "EVALUATION_PUBLISHED"
  | "MATCH_CHANGED"
  | "TRAINING_CHANGED";

export type ActivitySourceType = "MATCH" | "TRAINING" | "EVALUATION";

type EventInput = {
  clubId: string | null;
  teamId: string;
  sourceType: ActivitySourceType;
  sourceId: string;
  eventKey: string;
  type: ActivityEventType;
  title: string;
  body: string;
  href: string;
  athleteId?: string;
  includeCoaches?: boolean;
};

const emailCopy: Record<ActivityEventType, { subject: string; body: string; action: string }> = {
  CALLUP_PUBLISHED: {
    subject: "Nova convocatória",
    body: "Foi publicada uma convocatória relativa a um atleta associado à tua conta. Entra na plataforma para consultar a informação disponível.",
    action: "Consultar convocatória",
  },
  EVALUATION_PUBLISHED: {
    subject: "Nova avaliação publicada",
    body: "Foi publicada uma avaliação desportiva de um atleta associado à tua conta. Entra na plataforma para consultar a informação disponível.",
    action: "Consultar avaliação",
  },
  MATCH_CHANGED: {
    subject: "Alteração num jogo",
    body: "A informação de um jogo da equipa foi atualizada. Entra na plataforma para consultar o calendário.",
    action: "Consultar jogos",
  },
  TRAINING_CHANGED: {
    subject: "Alteração num treino",
    body: "A informação de um treino da equipa foi atualizada ou o treino foi cancelado. Entra na plataforma para consultar o calendário.",
    action: "Consultar treinos",
  },
};

/**
 * Creates in-app notifications and, only for opted-in users while delivery is
 * explicitly enabled, durable email outbox rows in the caller's transaction.
 * Recipients and their authorization context are always resolved server-side.
 */
export async function emitTeamActivityNotification(
  tx: Prisma.TransactionClient,
  input: EventInput,
) {
  if (!input.eventKey || input.eventKey.length > 180) {
    throw new Error("Invalid activity notification event key");
  }
  if (!input.sourceId || input.sourceId.length > 100) {
    throw new Error("Invalid activity notification source");
  }
  if (!input.href.startsWith("/") || input.href.startsWith("//")) {
    throw new Error("Activity notification links must be relative application paths");
  }

  const team = await tx.team.findFirst({
    where: {
      id: input.teamId,
      ...(input.clubId ? { clubId: input.clubId } : {}),
    },
    select: { id: true, clubId: true },
  });
  if (!team) throw new Error("Notification team is outside the authorized club");

  const athleteIds = input.athleteId
    ? [input.athleteId]
    : (await tx.teamMembership.findMany({
        where: {
          teamId: team.id,
          athlete: { isActive: true, ...(team.clubId ? { clubId: team.clubId } : {}) },
        },
        select: { athleteId: true },
      })).map((membership) => membership.athleteId);

  const guardianRows = athleteIds.length
    ? await tx.guardianLink.findMany({
        where: {
          athleteId: { in: athleteIds },
          athlete: { isActive: true, ...(team.clubId ? { clubId: team.clubId } : {}) },
          user: { isActive: true },
        },
        select: { userId: true, athleteId: true },
      })
    : [];

  const coachRows = input.includeCoaches
    ? await tx.coachAssignment.findMany({
        where: { teamId: team.id, user: { isActive: true } },
        select: { userId: true },
      })
    : [];

  const contexts = new Map<string, { guardianAthleteIds: Set<string>; coach: boolean }>();
  for (const row of guardianRows) {
    const current = contexts.get(row.userId) || { guardianAthleteIds: new Set<string>(), coach: false };
    current.guardianAthleteIds.add(row.athleteId);
    contexts.set(row.userId, current);
  }
  for (const row of coachRows) {
    const current = contexts.get(row.userId) || { guardianAthleteIds: new Set<string>(), coach: false };
    current.coach = true;
    contexts.set(row.userId, current);
  }

  const recipients = [...contexts.entries()];
  if (!recipients.length) return { count: 0, emailQueued: 0, emailDeliveryIds: [] as string[] };

  const inserted = await tx.activityNotification.createManyAndReturn({
    data: recipients.map(([userId, context]) => ({
      userId,
      clubId: team.clubId,
      eventKey: input.eventKey,
      type: input.type,
      title: input.title.slice(0, 160),
      body: input.body.slice(0, 500),
      href: input.href.slice(0, 300),
      sourceType: input.sourceType,
      sourceId: input.sourceId,
      teamId: team.id,
      guardianAthleteIds: [...context.guardianAthleteIds],
      coachAssignmentTeamId: context.coach ? team.id : null,
      recipientContextVersion: 1,
    })),
    skipDuplicates: true,
    select: { id: true, userId: true },
  });

  // Only notifications inserted in this transaction may create new outbox rows.
  // A replay of an old event never becomes a retroactive email.
  if (process.env.EMAIL_DELIVERY_ENABLED !== "true" || process.env.ACTIVITY_EMAIL_DELIVERY_ENABLED !== "true" || !inserted.length) {
    return { count: inserted.length, emailQueued: 0, emailDeliveryIds: [] as string[] };
  }

  const notificationRows = await tx.activityNotification.findMany({
    where: { id: { in: inserted.map((row) => row.id) } },
    select: {
      id: true,
      userId: true,
      type: true,
      recipientContextVersion: true,
      sourceType: true,
      sourceId: true,
      teamId: true,
      guardianAthleteIds: true,
      coachAssignmentTeamId: true,
      user: { select: { email: true, name: true, isActive: true, activityEmailEnabled: true } },
    },
  });
  const copy = emailCopy[input.type];
  let actionUrl: string;
  let activityOrigin: string;
  try {
    activityOrigin = activityAppOrigin();
    actionUrl = new URL(input.href, activityOrigin).toString();
  } catch {
    console.error("[activity-email] origin_skipped", { category: "origin_configuration" });
    return { count: inserted.length, emailQueued: 0, emailDeliveryIds: [] as string[] };
  }
  let emailQueued = 0;
  const emailDeliveryIds: string[] = [];
  for (const notification of notificationRows) {
    if (
      !notification.user.isActive ||
      !notification.user.activityEmailEnabled ||
      !notification.user.email ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(notification.user.email) ||
      notification.recipientContextVersion !== 1 ||
      !notification.sourceType ||
      !notification.sourceId ||
      !notification.teamId ||
      (!notification.guardianAthleteIds.length && !notification.coachAssignmentTeamId)
    ) continue;
    let content: { html: string; text: string };
    try {
      content = institutionalEmail({
        title: copy.subject,
        body: copy.body,
        recipientName: notification.user.name,
        action: { label: copy.action, url: actionUrl },
        footer: "Recebeste esta mensagem porque ativaste os emails de notificações desportivas. A notificação completa está disponível na plataforma após iniciares sessão.",
        origin: activityOrigin,
      });
    } catch {
      // A template/configuration problem must never roll back the in-app notice.
      console.error("[activity-email] template_skipped", { category: "template_configuration" });
      continue;
    }

    // Isolate each optional outbox insert. If email persistence fails, roll back
    // only this savepoint and keep the in-app ActivityNotification transaction.
    await tx.$executeRawUnsafe("SAVEPOINT activity_email_outbox");
    try {
      const created = await tx.emailDelivery.createManyAndReturn({
        data: [{
          activityNotificationId: notification.id,
          recipientId: notification.userId,
          recipientEmail: notification.user.email,
          recipientName: notification.user.name,
          subject: copy.subject,
          body: copy.body,
          htmlBody: content.html,
          textBody: content.text,
          idempotencyKey: "activity/" + notification.id + "/" + notification.userId,
        }],
        skipDuplicates: true,
        select: { id: true },
      });
      await tx.$executeRawUnsafe("RELEASE SAVEPOINT activity_email_outbox");
      emailQueued += created.length;
      emailDeliveryIds.push(...created.map((row) => row.id));
    } catch {
      await tx.$executeRawUnsafe("ROLLBACK TO SAVEPOINT activity_email_outbox");
      await tx.$executeRawUnsafe("RELEASE SAVEPOINT activity_email_outbox");
      console.error("[activity-email] outbox_insert_skipped", { category: "outbox_persistence" });
    }
  }
  return { count: inserted.length, emailQueued, emailDeliveryIds };
}
