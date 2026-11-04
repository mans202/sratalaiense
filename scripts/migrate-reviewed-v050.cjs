// Controlled v0.50 migration: require v0.49 and preserve existing rows and finance totals.
const { spawnSync } = require('node:child_process');
const { readFileSync, readdirSync } = require('node:fs');
const { createHash } = require('node:crypto');
const { Client } = require('pg');

const migrations = ['20261104110000_v050_staff_payments'];
const previousMigration = '20261103230000_v049_match_evaluation_periods';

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
    const digests = migrations.map(name => name + ':' + createHash('sha256').update(readFileSync('prisma/migrations/' + name + '/migration.sql')).digest('hex'));
    console.log('Only reviewed v0.50 migration pending; SQL SHA256: ' + digests.join(', '));

    for (const args of [['validate'], ['migrate', 'deploy'], ['migrate', 'status']]) {
      const result = spawnSync(process.execPath, ['node_modules/prisma/build/index.js', ...args], { env: process.env, encoding: 'utf8' });
      if (result.status !== 0) throw new Error('Prisma migration operation failed');
      console.log('Prisma ' + args.join(' ') + ': successful');
    }

    if (await snapshot() !== before || await finance() !== beforeFinance) throw new Error('Historical data preservation mismatch');
    const expectedTables = ['EquipmentDelivery', 'StaffPayment'];
    const created = (await db.query(
      "SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename = ANY($1::text[]) ORDER BY tablename",
      [expectedTables],
    )).rows.map(row => row.tablename);
    if (JSON.stringify(created) !== JSON.stringify(expectedTables)) throw new Error('v0.50 tables missing');

    const expectedColumns = { StaffPayment: 12, EquipmentDelivery: 11 };
    for (const [table, expected] of Object.entries(expectedColumns)) {
      const columns = await db.query(
        'SELECT column_name FROM information_schema.columns WHERE table_schema=\'public\' AND table_name=$1',
        [table],
      );
      if (columns.rows.length !== expected) throw new Error(table + ' columns missing');
      const count = (await db.query('SELECT count(*)::int AS n FROM "' + table + '"')).rows[0].n;
      if (count !== 0) throw new Error('Unexpected rows in new ' + table + ' table');
    }

    const requiredConstraints = [
      'StaffPayment_clubId_fkey','StaffPayment_recipientId_fkey','StaffPayment_recordedById_fkey',
      'StaffPayment_amount_positive','StaffPayment_period_format',
      'EquipmentDelivery_clubId_fkey','EquipmentDelivery_athleteId_fkey','EquipmentDelivery_recordedById_fkey',
      'EquipmentDelivery_quantity_positive','EquipmentDelivery_return_date',
    ];
    const constraints = (await db.query(
      "SELECT count(*)::int AS n FROM pg_constraint WHERE conname = ANY($1::text[]) AND convalidated",
      [requiredConstraints],
    )).rows[0].n;
    if (constraints !== requiredConstraints.length) throw new Error('Missing validated v0.50 tenant or data constraints');
    console.log('v0.50 administration records: historical row hashes and finance totals preserved; new tables empty; tenant FKs and validation constraints PASS');
  } finally {
    await db.end();
  }
}
main().catch(() => {
  console.error('v0.50 migration stopped; protected diagnostic suppressed. Check migration status before any retry.');
  process.exitCode = 1;
});
