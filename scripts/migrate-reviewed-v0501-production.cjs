// Controlled v0.50.1 production migration. Refuses any unexpected migration set.
const { spawnSync } = require('node:child_process');
const { readdirSync, readFileSync } = require('node:fs');
const { createHash } = require('node:crypto');
const { Client } = require('pg');

const migration = '20261114153000_v0501_evaluation_club_backfill';
const previous = '20261105090000_v051_visual_training_plans';

async function main() {
  const mode = process.env.SRA_MIGRATION_MODE || 'diagnose';
  if (!['diagnose', 'verify', 'apply'].includes(mode)) throw new Error('Invalid migration mode; use diagnose, verify or apply');
  if (process.env.SRA_MIGRATION_CONFIRMATION !== 'APPLY_V0501_PRODUCTION') {
    throw new Error('Explicit v0.50.1 production confirmation missing');
  }
  const url = process.env.DATABASE_URL || '';
  if (!url) throw new Error('Production DATABASE_URL is missing');
  const db = new Client({ connectionString: url, connectionTimeoutMillis: 15000 });
  await db.connect();
  try {
    const ledger = (await db.query('SELECT migration_name, finished_at, rolled_back_at FROM "_prisma_migrations"')).rows;
    const unfinished = ledger.filter(x => !x.finished_at && !x.rolled_back_at).map(x => x.migration_name).sort();
    const applied = new Set(ledger.filter(x => x.finished_at && !x.rolled_back_at).map(x => x.migration_name));
    const pending = readdirSync('prisma/migrations', { withFileTypes: true })
      .filter(x => x.isDirectory() && !applied.has(x.name)).map(x => x.name).sort();
    // Emit migration names and state only; never emit connection details or row contents.
    console.log(JSON.stringify({
      baselineDiagnostics: {
        previousMigration: { name: previous, applied: applied.has(previous) },
        targetMigration: { name: migration, applied: applied.has(migration) },
        unfinishedMigrations: unfinished,
        pendingMigrations: pending
      }
    }, null, 2));
    if (mode === 'diagnose') {
      console.log('DIAGNOSTIC-ONLY mode: no migration was applied.');
      return;
    }
    if (mode === 'verify') {
      if (unfinished.length > 0) throw new Error('Unfinished migrations exist: ' + unfinished.join(', '));
      if (!applied.has(previous) || !applied.has(migration)) throw new Error('Required v0.50.1 migrations are not both applied');
      if (pending.length > 0) throw new Error('Unexpected pending migrations: ' + pending.join(', '));
      const checks = (await db.query(`
        SELECT
          count(*)::int AS total_evaluations,
          count(*) FILTER (WHERE e."clubId" IS NOT NULL)::int AS assigned_evaluations,
          count(*) FILTER (
            WHERE e."clubId" IS NOT NULL AND
              (a."clubId" IS NULL OR e."clubId" <> a."clubId")
          )::int AS invalid_athlete_tenant_links,
          count(*) FILTER (
            WHERE e."clubId" IS NOT NULL AND e."teamId" IS NOT NULL
              AND (t."id" IS NULL OR t."clubId" <> e."clubId")
          )::int AS invalid_team_tenant_links,
          count(*) FILTER (
            WHERE e."clubId" IS NULL AND a."clubId" IS NOT NULL
              AND (e."teamId" IS NULL OR (t."id" IS NOT NULL AND t."clubId" = a."clubId"))
          )::int AS eligible_but_unassigned
        FROM "Evaluation" e
        LEFT JOIN "Athlete" a ON a."id" = e."athleteId"
        LEFT JOIN "Team" t ON t."id" = e."teamId"
      `)).rows[0];
      console.log(JSON.stringify({ readOnlyDataIntegrity: checks }, null, 2));
      const failures = ['invalid_athlete_tenant_links','invalid_team_tenant_links','eligible_but_unassigned'];
      for (const key of failures) if (Number(checks[key]) !== 0) throw new Error('Data integrity check failed: ' + key + '=' + checks[key]);
      console.log('READ-ONLY VERIFICATION PASS: no writes or migrations were executed.');
      return;
    }
    console.log('APPLY mode explicitly selected; continuing with guarded migration checks.');
    if (unfinished.length > 0) throw new Error('Unfinished migrations exist: ' + unfinished.join(', '));
    if (!applied.has(previous)) throw new Error('Required baseline migration is not applied: ' + previous);
    if (applied.has(migration)) throw new Error('Target migration is already applied: ' + migration);
    if (JSON.stringify(pending) !== JSON.stringify([migration])) {
      throw new Error('Unexpected pending production migration set: ' + pending.join(', '));
    }

    const tables = (await db.query("SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename <> '_prisma_migrations' ORDER BY tablename")).rows.map(x => x.tablename);
    if (!tables.includes('Evaluation') || !tables.includes('Athlete') || !tables.includes('Team')) throw new Error('Required v0.50.1 tables missing');
    const quote = x => '"' + x.replaceAll('"', '""') + '"';
    async function hashTable(table, evaluation = false) {
      const expr = evaluation ? "to_jsonb(t) - 'clubId'" : 'to_jsonb(t)';
      const q = "SELECT count(*)::text n, md5(coalesce(string_agg(row_json, chr(10) ORDER BY row_json),'')) h FROM (SELECT (" + expr + ")::text row_json FROM public." + quote(table) + " t) s";
      return (await db.query(q)).rows[0];
    }
    const before = {};
    for (const table of tables) before[table] = await hashTable(table, table === 'Evaluation');
    const eligibleTeam = Number((await db.query(`
      SELECT count(*)::int n FROM "Evaluation" e
      JOIN "Athlete" a ON a."id"=e."athleteId"
      JOIN "Team" t ON t."id"=e."teamId"
      WHERE e."clubId" IS NULL AND a."clubId" IS NOT NULL AND t."clubId"=a."clubId"
    `)).rows[0].n);
    const eligibleNoTeam = Number((await db.query(`
      SELECT count(*)::int n FROM "Evaluation" e
      JOIN "Athlete" a ON a."id"=e."athleteId"
      WHERE e."teamId" IS NULL AND e."clubId" IS NULL AND a."clubId" IS NOT NULL
    `)).rows[0].n);
    const alreadyAssigned = Number((await db.query('SELECT count(*)::int n FROM "Evaluation" WHERE "clubId" IS NOT NULL')).rows[0].n);
    const sqlHash = createHash('sha256').update(readFileSync('prisma/migrations/' + migration + '/migration.sql')).digest('hex');
    console.log('v0.50.1 migration SQL SHA256: ' + sqlHash);
    console.log('Eligible rows before migration: ' + (eligibleTeam + eligibleNoTeam) + '; already assigned: ' + alreadyAssigned);

    const result = spawnSync(process.execPath, ['node_modules/prisma/build/index.js', 'migrate', 'deploy'], { env: process.env, encoding: 'utf8' });
    if (result.status !== 0) throw new Error('Prisma migrate deploy failed; inspect protected job logs');
    const appliedRow = await db.query('SELECT count(*)::int n FROM "_prisma_migrations" WHERE migration_name=$1 AND finished_at IS NOT NULL AND rolled_back_at IS NULL', [migration]);
    if (appliedRow.rows[0].n !== 1) throw new Error('v0.50.1 migration ledger verification failed');
    const remaining = Number((await db.query(`
      SELECT count(*)::int n FROM "Evaluation" e JOIN "Athlete" a ON a."id"=e."athleteId"
      WHERE e."clubId" IS NULL AND a."clubId" IS NOT NULL
        AND (e."teamId" IS NULL OR EXISTS (SELECT 1 FROM "Team" t WHERE t."id"=e."teamId" AND t."clubId"=a."clubId"))
    `)).rows[0].n);
    const afterAssigned = Number((await db.query('SELECT count(*)::int n FROM "Evaluation" WHERE "clubId" IS NOT NULL')).rows[0].n);
    if (remaining !== 0 || afterAssigned !== alreadyAssigned + eligibleTeam + eligibleNoTeam) throw new Error('Evaluation tenant backfill count mismatch');
    const invalid = Number((await db.query(`
      SELECT count(*)::int n FROM "Evaluation" e JOIN "Athlete" a ON a."id"=e."athleteId"
      WHERE e."clubId" IS NOT NULL AND (a."clubId" IS NULL OR e."clubId" <> a."clubId")
    `)).rows[0].n);
    if (invalid !== 0) throw new Error('Evaluation club differs from athlete club');
    for (const table of tables) {
      const after = await hashTable(table, table === 'Evaluation');
      if (after.n !== before[table].n || after.h !== before[table].h) throw new Error('Unexpected data mutation outside Evaluation.clubId: ' + table);
    }
    console.log(JSON.stringify({ migration, eligibleTeamRows: eligibleTeam, eligibleNoTeamRows: eligibleNoTeam, alreadyAssigned, afterAssigned, invalidTenantLinks: invalid, allOtherColumnsAndTablesPreserved: true, migrationLedgerVerified: true }, null, 2));
  } finally {
    await db.end();
  }
}
main().catch(err => { console.error('v0.50.1 production migration stopped:', err.message); process.exitCode = 1; });
