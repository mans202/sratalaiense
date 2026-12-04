import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { createTestDatabase } from "../helpers/test-database";

let db: Awaited<ReturnType<typeof createTestDatabase>>;
before(async () => { db = await createTestDatabase({ seedV063History: true }); });
after(async () => { await db?.close(); });

test("v0.63 migration preserves Announcement email delivery, attempts and webhook history", async () => {
  const result = await db.client.query(`
    SELECT d.id,d."announcementId",d."recipientId",d."recipientEmail",d."idempotencyKey",d.status,
      d."providerMessageId",a."providerMessageId" AS attempt_provider,e.type
    FROM "EmailDelivery" d
    JOIN "EmailAttempt" a ON a."deliveryId"=d.id
    JOIN "EmailDeliveryEvent" e ON e."deliveryId"=d.id
    WHERE d.id='legacy-email'
  `);
  assert.equal(result.rows.length, 1);
  assert.equal(result.rows[0].announcementId, "legacy-notice");
  assert.equal(result.rows[0].status, "ACCEPTED");
  assert.equal(result.rows[0].providerMessageId, "legacy-provider-id");
  assert.equal(result.rows[0].attempt_provider, "legacy-provider-id");
  assert.equal(result.rows[0].type, "email.delivered");
});

test("v0.63 defaults every existing user to email opt-out and does not backfill old activity deliveries", async () => {
  const users = await db.client.query('SELECT "activityEmailEnabled" FROM "User"');
  assert.ok(users.rows.length > 0);
  assert.ok(users.rows.every((row) => row.activityEmailEnabled === false));
  const oldActivity = await db.client.query('SELECT "recipientContextVersion","sourceType","sourceId","teamId" FROM "ActivityNotification" WHERE id=$1', ["legacy-activity"]);
  assert.equal(oldActivity.rows.length, 1);
  assert.equal(oldActivity.rows[0].recipientContextVersion, 0);
  assert.equal(oldActivity.rows[0].sourceType, null);
  assert.equal(oldActivity.rows[0].sourceId, null);
  assert.equal(oldActivity.rows[0].teamId, null);
  const retroactive = await db.client.query('SELECT count(*)::int AS count FROM "EmailDelivery" WHERE "activityNotificationId" IS NOT NULL');
  assert.equal(retroactive.rows[0].count, 0);
});

test("v0.63 source and recipient-context constraints reject ambiguous outbox rows", async () => {
  await db.client.query(`
    INSERT INTO "ActivityNotification"
      ("id","userId","eventKey","type","title","body","href","sourceType","sourceId","teamId","guardianAthleteIds","recipientContextVersion")
    VALUES ('activity-for-context-test','test-guardian','v063:test','MATCH_CHANGED','Jogo alterado','Consulta a plataforma.','/jogos','MATCH','match-test','team-a',ARRAY['athlete-a']::TEXT[],1)
  `);
  await db.client.query(`
    INSERT INTO "EmailDelivery"
      ("id","activityNotificationId","recipientId","recipientEmail","subject","body","htmlBody","textBody","idempotencyKey","createdAt","updatedAt")
    VALUES ('activity-email-test','activity-for-context-test','test-guardian','guardian@example.invalid','Jogo alterado','Conteúdo','<p>Conteúdo</p>','Conteúdo','activity-email-key',NOW(),NOW())
  `);
  const count = await db.client.query('SELECT count(*)::int AS count FROM "EmailDelivery" WHERE "activityNotificationId"=$1', ["activity-for-context-test"]);
  assert.equal(count.rows[0].count, 1);

  // The original Announcement uniqueness remains, and ActivityNotification has its own key.
  await assert.rejects(
    db.client.query(`
      INSERT INTO "EmailDelivery"
        ("id","announcementId","recipientId","recipientEmail","subject","body","htmlBody","textBody","idempotencyKey","createdAt","updatedAt")
      VALUES ('duplicate-announcement-email','legacy-notice','test-admin','admin@example.invalid','Duplicado','x','<p>x</p>','x','duplicate-announcement-key',NOW(),NOW())
    `),
    (error: unknown) => !!error && typeof error === "object" && "code" in error && String(error.code) === "23505",
  );
  await assert.rejects(
    db.client.query(`
      INSERT INTO "EmailDelivery"
        ("id","activityNotificationId","recipientId","recipientEmail","subject","body","htmlBody","textBody","idempotencyKey","createdAt","updatedAt")
      VALUES ('duplicate-activity-email','activity-for-context-test','test-guardian','guardian@example.invalid','Duplicado','x','<p>x</p>','x','duplicate-activity-key',NOW(),NOW())
    `),
    (error: unknown) => !!error && typeof error === "object" && "code" in error && String(error.code) === "23505",
  );

  await assert.rejects(
    db.client.query(`
      INSERT INTO "EmailDelivery"
        ("id","announcementId","activityNotificationId","recipientId","recipientEmail","subject","body","htmlBody","textBody","idempotencyKey","createdAt","updatedAt")
      VALUES ('ambiguous-email-test','legacy-notice','activity-for-context-test','test-guardian','guardian@example.invalid','Ambíguo','x','<p>x</p>','x','ambiguous-email-key',NOW(),NOW())
    `),
    (error: unknown) => !!error && typeof error === "object" && "code" in error && String(error.code) === "23514",
  );
  await assert.rejects(
    db.client.query(`
      INSERT INTO "EmailDelivery"
        ("id","recipientId","recipientEmail","subject","body","htmlBody","textBody","idempotencyKey","createdAt","updatedAt")
      VALUES ('source-less-email-test','test-guardian','guardian@example.invalid','Sem origem','x','<p>x</p>','x','source-less-email-key',NOW(),NOW())
    `),
    (error: unknown) => !!error && typeof error === "object" && "code" in error && String(error.code) === "23514",
  );
  await assert.rejects(
    db.client.query(`
      INSERT INTO "ActivityNotification"
        ("id","userId","eventKey","type","title","body","href","sourceType","sourceId","teamId","recipientContextVersion")
      VALUES ('invalid-context-test','test-guardian','v063:invalid','MATCH_CHANGED','Inválido','x','/jogos','MATCH','match-test','team-a',1)
    `),
    (error: unknown) => !!error && typeof error === "object" && "code" in error && String(error.code) === "23514",
  );
});
