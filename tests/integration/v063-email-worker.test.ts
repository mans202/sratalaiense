import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { createTestDatabase } from "../helpers/test-database";
import { processDelivery } from "../../lib/email/worker";
import { prisma } from "../../lib/db";

let db: Awaited<ReturnType<typeof createTestDatabase>>;
before(async () => { db = await createTestDatabase(); });
after(async () => { await db?.close(); await prisma.$disconnect(); });

async function createTrainingNotice(id: string, userId: string, guardian: boolean) {
  const notificationId = "worker-notice-" + id;
  await db.prisma.activityNotification.create({
    data: {
      id: notificationId,
      userId,
      clubId: null,
      eventKey: "worker-event-" + id,
      type: "TRAINING_CHANGED",
      title: "Treino alterado",
      body: "Consulta o calendário.",
      href: "/treinos",
      sourceType: "TRAINING",
      sourceId: "worker-training",
      teamId: "team-a",
      guardianAthleteIds: guardian ? ["athlete-a"] : [],
      coachAssignmentTeamId: guardian ? null : "team-a",
      recipientContextVersion: 1,
    },
  });
  await db.prisma.emailDelivery.create({
    data: {
      id: "worker-email-" + id,
      activityNotificationId: notificationId,
      recipientId: userId,
      recipientEmail: guardian ? "guardian@example.invalid" : "coach@example.invalid",
      subject: "Treino alterado",
      body: "Consulta o calendário.",
      htmlBody: "<p>Consulta o calendário.</p>",
      textBody: "Consulta o calendário.",
      idempotencyKey: "worker-key-" + id,
    },
  });
}

test("activity email worker revalidates GuardianLink and accepts only a currently linked recipient", async () => {
  const oldEnabled = process.env.EMAIL_DELIVERY_ENABLED;
  const oldActivityEnabled = process.env.ACTIVITY_EMAIL_DELIVERY_ENABLED;
  const oldPreference = await db.prisma.user.findUniqueOrThrow({ where: { id: "test-guardian" }, select: { activityEmailEnabled: true } });
  try {
    await db.prisma.user.update({ where: { id: "test-guardian" }, data: { activityEmailEnabled: true } });
    await db.prisma.trainingSession.create({
      data: { id: "worker-training", teamId: "team-a", startsAt: new Date("2026-12-05T10:00:00Z"), durationMinutes: 90 },
    });
    await createTrainingNotice("valid-guardian", "test-guardian", true);
    process.env.EMAIL_DELIVERY_ENABLED = "true";
    process.env.ACTIVITY_EMAIL_DELIVERY_ENABLED = "true";
    let sent = 0;
    await processDelivery("worker-email-valid-guardian", async (message) => {
      sent += 1;
      assert.equal(message.to, "guardian@example.invalid");
      return { provider: "mock", messageId: "mock-guardian-accepted" };
    });
    assert.equal(sent, 1);
    assert.equal((await db.prisma.emailDelivery.findUniqueOrThrow({ where: { id: "worker-email-valid-guardian" } })).status, "ACCEPTED");

    await createTrainingNotice("revoked-guardian", "test-guardian", true);
    await db.prisma.guardianLink.delete({ where: { userId_athleteId: { userId: "test-guardian", athleteId: "athlete-a" } } });
    sent = 0;
    await processDelivery("worker-email-revoked-guardian", async () => {
      sent += 1;
      return { provider: "mock", messageId: "must-not-send" };
    });
    const revoked = await db.prisma.emailDelivery.findUniqueOrThrow({ where: { id: "worker-email-revoked-guardian" } });
    assert.equal(sent, 0);
    assert.equal(revoked.status, "CANCELLED");
    assert.equal(revoked.lastErrorCode, "ACTIVITY_RECIPIENT_NOT_AUTHORIZED");
  } finally {
    if (oldEnabled === undefined) delete process.env.EMAIL_DELIVERY_ENABLED;
    else process.env.EMAIL_DELIVERY_ENABLED = oldEnabled;
    if (oldActivityEnabled === undefined) delete process.env.ACTIVITY_EMAIL_DELIVERY_ENABLED;
    else process.env.ACTIVITY_EMAIL_DELIVERY_ENABLED = oldActivityEnabled;
    await db.prisma.user.update({ where: { id: "test-guardian" }, data: { activityEmailEnabled: oldPreference.activityEmailEnabled } });
  }
});

test("activity email worker revalidates CoachAssignment for team events", async () => {
  const oldEnabled = process.env.EMAIL_DELIVERY_ENABLED;
  const oldActivityEnabled = process.env.ACTIVITY_EMAIL_DELIVERY_ENABLED;
  const oldPreference = await db.prisma.user.findUniqueOrThrow({ where: { id: "test-coach" }, select: { activityEmailEnabled: true } });
  try {
    await db.prisma.user.update({ where: { id: "test-coach" }, data: { activityEmailEnabled: true } });
    await db.prisma.trainingSession.create({
      data: { id: "worker-training-coach", teamId: "team-a", startsAt: new Date("2026-12-06T10:00:00Z"), durationMinutes: 90 },
    });
    // The source is intentionally a real team training so the worker can verify both source and assignment.
    const notificationId = "worker-notice-valid-coach";
    await db.prisma.activityNotification.create({
      data: {
        id: notificationId, userId: "test-coach", eventKey: "worker-event-valid-coach",
        type: "TRAINING_CHANGED", title: "Treino alterado", body: "Consulta o calendário.", href: "/treinos",
        sourceType: "TRAINING", sourceId: "worker-training-coach", teamId: "team-a",
        guardianAthleteIds: [], coachAssignmentTeamId: "team-a", recipientContextVersion: 1,
      },
    });
    await db.prisma.emailDelivery.create({
      data: {
        id: "worker-email-valid-coach", activityNotificationId: notificationId, recipientId: "test-coach",
        recipientEmail: "coach@example.invalid", subject: "Treino alterado", body: "Consulta o calendário.",
        htmlBody: "<p>Consulta o calendário.</p>", textBody: "Consulta o calendário.",
        idempotencyKey: "worker-key-valid-coach",
      },
    });
    process.env.EMAIL_DELIVERY_ENABLED = "true";
    process.env.ACTIVITY_EMAIL_DELIVERY_ENABLED = "true";
    let sent = 0;
    await processDelivery("worker-email-valid-coach", async () => {
      sent += 1;
      return { provider: "mock", messageId: "mock-coach-accepted" };
    });
    assert.equal(sent, 1);
    assert.equal((await db.prisma.emailDelivery.findUniqueOrThrow({ where: { id: "worker-email-valid-coach" } })).status, "ACCEPTED");
  } finally {
    if (oldEnabled === undefined) delete process.env.EMAIL_DELIVERY_ENABLED;
    else process.env.EMAIL_DELIVERY_ENABLED = oldEnabled;
    if (oldActivityEnabled === undefined) delete process.env.ACTIVITY_EMAIL_DELIVERY_ENABLED;
    else process.env.ACTIVITY_EMAIL_DELIVERY_ENABLED = oldActivityEnabled;
    await db.prisma.user.update({ where: { id: "test-coach" }, data: { activityEmailEnabled: oldPreference.activityEmailEnabled } });
  }
});


test("activity email worker remains fail-closed when the activity feature flag is off", async () => {
  const oldEnabled = process.env.EMAIL_DELIVERY_ENABLED;
  const oldActivityEnabled = process.env.ACTIVITY_EMAIL_DELIVERY_ENABLED;
  const oldPreference = await db.prisma.user.findUniqueOrThrow({ where: { id: "test-coach" }, select: { activityEmailEnabled: true } });
  try {
    await db.prisma.user.update({ where: { id: "test-coach" }, data: { activityEmailEnabled: true } });
    await db.prisma.trainingSession.create({
      data: { id: "worker-training-disabled", teamId: "team-a", startsAt: new Date("2026-12-07T10:00:00Z"), durationMinutes: 90 },
    });
    await db.prisma.activityNotification.create({
      data: {
        id: "worker-notice-disabled", userId: "test-coach", eventKey: "worker-event-disabled",
        type: "TRAINING_CHANGED", title: "Treino alterado", body: "Consulta o calendário.", href: "/treinos",
        sourceType: "TRAINING", sourceId: "worker-training-disabled", teamId: "team-a",
        guardianAthleteIds: [], coachAssignmentTeamId: "team-a", recipientContextVersion: 1,
      },
    });
    await db.prisma.emailDelivery.create({
      data: {
        id: "worker-email-disabled", activityNotificationId: "worker-notice-disabled", recipientId: "test-coach",
        recipientEmail: "coach@example.invalid", subject: "Treino alterado", body: "Consulta o calendário.",
        htmlBody: "<p>Consulta o calendário.</p>", textBody: "Consulta o calendário.",
        idempotencyKey: "worker-key-disabled",
      },
    });
    process.env.EMAIL_DELIVERY_ENABLED = "true";
    delete process.env.ACTIVITY_EMAIL_DELIVERY_ENABLED;
    let sent = 0;
    await processDelivery("worker-email-disabled", async () => {
      sent += 1;
      return { provider: "mock", messageId: "must-not-send" };
    });
    const result = await db.prisma.emailDelivery.findUniqueOrThrow({ where: { id: "worker-email-disabled" } });
    assert.equal(sent, 0);
    assert.equal(result.status, "CANCELLED");
    assert.equal(result.lastErrorCode, "ACTIVITY_EMAIL_DELIVERY_DISABLED");
  } finally {
    if (oldEnabled === undefined) delete process.env.EMAIL_DELIVERY_ENABLED;
    else process.env.EMAIL_DELIVERY_ENABLED = oldEnabled;
    if (oldActivityEnabled === undefined) delete process.env.ACTIVITY_EMAIL_DELIVERY_ENABLED;
    else process.env.ACTIVITY_EMAIL_DELIVERY_ENABLED = oldActivityEnabled;
    await db.prisma.user.update({ where: { id: "test-coach" }, data: { activityEmailEnabled: oldPreference.activityEmailEnabled } });
  }
});


test("activity email worker cancels a coach delivery when CoachAssignment was revoked before send", async () => {
  const oldEnabled = process.env.EMAIL_DELIVERY_ENABLED;
  const oldActivityEnabled = process.env.ACTIVITY_EMAIL_DELIVERY_ENABLED;
  const oldPreference = await db.prisma.user.findUniqueOrThrow({ where: { id: "test-coach" }, select: { activityEmailEnabled: true } });
  try {
    await db.prisma.user.update({ where: { id: "test-coach" }, data: { activityEmailEnabled: true } });
    await db.prisma.trainingSession.create({
      data: { id: "worker-training-revoked-coach", teamId: "team-a", startsAt: new Date("2026-12-08T10:00:00Z"), durationMinutes: 90 },
    });
    await db.prisma.activityNotification.create({
      data: {
        id: "worker-notice-revoked-coach", userId: "test-coach", eventKey: "worker-event-revoked-coach",
        type: "TRAINING_CHANGED", title: "Treino alterado", body: "Consulta o calendário.", href: "/treinos",
        sourceType: "TRAINING", sourceId: "worker-training-revoked-coach", teamId: "team-a",
        guardianAthleteIds: [], coachAssignmentTeamId: "team-a", recipientContextVersion: 1,
      },
    });
    await db.prisma.emailDelivery.create({
      data: {
        id: "worker-email-revoked-coach", activityNotificationId: "worker-notice-revoked-coach", recipientId: "test-coach",
        recipientEmail: "coach@example.invalid", subject: "Treino alterado", body: "Consulta o calendário.",
        htmlBody: "<p>Consulta o calendário.</p>", textBody: "Consulta o calendário.",
        idempotencyKey: "worker-key-revoked-coach",
      },
    });
    // Revoke the concrete team assignment after the notification/outbox exists but before processing.
    await db.prisma.coachAssignment.delete({ where: { teamId_userId: { teamId: "team-a", userId: "test-coach" } } });
    process.env.EMAIL_DELIVERY_ENABLED = "true";
    process.env.ACTIVITY_EMAIL_DELIVERY_ENABLED = "true";
    let sent = 0;
    await processDelivery("worker-email-revoked-coach", async () => {
      sent += 1;
      return { provider: "mock", messageId: "must-not-send" };
    });
    const result = await db.prisma.emailDelivery.findUniqueOrThrow({ where: { id: "worker-email-revoked-coach" } });
    assert.equal(sent, 0);
    assert.equal(result.status, "CANCELLED");
    assert.equal(result.lastErrorCode, "ACTIVITY_RECIPIENT_NOT_AUTHORIZED");
  } finally {
    await db.prisma.coachAssignment.upsert({
      where: { teamId_userId: { teamId: "team-a", userId: "test-coach" } },
      create: { userId: "test-coach", teamId: "team-a" },
      update: {},
    });
    if (oldEnabled === undefined) delete process.env.EMAIL_DELIVERY_ENABLED;
    else process.env.EMAIL_DELIVERY_ENABLED = oldEnabled;
    if (oldActivityEnabled === undefined) delete process.env.ACTIVITY_EMAIL_DELIVERY_ENABLED;
    else process.env.ACTIVITY_EMAIL_DELIVERY_ENABLED = oldActivityEnabled;
    await db.prisma.user.update({ where: { id: "test-coach" }, data: { activityEmailEnabled: oldPreference.activityEmailEnabled } });
  }
});
