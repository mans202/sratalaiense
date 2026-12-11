import { readFile } from "node:fs/promises";
import pg from "pg";
import { startLocalPostgres } from "./local-postgres.mjs";
export async function createTestDatabase(options: { seedV063History?: boolean; seedLegacyMatchV071?: boolean; seedLegacyAthleteV072?: boolean } = {}) {
  const configured = process.env.SRA_TEST_DATABASE_URL;
  if (configured) {
    const url = new URL(configured);
    if (
      !["localhost", "127.0.0.1"].includes(url.hostname) ||
      !url.pathname.includes("sra_v020_test")
    )
      throw new Error(
        "Integration tests require an isolated loopback test database.",
      );
  }
  const local = configured ? null : await startLocalPostgres();
  const url = configured || local!.url;
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  await client.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public");
  await client.query(await readFile("tests/fixtures/schema-v019.sql", "utf8"));
  await client.query(
    `INSERT INTO "User" (id,email,name,role) VALUES ('test-admin','admin@example.invalid','QA Administração','ADMIN'); INSERT INTO "Announcement" (id,"authorId",audience,title,body,"createdAt") VALUES ('legacy-notice','test-admin','ALL','Aviso anterior','Conteúdo histórico preservado','2026-10-20T12:00:00Z'); INSERT INTO "Notification" (id,"userId","announcementId","readAt") VALUES ('legacy-notification','test-admin','legacy-notice','2026-10-21T12:00:00Z')`,
  );
  await client.query(
    await readFile(
      "prisma/migrations/20261024120000_announcements_email_outbox/migration.sql",
      "utf8",
    ),
  );
  await client.query(await readFile('prisma/migrations/20261024170000_finance_foundation/migration.sql', 'utf8'));
  await client.query(await readFile('prisma/migrations/20261025142000_finance_payment_validation/migration.sql', 'utf8'));
  await client.query(await readFile('prisma/migrations/20261025143000_finance_monthly_recurrence/migration.sql', 'utf8'));
  await client.query(await readFile('prisma/migrations/20261025190000_finance_reconciliation_audit/migration.sql', 'utf8'));
  // Rehearse both v0.32 migrations only in the disposable loopback test schema.
  // Apply before Prisma accesses tenant-aware models to keep generated client and DB aligned.
  await client.query(await readFile('prisma/migrations/20261026230000_multiclub_foundation/migration.sql', 'utf8'));
  await client.query(await readFile('prisma/migrations/20261026231000_multiclub_legacy_backfill/migration.sql', 'utf8'));
  await client.query(await readFile('prisma/migrations/20261026232000_multiclub_integrity/migration.sql', 'utf8'));
  await client.query(await readFile('prisma/migrations/20261026233000_multiclub_membership_update_guard/migration.sql', 'utf8'));
  await client.query(await readFile('prisma/migrations/20261027124500_club_profile/migration.sql', 'utf8'));
  // Keep the disposable integration schema aligned with the v0.34 Prisma client.
  await client.query(await readFile('prisma/migrations/20261027193000_v034_club_roles_branding/migration.sql', 'utf8'));
  // v0.39 expand-only migration must precede any Prisma Team reads or writes.
  await client.query(await readFile('prisma/migrations/20261031130000_v039_sports_seasons_foundation/migration.sql', 'utf8'));
  // v0.40 optional planning relation must exist before generated Prisma reads training sessions.
  await client.query(await readFile('prisma/migrations/20261031210000_v040_sports_planning/migration.sql', 'utf8'));
  // v0.47 permission rules and audit tables must exist in every synthetic tenant test database.
  await client.query(await readFile('prisma/migrations/20261103160000_v047_configurable_permissions/migration.sql', 'utf8'));
  // CoachMonthlyPlan is part of the current Prisma schema and must exist in the shared synthetic fixture.
  await client.query(await readFile('prisma/migrations/20261103210000_v048_coach_monthly_plans/migration.sql', 'utf8'));
  // Keep synthetic migrations in release order so E2E exercises the exact Prisma schema.
  await client.query(await readFile('prisma/migrations/20261103213000_v048_coordination_resources/migration.sql', 'utf8'));
  await client.query(await readFile('prisma/migrations/20261103230000_v049_match_evaluation_periods/migration.sql', 'utf8'));
  await client.query(await readFile('prisma/migrations/20261104110000_v050_staff_payments/migration.sql', 'utf8'));
  await client.query(await readFile('prisma/migrations/20261104213000_v050_documents_registration/migration.sql', 'utf8'));
  await client.query(await readFile('prisma/migrations/20261105090000_v051_visual_training_plans/migration.sql', 'utf8'));
  await client.query(await readFile('prisma/migrations/20261114153000_v0501_evaluation_club_backfill/migration.sql', 'utf8'));
  // v0.52 tactical game model table is required by the API E2E suite.
  await client.query(await readFile('prisma/migrations/20261122120000_v052_tactical_game_models/migration.sql', 'utf8'));
  // v0.53 match strategy JSON must exist before Prisma reads Match in E2E.
  await client.query(await readFile('prisma/migrations/20261123130000_v053_match_strategy/migration.sql', 'utf8'));
  // v0.54 competition and venue relations must exist before Match reads in E2E.
  await client.query(await readFile('prisma/migrations/20261130141000_v054_competitions_venues/migration.sql', 'utf8'));
  // v0.54 match rules add competition format, inherited duration and separate own-goal fields.
  await client.query(await readFile('prisma/migrations/20261201180000_v054_match_rules/migration.sql', 'utf8'));
  // v0.55 audit and call-up origin are applied to this isolated E2E database too.
  await client.query(await readFile('prisma/migrations/20261201190000_v055_sports_audit_callup_origin/migration.sql', 'utf8'));
  // v0.58 opponent venue links are required by competition and match integration tests.
  await client.query(await readFile('prisma/migrations/20261202120000_v058_opponent_venues/migration.sql', 'utf8'));
  // v0.62 activity notifications are additive; retain and verify legacy notice receipts.
  await client.query(await readFile('prisma/migrations/20261203170000_v062_activity_notifications/migration.sql', 'utf8'));
  if (options.seedV063History) {
    // Seed representative pre-v0.63 activity and email history before applying the new additive migration.
    await client.query(`
      INSERT INTO "ActivityNotification" ("id","userId","clubId","eventKey","type","title","body","href","createdAt")
      VALUES ('legacy-activity','test-admin',NULL,'legacy:event','MATCH_CHANGED','Jogo alterado','Conteúdo histórico','/jogos','2026-12-03T10:00:00Z');
      INSERT INTO "EmailDelivery" ("id","announcementId","recipientId","recipientEmail","subject","body","htmlBody","textBody","announcementVersion","idempotencyKey","status","attempts","maxAttempts","provider","providerMessageId","acceptedAt","createdAt","updatedAt")
      VALUES ('legacy-email','legacy-notice','test-admin','admin@example.invalid','Aviso anterior','Histórico','<p>Histórico</p>','Histórico',1,'legacy-email-key','ACCEPTED',1,5,'resend','legacy-provider-id','2026-10-22T10:00:00Z','2026-10-22T09:00:00Z','2026-10-22T10:00:00Z');
      INSERT INTO "EmailAttempt" ("id","deliveryId","number","idempotencyKey","outcome","providerMessageId","startedAt","finishedAt")
      VALUES ('legacy-email-attempt','legacy-email',1,'legacy-email-key','ACCEPTED','legacy-provider-id','2026-10-22T09:00:00Z','2026-10-22T10:00:00Z');
      INSERT INTO "EmailDeliveryEvent" ("id","deliveryId","type","occurredAt","receivedAt")
      VALUES ('legacy-email-event','legacy-email','email.delivered','2026-10-22T10:00:00Z','2026-10-22T10:01:00Z');
    `);
  }
  await client.query(await readFile('prisma/migrations/20261204120000_v063_activity_email_delivery/migration.sql', 'utf8'));
  // v0.20 team game formats and per-team tactical models are additive.
  await client.query(await readFile('prisma/migrations/20261209180000_team_game_formats_and_model_scope/migration.sql', 'utf8'));
  // v0.70 competition rounds and v0.71 match-sheet lifecycle are additive.
  await client.query(await readFile('prisma/migrations/20261205140000_v070_round_scheduled_at/migration.sql', 'utf8'));
  if (options.seedLegacyMatchV071) {
    // Seed a pre-v0.71 legacy postponed match so the additive default is verified
    // against an actual pre-existing row, not only newly created records.
    await client.query(`
      INSERT INTO "Team" ("id","name","season") VALUES ('legacy-team-v071','Equipa histórica v0.71','2026/2027');
      INSERT INTO "Match" ("id","teamId","opponent","kickoff","status","createdAt","updatedAt")
      VALUES ('legacy-match-v071','legacy-team-v071','Adversário histórico','2026-09-01T10:00:00Z','POSTPONED',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP);
    `);
  
  }
  await client.query(await readFile('prisma/migrations/20261205220000_v071_match_sheet_lifecycle/migration.sql', 'utf8'));
  if (options.seedLegacyAthleteV072) {
    // Seed legacy names before v0.72 to prove the backfill preserves the original values.
    await client.query('INSERT INTO "Athlete" ("id","name") VALUES ($1,$2),($3,$4),($5,$6)', [
      'legacy-athlete-v072','João da Silva',
      'legacy-athlete-v072-short','A',
      'legacy-athlete-v072-long','x'.repeat(121),
    ]);
  }
  await client.query(await readFile('prisma/migrations/20261206110000_v072_athlete_names/migration.sql', 'utf8'));
  // v1.0.1 goalkeeper statistics add an optional-by-use, zero-default per-player field.
  await client.query(await readFile('prisma/migrations/20261211172000_match_player_goals_conceded/migration.sql', 'utf8'));
  if (options.seedLegacyAthleteV072) {
    const legacyAthleteName = await client.query('SELECT "name","fullName","displayName" FROM "Athlete" WHERE "id"=$1', ['legacy-athlete-v072']);
    if (legacyAthleteName.rows[0]?.fullName !== 'João da Silva' || legacyAthleteName.rows[0]?.name !== 'João da Silva' || legacyAthleteName.rows[0]?.displayName !== null) {
      throw new Error('v0.72 failed to preserve and backfill the legacy athlete name.');
    }
  }
  if (options.seedV063History) {
    const preservedEmail = await client.query(`
      SELECT d.id,d."announcementId",d."recipientId",d."recipientEmail",d."idempotencyKey",d.status,d."providerMessageId",a."providerMessageId" AS attempt_provider,e.type
      FROM "EmailDelivery" d
      JOIN "EmailAttempt" a ON a."deliveryId"=d.id
      JOIN "EmailDeliveryEvent" e ON e."deliveryId"=d.id
      WHERE d.id='legacy-email'
    `);
    if (preservedEmail.rows.length !== 1 || preservedEmail.rows[0].status !== 'ACCEPTED' || preservedEmail.rows[0].attempt_provider !== 'legacy-provider-id' || preservedEmail.rows[0].type !== 'email.delivered') {
      throw new Error("v0.63 migration did not preserve legacy email delivery history");
    }
    const oldActivity = await client.query('SELECT id,"recipientContextVersion","sourceType" FROM "ActivityNotification" WHERE id=\'legacy-activity\'');
    if (oldActivity.rows.length !== 1 || oldActivity.rows[0].recipientContextVersion !== 0 || oldActivity.rows[0].sourceType !== null) {
      throw new Error("v0.63 migration must not backfill old activity context or queue retroactive email");
    }
  
  }
  const preservedNotice = await client.query(
    'SELECT count(*)::int AS count FROM "Notification" WHERE id=\'legacy-notification\' AND "announcementId"=\'legacy-notice\' AND "readAt"=\'2026-10-21T12:00:00Z\'::timestamptz',
  );
  if (preservedNotice.rows[0]?.count !== 1) throw new Error("v0.62 migration did not preserve legacy notification receipts");
  const migrationSnapshot = await client.query(
    `SELECT a.title,a.body,a.status,a."publishedAt",n."readAt",to_char(a."publishedAt",'YYYY-MM-DD HH24:MI') AS published_civil,to_char(n."readAt",'YYYY-MM-DD HH24:MI') AS read_civil,(SELECT count(*) FROM "EmailDelivery") AS emails FROM "Announcement" a JOIN "Notification" n ON n."announcementId"=a.id WHERE a.id='legacy-notice'`,
  );
  process.env.DATABASE_URL = url;
  const { prisma } = await import("../../lib/db");
  await prisma.user.createMany({
    data: [
      {
        id: "test-coordinator",
        email: "coord@example.invalid",
        name: "QA Coordenação",
        role: "COORDINATOR",
      },
      {
        id: "test-coach",
        email: "coach@example.invalid",
        name: "QA Treinador",
        role: "COACH",
      },
      {
        id: "test-guardian",
        email: "guardian@example.invalid",
        name: "QA Encarregado A",
        role: "GUARDIAN",
      },
      {
        id: "test-other-guardian",
        email: "other@example.invalid",
        name: "QA Encarregado B",
        role: "GUARDIAN",
      },
      {
        id: "test-inactive",
        email: "inactive@example.invalid",
        name: "QA Inativo",
        role: "GUARDIAN",
        isActive: false,
      },
    ],
  });
  await prisma.team.createMany({
    data: [
      { id: "team-a", name: "Equipa A — Teste", season: "2026/2027" },
      { id: "team-b", name: "Equipa B — Teste", season: "2026/2027" },
    ],
  });
  await prisma.athlete.createMany({
    data: [
      { id: "athlete-a", name: "Atleta Sintético A" },
      { id: "athlete-b", name: "Atleta Sintético B" },
    ],
  });
  await prisma.teamMembership.createMany({
    data: [
      { teamId: "team-a", athleteId: "athlete-a" },
      { teamId: "team-b", athleteId: "athlete-b" },
    ],
  });
  await prisma.guardianLink.createMany({
    data: [
      { userId: "test-guardian", athleteId: "athlete-a" },
      { userId: "test-other-guardian", athleteId: "athlete-b" },
    ],
  });
  await prisma.coachAssignment.create({
    data: { userId: "test-coach", teamId: "team-a" },
  });
  async function resetNotices() {
    await client.query(
      'TRUNCATE "ActivityNotification","EmailDeliveryEvent","EmailAttempt","EmailDelivery","Notification","AnnouncementRevision","Announcement" CASCADE',
    );
    await prisma.user.updateMany({ data: { isActive: true } });
    await prisma.user.update({
      where: { id: "test-inactive" },
      data: { isActive: false },
    });
  }
  return {
    url,
    prisma,
    client,
    migrationSnapshot: migrationSnapshot.rows[0],
    resetNotices,
    async close() {
      await prisma.$disconnect();
      await client.end();
      if (local) await local.stop();
    },
  };
}
