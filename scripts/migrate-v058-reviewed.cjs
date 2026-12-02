// Reviewed v0.58 additive migration: shared by isolated rehearsal and protected production workflow.
const fs = require('node:fs');
const { spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const { Client } = require('pg');

const migration = '20261202120000_v058_opponent_venues';
const expectedIndexes = [
  'Venue_clubId_opponentClubId_isDefault_idx',
  'Venue_one_default_per_opponent_idx'
];
const expectedConstraints = [
  'Venue_opponentClubId_fkey',
  'Venue_default_requires_opponent_check'
];

function runPrisma(args) {
  const result = spawnSync(process.execPath, ['node_modules/prisma/build/index.js', ...args], {
    env: process.env, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024
  });
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.status !== 0) {
    if (result.stderr) process.stderr.write(result.stderr);
    throw new Error('Prisma ' + args.join(' ') + ' failed');
  }
}
async function tableCounts(db, names) {
  const result = [];
  for (const name of names) {
    const identifier = '"' + name.replaceAll('"', '""') + '"';
    const row = (await db.query('SELECT count(*)::text AS n FROM public.' + identifier)).rows[0];
    result.push([name, row.n]);
  }
  return JSON.stringify(result);
}
async function financeTotals(db) {
  const result = [];
  for (const name of ['FinanceCharge', 'FinancePayment']) {
    const rows = (await db.query(
      'SELECT "clubId", count(*)::text AS n, coalesce(sum("amountCents"),0)::text AS amount ' +
      'FROM public."' + name + '" GROUP BY "clubId" ORDER BY "clubId"'
    )).rows;
    result.push([name, rows]);
  }
  return JSON.stringify(result);
}
async function main() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
  const sql = fs.readFileSync('prisma/migrations/' + migration + '/migration.sql', 'utf8');
  if (/^\s*(INSERT|UPDATE|DELETE|TRUNCATE|DROP)\b/im.test(sql)) {
    throw new Error('v0.58 migration must remain additive and must not mutate or delete existing data');
  }
  const sqlHash = createHash('sha256').update(sql).digest('hex');
  const db = new Client({
    connectionString: process.env.DATABASE_URL,
    options: '-c lock_timeout=10000 -c statement_timeout=120000'
  });
  await db.connect();
  try {
    const ledger = (await db.query(
      'SELECT migration_name, finished_at, rolled_back_at FROM public."_prisma_migrations"'
    )).rows;
    if (ledger.some(row => !row.finished_at && !row.rolled_back_at)) {
      throw new Error('An unfinished Prisma migration exists; stop for investigation');
    }
    const targetRows = ledger.filter(row => row.migration_name === migration);
    if (targetRows.some(row => !row.finished_at || row.rolled_back_at)) {
      throw new Error('The v0.58 migration has a failed or rolled-back ledger entry');
    }
    const applied = new Set(ledger.filter(row => row.finished_at && !row.rolled_back_at).map(row => row.migration_name));
    const directories = fs.readdirSync('prisma/migrations', { withFileTypes: true })
      .filter(entry => entry.isDirectory()).map(entry => entry.name).sort();
    const pending = directories.filter(name => !applied.has(name));
    const expectedPending = applied.has(migration) ? [] : [migration];
    if (pending.length !== expectedPending.length || pending.some((name, index) => name !== expectedPending[index])) {
      throw new Error('Unexpected pending migration set: ' + pending.join(', '));
    }
    const alreadyApplied = expectedPending.length === 0;
    const existingTables = (await db.query(
      "SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename <> '_prisma_migrations' ORDER BY tablename"
    )).rows.map(row => row.tablename);
    const countsBefore = await tableCounts(db, existingTables);
    const financeBefore = await financeTotals(db);

    runPrisma(['validate']);
    if (!alreadyApplied) runPrisma(['migrate', 'deploy']);
    runPrisma(['migrate', 'status']);

    const columns = (await db.query(
      "SELECT column_name, is_nullable, column_default FROM information_schema.columns " +
      "WHERE table_schema='public' AND table_name='Venue' AND column_name = ANY($1::text[])",
      [['opponentClubId', 'isDefault']]
    )).rows;
    const opponentColumn = columns.find(row => row.column_name === 'opponentClubId');
    const defaultColumn = columns.find(row => row.column_name === 'isDefault');
    if (!opponentColumn || opponentColumn.is_nullable !== 'YES' ||
        !defaultColumn || defaultColumn.is_nullable !== 'NO' || !String(defaultColumn.column_default).includes('false')) {
      throw new Error('v0.58 Venue columns are missing or have unexpected null/default rules');
    }
    const indexes = (await db.query(
      "SELECT indexname FROM pg_indexes WHERE schemaname='public' AND indexname = ANY($1::text[])",
      [expectedIndexes]
    )).rows.map(row => row.indexname);
    if (expectedIndexes.some(name => !indexes.includes(name))) {
      throw new Error('One or more v0.58 indexes are missing');
    }
    const constraints = (await db.query(
      'SELECT conname, convalidated FROM pg_constraint WHERE conname = ANY($1::text[])',
      [expectedConstraints]
    )).rows;
    if (constraints.length !== expectedConstraints.length || constraints.some(row => row.convalidated !== true)) {
      throw new Error('One or more v0.58 foreign-key or check constraints are missing or unvalidated');
    }
    const recorded = (await db.query(
      'SELECT count(*)::int AS n FROM public."_prisma_migrations" WHERE migration_name=$1 AND finished_at IS NOT NULL AND rolled_back_at IS NULL',
      [migration]
    )).rows[0].n;
    if (recorded !== 1) throw new Error('The v0.58 migration must be recorded exactly once as successfully applied');

    if (await tableCounts(db, existingTables) !== countsBefore) {
      throw new Error('Existing table row counts changed during the additive migration');
    }
    if (await financeTotals(db) !== financeBefore) {
      throw new Error('Existing financial counts or amounts changed during the migration');
    }
    if (!alreadyApplied) {
      const legacy = (await db.query(
        'SELECT count(*)::int AS n FROM public."Venue" WHERE "opponentClubId" IS NOT NULL OR "isDefault" IS NOT FALSE'
      )).rows[0].n;
      if (legacy !== 0) throw new Error('Existing venues were unexpectedly reassigned during the migration');
    }
    console.log('status=PASS');
    console.log('migration=' + migration);
    console.log('migration_sha256=' + sqlHash);
    console.log('existing_tables_preserved=' + existingTables.length);
    console.log('financial_totals_preserved=true');
    console.log('legacy_venues_preserved=true');
    console.log('new_columns_indexes_constraints=verified');
  } finally { await db.end(); }
}
main().catch(error => {
  console.error('v0.58 migration stopped: ' + (error && error.message ? error.message : 'unknown error'));
  console.error('Do not retry automatically; inspect the Prisma ledger and restore evidence first.');
  process.exitCode = 1;
});
