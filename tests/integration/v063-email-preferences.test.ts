import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { createTestDatabase } from "../helpers/test-database";
import { setActivityEmailPreference } from "../../lib/activity-email-preferences";

let db: Awaited<ReturnType<typeof createTestDatabase>>;
before(async () => { db = await createTestDatabase(); });
after(async () => { await db?.close(); });

test("activity email preference defaults off and opt-out cancels only unstarted activity deliveries", async () => {
  const userId = "test-guardian";
  const user = await db.prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { activityEmailEnabled: true },
  });
  assert.equal(user.activityEmailEnabled, false);

  const states = ["PENDING", "RETRY", "ACCEPTED", "DELIVERED"] as const;
  for (const [index, status] of states.entries()) {
    const notificationId = "preference-notice-" + index;
    await db.prisma.activityNotification.create({
      data: {
        id: notificationId,
        userId,
        clubId: null,
        eventKey: "preference-event-" + index,
        type: "MATCH_CHANGED",
        title: "Jogo alterado",
        body: "Consulta a plataforma.",
        href: "/jogos",
        sourceType: "MATCH",
        sourceId: "match-a",
        teamId: "team-a",
        guardianAthleteIds: ["athlete-a"],
        recipientContextVersion: 1,
      },
    });
    await db.prisma.emailDelivery.create({
      data: {
        id: "preference-email-" + index,
        activityNotificationId: notificationId,
        recipientId: userId,
        recipientEmail: "guardian@example.invalid",
        subject: "Jogo alterado",
        body: "Conteúdo",
        htmlBody: "<p>Conteúdo</p>",
        textBody: "Conteúdo",
        idempotencyKey: "preference-key-" + index,
        status,
      },
    });
  }

  const optedOut = await db.prisma.$transaction((tx) =>
    setActivityEmailPreference(tx, userId, false),
  );
  assert.equal(optedOut.cancelled, 2);
  const deliveries = await db.prisma.emailDelivery.findMany({
    where: { recipientId: userId, activityNotificationId: { not: null } },
    orderBy: { id: "asc" },
    select: { status: true },
  });
  assert.deepEqual(deliveries.map((row) => row.status), ["CANCELLED", "CANCELLED", "ACCEPTED", "DELIVERED"]);
  assert.equal((await db.prisma.user.findUniqueOrThrow({ where: { id: userId } })).activityEmailEnabled, false);

  const optedIn = await db.prisma.$transaction((tx) =>
    setActivityEmailPreference(tx, userId, true),
  );
  assert.equal(optedIn.activityEmailEnabled, true);
  assert.equal(optedIn.cancelled, 0);
  assert.equal(await db.prisma.emailDelivery.count({ where: { recipientId: userId, activityNotificationId: { not: null } } }), 4,
    "opting in must not create retroactive deliveries");
});
