// Controlled v0.47 migration: require the v0.40 baseline and preserve existing rows.
const { spawnSync } = require('node:child_process');
const { readFileSync, readdirSync } = require('node:fs');
const { createHash } = require('node:crypto');
const { Client } = require('pg');

const migration = '20261103160000_v047_configurable_permissions';
const previousMigration = '20261031210000_v040_sports_planning';

async function main() {
  if (!process.env.DATABASE_URL) throw new Error('Database target missing');
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  try {
    const ledger = (await db.query('SELECT migration_name, finished_at, rolled_back_at FROM "_prisma_migrations"')).rows;
    if (ledger.some(row => !row.finished_at && !row.rolled_back_at)) throw new Error('Unfinished migration');
    const applied = new Set(ledger.filter(row => row.finished_at && !row.rolled_back_at).map(row => row.migration_name));
    if (!applied.has(previousMigration) || applied.has(migration)) throw new Error('Unexpected migration baseline');
    const pending = readdirSync('prisma/migrations', { withFileTypes: true })
      .filter(entry => entry.isDirectory() && !applied.has(entry.name)).map(entry => entry.name);
    if (pending.length !== 1 || pending[0] !== migration) throw new Error('Unexpected pending migrations');

    const tables = (await db.query("SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename <> '_prisma_migrations' ORDER BY tablename")).rows;
    async function snapshot() {
      const out = [];
      for (const { tablename } of tables) {
        const quoted = '"' + tablename.replaceAll('"', '""') + '"';
        const row = (await db.query(
          "SELECT count(*)::text AS n, md5(coalesce(string_agg(to_jsonb(t)::text, chr(10) ORDER BY to_jsonb(t)::text),'')) AS hash FROM public." + quoted + " t",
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
    const sqlHash = createHash('sha256').update(readFileSync('prisma/migrations/' + migration + '/migration.sql')).digest('hex');
    console.log('Only reviewed v0.47 migration pending; SQL SHA256: ' + sqlHash);

    for (const args of [['validate'], ['migrate', 'deploy'], ['migrate', 'status']]) {
      const result = spawnSync(process.execPath, ['node_modules/prisma/build/index.js', ...args], { env: process.env, encoding: 'utf8' });
      if (result.status !== 0) throw new Error('Prisma migration operation failed');
      console.log('Prisma ' + args.join(' ') + ': successful');
    }

    if (await snapshot() !== before || await finance() !== beforeFinance) throw new Error('Historical data preservation mismatch');
    const relations = (await db.query(
      "SELECT count(*)::int AS n FROM pg_class WHERE relkind='r' AND relnamespace='public'::regnamespace AND relname IN ('ClubPermission','ClubPermissionAudit')",
    )).rows[0].n;
    if (relations !== 2) throw new Error('Permission tables missing');
    const constraints = (await db.query(
      "SELECT count(*)::int AS n FROM pg_constraint WHERE conname IN ('ClubPermission_clubId_fkey','ClubPermissionAudit_clubId_fkey','ClubPermissionAudit_actorId_fkey') AND convalidated",
    )).rows[0].n;
    if (constraints !== 3) throw new Error('Missing validated permission tenant constraints');
    const areas = (await db.query("SELECT count(*)::int AS n FROM pg_enum e JOIN pg_type t ON e.enumtypid=t.oid WHERE t.typname='ClubPermissionArea'")).rows[0].n;
    const actions = (await db.query("SELECT count(*)::int AS n FROM pg_enum e JOIN pg_type t ON e.enumtypid=t.oid WHERE t.typname='ClubPermissionAction'")).rows[0].n;
    if (areas !== 12 || actions !== 7) throw new Error('Permission enum contract mismatch');
    const permissions = (await db.query('SELECT count(*)::int AS n FROM "ClubPermission"')).rows[0].n;
    const audit = (await db.query('SELECT count(*)::int AS n FROM "ClubPermissionAudit"')).rows[0].n;
    if (permissions !== 0 || audit !== 0) throw new Error('Unexpected pre-existing permission records');
    console.log('v0.47 migration: historical rows, finance totals, permission tables, enums, empty new tables, and tenant constraints: PASS');
  } finally {
    await db.end();
  }
}
main().catch(() => {
  console.error('v0.47 migration stopped; protected diagnostic suppressed. Check migration status before any retry.');
  process.exitCode = 1;
});
