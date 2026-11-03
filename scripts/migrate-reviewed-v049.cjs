// Controlled v0.49 migration: require v0.47 and preserve all existing rows.
const { spawnSync } = require('node:child_process');
const { readFileSync, readdirSync } = require('node:fs');
const { createHash } = require('node:crypto');
const { Client } = require('pg');

const migrations = ['20261103230000_v049_match_evaluation_periods'];
const previousMigration = '20261103213000_v048_coordination_resources';

async function main() {
  if (!process.env.DATABASE_URL) throw new Error('Database target missing');
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  try {
    const ledger = (await db.query('SELECT migration_name, finished_at, rolled_back_at FROM "_prisma_migrations"')).rows;
    if (ledger.some(row => !row.finished_at && !row.rolled_back_at)) throw new Error('Unfinished migration');
    const applied = new Set(ledger.filter(row => row.finished_at && !row.rolled_back_at).map(row => row.migration_name));
    if (!applied.has(previousMigration) || migrations.some(name => applied.has(name))) throw new Error('Unexpected migration baseline');
    const pending = readdirSync('prisma/migrations', { withFileTypes: true })
      .filter(entry => entry.isDirectory() && !applied.has(entry.name)).map(entry => entry.name).sort();
    if (JSON.stringify(pending) !== JSON.stringify([...migrations].sort())) throw new Error('Unexpected pending migrations');

    const tables = (await db.query("SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename <> '_prisma_migrations' ORDER BY tablename")).rows;
    async function snapshot() {
      const out = [];
      for (const { tablename } of tables) {
        const quoted = '"' + tablename.replaceAll('"', '""') + '"';
        const row = (await db.query(
          "SELECT count(*)::text AS n, md5(coalesce(string_agg((to_jsonb(t) - 'materialChecklist' - 'collectiveReport' - 'periodYear' - 'periodQuarter')::text, chr(10) ORDER BY (to_jsonb(t) - 'materialChecklist' - 'collectiveReport' - 'periodYear' - 'periodQuarter')::text),'')) AS hash FROM public." + quoted + " t",
        )).rows[0];
        out.push([tablename, row.n, row.hash]);
      }
      return JSON.stringify(out);
    }
    async function finance() {
      const out = [];
      for (const table of ['FinanceCharge', 'FinancePayment']) {
        out.push((await db.query('SELECT "clubId",count(*)::text AS n,coalesce(sum("amountCents"),0)::text AS amount FROM "' + table + '" GROUP BY "clubId" ORDER BY "clubId"')).rows);
      }
      return JSON.stringify(out);
    }
    const before = await snapshot();
    const beforeFinance = await finance();
    const digests = migrations.map(name => name + ':' + createHash('sha256').update(readFileSync('prisma/migrations/' + name + '/migration.sql')).digest('hex'));
    console.log('Only reviewed v0.49 migrations pending; SQL SHA256: ' + digests.join(', '));

    for (const args of [['validate'], ['migrate', 'deploy'], ['migrate', 'status']]) {
      const result = spawnSync(process.execPath, ['node_modules/prisma/build/index.js', ...args], { env: process.env, encoding: 'utf8' });
      if (result.status !== 0) throw new Error('Prisma migration operation failed');
      console.log('Prisma ' + args.join(' ') + ': successful');
    }

    if (await snapshot() !== before || await finance() !== beforeFinance) throw new Error('Historical data preservation mismatch');
    const expectedTables = ['CoachMonthlyPlan','Exercise','ClubTrainingMethodology','TechnicalCalendarEvent'];
    const created = (await db.query(
      "SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename = ANY($1::text[]) ORDER BY tablename",
      [expectedTables],
    )).rows.map(row => row.tablename);
    if (JSON.stringify(created) !== JSON.stringify([...expectedTables].sort())) throw new Error('v0.49 tables missing');
    for (const table of expectedTables) {
      const count = (await db.query('SELECT count(*)::int AS n FROM "' + table + '"')).rows[0].n;
      if (count !== 0) throw new Error('Unexpected rows in new v0.49 table');
    }
    const constraints = (await db.query(
      "SELECT count(*)::int AS n FROM pg_constraint WHERE conname = ANY($1::text[]) AND convalidated",
      [['CoachMonthlyPlan_clubId_fkey','CoachMonthlyPlan_teamId_clubId_fkey','CoachMonthlyPlan_coachId_fkey','Exercise_clubId_fkey','ClubTrainingMethodology_clubId_fkey','TechnicalCalendarEvent_clubId_fkey']],
    )).rows[0].n;
    if (constraints !== 6) throw new Error('Missing validated v0.49 tenant constraints');
    const columns = await db.query("SELECT table_name,column_name FROM information_schema.columns WHERE table_schema='public' AND (table_name,column_name) IN (('Match','materialChecklist'),('Match','collectiveReport'),('Evaluation','periodYear'),('Evaluation','periodQuarter'))");
    if (columns.rows.length !== 4) throw new Error('Missing v0.49 report and evaluation period columns');
    const nonNullNewValues = await db.query('SELECT (SELECT count(*) FROM "Match" WHERE "materialChecklist" IS NOT NULL OR "collectiveReport" IS NOT NULL) + (SELECT count(*) FROM "Evaluation" WHERE "periodYear" IS NOT NULL OR "periodQuarter" IS NOT NULL) AS n');
    if (Number(nonNullNewValues.rows[0].n) !== 0) throw new Error('Unexpected values in newly added v0.49 columns');
    const periodChecks = await db.query("SELECT count(*)::int AS n FROM pg_constraint WHERE conname = ANY($1::text[]) AND convalidated", [['Evaluation_period_year_range','Evaluation_period_quarter_range','Evaluation_period_pair']]);
    if (periodChecks.rows[0].n !== 3) throw new Error('Missing validated v0.49 evaluation period constraints');
    console.log('v0.49 migration: historical row hashes and finance totals, null new fields, and validated quarter constraints: PASS');
  } finally {
    await db.end();
  }
}
main().catch(() => {
  console.error('v0.49 migration stopped; protected diagnostic suppressed. Check migration status before any retry.');
  process.exitCode = 1;
});
