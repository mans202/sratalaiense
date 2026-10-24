import test, { before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createTestDatabase } from "../helpers/test-database";
import { MailDeliveryError } from "../../lib/mail";
let db: Awaited<ReturnType<typeof createTestDatabase>>;
let service: typeof import("../../lib/announcement-service");
let worker: typeof import("../../lib/email/worker");
const admin = { id: "test-admin", role: "ADMIN" },
  coordinator = { id: "test-coordinator", role: "COORDINATOR" },
  coach = { id: "test-coach", role: "COACH" },
  guardian = { id: "test-guardian", role: "GUARDIAN" };
const notice = {
  title: "Treino de sábado",
  body: "Levar equipamento.\nObrigado.",
  audience: "TEAM",
  teamId: "team-a",
  intent: "PUBLISH",
};
before(async () => {
  db = await createTestDatabase();
  service = await import("../../lib/announcement-service");
  worker = await import("../../lib/email/worker");
  process.env.EMAIL_DELIVERY_ENABLED = "true";
});
after(async () => {
  delete process.env.EMAIL_DELIVERY_ENABLED;
  await db?.close();
});
beforeEach(async () => {
  await db.resetNotices();
});
test("additive migration preserves legacy content/read time and never enqueues legacy mail", () => {
  assert.equal(db.migrationSnapshot.title, "Aviso anterior");
  assert.equal(db.migrationSnapshot.body, "Conteúdo histórico preservado");
  assert.equal(db.migrationSnapshot.status, "PUBLISHED");
  assert.equal(db.migrationSnapshot.published_civil, "2026-10-20 12:00");
  assert.equal(db.migrationSnapshot.read_civil, "2026-10-21 12:00");
  assert.equal(Number(db.migrationSnapshot.emails), 0);
});
test("draft creates one revision and sends nothing", async () => {
  const a = await service.createNotice(
    admin,
    { ...notice, intent: "DRAFT" },
    "draft_12345",
  );
  assert.equal(a.status, "DRAFT");
  assert.equal(await db.prisma.notification.count(), 0);
  assert.equal(await db.prisma.emailDelivery.count(), 0);
  assert.equal(await db.prisma.announcementRevision.count(), 1);
});
test("team publication snapshots only active authorized recipients and creates atomic outbox", async () => {
  const a = await service.createNotice(admin, notice, "team_12345");
  const jobs = await db.prisma.emailDelivery.findMany({
    where: { announcementId: a.id },
    orderBy: { recipientId: "asc" },
  });
  assert.deepEqual(
    jobs.map((j) => j.recipientId),
    ["test-admin", "test-coach", "test-coordinator", "test-guardian"],
  );
  assert.equal(
    await db.prisma.notification.count({ where: { announcementId: a.id } }),
    4,
  );
  assert.ok(
    jobs.every(
      (j) =>
        j.status === "PENDING" &&
        j.htmlBody.includes("Treino de sábado") &&
        j.textBody.includes("Levar equipamento."),
    ),
  );
});
test("creation replay returns same id and payload reuse is rejected", async () => {
  const first = await service.createNotice(admin, notice, "replay_12345"),
    again = await service.createNotice(admin, notice, "replay_12345");
  assert.equal(first.id, again.id);
  assert.equal(again.replayed, true);
  assert.equal(await db.prisma.announcement.count(), 1);
  assert.equal(await db.prisma.emailDelivery.count(), 4);
  await assert.rejects(
    () =>
      service.createNotice(
        admin,
        { ...notice, title: "Outro" },
        "replay_12345",
      ),
    (e) => e instanceof Error && "status" in e && e.status === 409,
  );
});
test("publishing a draft once creates recipients; repeated/stale version is rejected", async () => {
  const a = await service.createNotice(
    admin,
    { ...notice, intent: "DRAFT" },
    "publish_12345",
  );
  await service.updateNotice(admin, a.id, { ...notice, version: 1 });
  assert.equal(await db.prisma.emailDelivery.count(), 4);
  await assert.rejects(() =>
    service.updateNotice(admin, a.id, { ...notice, version: 1 }),
  );
  assert.equal(await db.prisma.emailDelivery.count(), 4);
});
test("published edit preserves original email payload, audience and delivery identities", async () => {
  const a = await service.createNotice(admin, notice, "edit_12345");
  const before = await db.prisma.emailDelivery.findMany({
    orderBy: { id: "asc" },
  });
  await service.updateNotice(coordinator, a.id, {
    ...notice,
    title: "Título corrigido",
    body: "Mensagem corrigida",
    intent: "DRAFT",
    version: 1,
  });
  const after = await db.prisma.emailDelivery.findMany({
    orderBy: { id: "asc" },
  });
  assert.deepEqual(
    after.map((j) => ({ id: j.id, html: j.htmlBody, key: j.idempotencyKey })),
    before.map((j) => ({ id: j.id, html: j.htmlBody, key: j.idempotencyKey })),
  );
  assert.equal(
    (await db.prisma.announcement.findUniqueOrThrow({ where: { id: a.id } }))
      .version,
    2,
  );
  await assert.rejects(() =>
    service.updateNotice(admin, a.id, {
      ...notice,
      teamId: "team-b",
      intent: "DRAFT",
      version: 2,
    }),
  );
});
test("coordinator has global CRUD authorization requested for v0.20", async () => {
  const a = await service.createNotice(
    coordinator,
    { ...notice, audience: "ALL", teamId: null },
    "global_12345",
  );
  assert.equal(
    await db.prisma.emailDelivery.count({ where: { announcementId: a.id } }),
    5,
  );
  await service.updateNotice(coordinator, a.id, {
    action: "ARCHIVE",
    version: 1,
  });
  assert.equal(
    (await db.prisma.announcement.findUniqueOrThrow({ where: { id: a.id } }))
      .status,
    "ARCHIVED",
  );
});
test("coach cannot publish globally or to unassigned team; guardian cannot author", async () => {
  await service.createNotice(coach, notice, "coach_a_123");
  await assert.rejects(() =>
    service.createNotice(coach, { ...notice, teamId: "team-b" }, "coach_b_123"),
  );
  await assert.rejects(() =>
    service.createNotice(
      coach,
      { ...notice, audience: "ALL" },
      "coach_all_123",
    ),
  );
  await assert.rejects(() =>
    service.createNotice(guardian, notice, "guardian_123"),
  );
  assert.equal(await db.prisma.announcement.count(), 1);
});
test("coach cannot change a published notice or another author draft", async () => {
  const own = await service.createNotice(coach, notice, "coach_edit_123");
  await assert.rejects(() =>
    service.updateNotice(coach, own.id, {
      ...notice,
      intent: "DRAFT",
      version: 1,
    }),
  );
  const other = await service.createNotice(
    admin,
    { ...notice, intent: "DRAFT" },
    "other_draft_123",
  );
  await assert.rejects(() =>
    service.updateNotice(coach, other.id, {
      ...notice,
      intent: "DRAFT",
      version: 1,
    }),
  );
});
test("archive preserves data and cancels pending work; restore never resends", async () => {
  const a = await service.createNotice(admin, notice, "archive_12345");
  await service.updateNotice(admin, a.id, { action: "ARCHIVE", version: 1 });
  assert.equal(await db.prisma.notification.count(), 4);
  assert.equal(
    await db.prisma.emailDelivery.count({ where: { status: "CANCELLED" } }),
    4,
  );
  await service.updateNotice(admin, a.id, { action: "RESTORE", version: 2 });
  assert.equal(
    (await db.prisma.announcement.findUniqueOrThrow({ where: { id: a.id } }))
      .status,
    "PUBLISHED",
  );
  assert.equal(
    await db.prisma.emailDelivery.count({ where: { status: "CANCELLED" } }),
    4,
  );
});
test("outbox failure rolls back the announcement, recipients and revision atomically", async () => {
  await db.client.query(
    `CREATE FUNCTION test_reject_outbox() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'SYNTHETIC_OUTBOX_FAILURE'; END $$; CREATE TRIGGER test_reject_outbox BEFORE INSERT ON "EmailDelivery" FOR EACH ROW EXECUTE FUNCTION test_reject_outbox()`,
  );
  try {
    await assert.rejects(() =>
      service.createNotice(admin, notice, "rollback_12345"),
    );
    assert.equal(await db.prisma.announcement.count(), 0);
    assert.equal(await db.prisma.notification.count(), 0);
    assert.equal(await db.prisma.announcementRevision.count(), 0);
  } finally {
    await db.client.query(
      'DROP TRIGGER test_reject_outbox ON "EmailDelivery"; DROP FUNCTION test_reject_outbox()',
    );
  }
});
test("worker acceptance is idempotent and records an attempt, not a false delivery", async () => {
  await service.createNotice(admin, notice, "worker_12345");
  const job = await db.prisma.emailDelivery.findFirstOrThrow();
  let sent = 0;
  const fake = async () => {
    sent++;
    return { provider: "resend", messageId: "synthetic-id" };
  };
  await worker.processDelivery(job.id, fake);
  await worker.processDelivery(job.id, fake);
  const result = await db.prisma.emailDelivery.findUniqueOrThrow({
    where: { id: job.id },
  });
  assert.equal(sent, 1);
  assert.equal(result.status, "ACCEPTED");
  assert.equal(result.deliveredAt, null);
  assert.equal(await db.prisma.emailAttempt.count(), 1);
});
test("temporary failure schedules retry, then succeeds with the same provider key and payload", async () => {
  await service.createNotice(admin, notice, "retry_12345");
  const job = await db.prisma.emailDelivery.findFirstOrThrow();
  await worker.processDelivery(job.id, async () => {
    throw new MailDeliveryError("RETRYABLE", "SYNTHETIC_TEMP");
  });
  assert.equal(
    (await db.prisma.emailDelivery.findUniqueOrThrow({ where: { id: job.id } }))
      .status,
    "RETRY",
  );
  await db.prisma.emailDelivery.update({
    where: { id: job.id },
    data: { nextAttemptAt: new Date(0) },
  });
  await worker.processDelivery(job.id, async (message) => {
    assert.equal(message.idempotencyKey, job.idempotencyKey);
    assert.equal(message.html, job.htmlBody);
    return { provider: "resend", messageId: "synthetic-retry" };
  });
  assert.equal(
    (await db.prisma.emailDelivery.findUniqueOrThrow({ where: { id: job.id } }))
      .attempts,
    2,
  );
  assert.equal(
    await db.prisma.emailAttempt.count({ where: { deliveryId: job.id } }),
    2,
  );
});
test("ambiguous transport failure is not automatically resent", async () => {
  await service.createNotice(admin, notice, "unknown_12345");
  const job = await db.prisma.emailDelivery.findFirstOrThrow();
  let sent = 0;
  await worker.processDelivery(job.id, async () => {
    sent++;
    throw new MailDeliveryError("UNKNOWN", "SMTP_UNCONFIRMED");
  });
  await worker.processDelivery(job.id, async () => {
    sent++;
    return { provider: "smtp", messageId: "never" };
  });
  assert.equal(sent, 1);
  assert.equal(
    (await db.prisma.emailDelivery.findUniqueOrThrow({ where: { id: job.id } }))
      .status,
    "UNKNOWN",
  );
});
test("expired in-flight SMTP lease is marked ambiguous without sending twice", async () => {
  await service.createNotice(admin, notice, "smtp_crash_123");
  const job = await db.prisma.emailDelivery.findFirstOrThrow();
  await db.prisma.emailDelivery.update({
    where: { id: job.id },
    data: {
      status: "PROCESSING",
      attempts: 1,
      provider: "smtp",
      lastErrorCode: "SENDING",
      leaseUntil: new Date(0),
      firstAttemptAt: new Date(),
    },
  });
  await worker.processDelivery(job.id, async () => {
    throw new Error("must not send");
  });
  assert.equal(
    (await db.prisma.emailDelivery.findUniqueOrThrow({ where: { id: job.id } }))
      .status,
    "UNKNOWN",
  );
});
test("recipient deactivation cancels an unsent delivery", async () => {
  await service.createNotice(admin, notice, "inactive_12345");
  const job = await db.prisma.emailDelivery.findFirstOrThrow({
    where: { recipientId: "test-guardian" },
  });
  await db.prisma.user.update({
    where: { id: "test-guardian" },
    data: { isActive: false },
  });
  await worker.processDelivery(job.id, async () => {
    throw new Error("must not send");
  });
  assert.equal(
    (await db.prisma.emailDelivery.findUniqueOrThrow({ where: { id: job.id } }))
      .status,
    "CANCELLED",
  );
});

test("v0.19 inserts during rollout retain publication time without retroactive email", async () => {
  const created = await db.prisma.announcement.create({
    data: {
      authorId: admin.id,
      audience: "ALL",
      title: "Inserção v0.19 durante rollout",
      body: "Conteúdo histórico.",
    },
  });
  const stored = await db.prisma.announcement.findUniqueOrThrow({
    where: { id: created.id },
  });
  assert.equal(stored.status, "PUBLISHED");
  assert.ok(stored.publishedAt);
  assert.equal(stored.publishedAt.getTime(), stored.createdAt.getTime());
  assert.equal(await db.prisma.emailDelivery.count(), 0);
  await assert.rejects(
    () =>
      service.updateNotice(admin, created.id, {
        ...notice,
        intent: "DRAFT",
        version: stored.version,
      }),
    (e) => e instanceof Error && e.message.includes("destinatários"),
  );
});
