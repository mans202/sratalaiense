// Reviewed v0.54 additive migration: shared by isolated rehearsal and protected production workflow.
const fs = require('node:fs');
const { spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const { Client } = require('pg');

const migrations = [
  '20261130141000_v054_competitions_venues',
  '20261201180000_v054_match_rules'
];
const expectedTables = ['Competition', 'CompetitionRound', 'Venue'];
const expectedColumns = ['competitionId', 'roundId', 'venueId', 'durationMinutes', 'ownGoalsFor'];
const expectedIndexes = [
  'Competition_clubId_isActive_season_idx',
  'Competition_id_clubId_key',
  'Competition_clubId_name_season_key',
  'CompetitionRound_clubId_startsAt_idx',
  'CompetitionRound_id_competitionId_clubId_key',
  'CompetitionRound_competitionId_number_key',
  'Venue_clubId_name_idx',
  'Venue_id_clubId_key',
  'Match_competitionId_roundId_idx',
  'Match_venueId_idx'
];
const expectedConstraints = [
  'Competition_clubId_fkey',
  'CompetitionRound_competitionId_clubId_fkey',
  'Venue_clubId_fkey',
  'Match_competitionId_clubId_fkey',
  'Match_roundId_competitionId_clubId_fkey',
  'Match_venueId_clubId_fkey',
  'Competition_date_range_check',
  'CompetitionRound_number_check',
  'CompetitionRound_date_range_check',
  'Venue_coordinate_pair_check',
  'Venue_latitude_range_check',
  'Venue_longitude_range_check',
  'Match_round_requires_competition_check',
  'Competition_gameFormat_check',
  'Competition_durationMinutes_check',
  'Match_durationMinutes_check',
  'Match_ownGoalsFor_check',
  'MatchPlayerStat_ownGoals_check'
];

function runPrisma(args) {
  const result = spawnSync(process.execPath, ['node_modules/prisma/build/index.js', ...args], {
    env: process.env,
    encoding: 'utf8',
    maxBuffer: 8 * 1024 * 1024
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
  const migrationSql = migrations.map(name => ({
    name,
    sql: fs.readFileSync('prisma/migrations/' + name + '/migration.sql', 'utf8')
  }));
  for (const item of migrationSql) {
    if (/^\s*(INSERT|UPDATE|DELETE|TRUNCATE|DROP)\b/im.test(item.sql)) {
      throw new Error(item.name + ' must remain additive and must not mutate or delete existing data');
    }
  }
  const sqlHash = createHash('sha256').update(migrationSql.map(item => item.sql).join('\n')).digest('hex');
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
    const targetRows = ledger.filter(row => migrations.includes(row.migration_name));
    if (targetRows.some(row => !row.finished_at || row.rolled_back_at)) {
      throw new Error('A v0.54 migration has a failed or rolled-back ledger entry');
    }
    const applied = new Set(ledger.filter(row => row.finished_at && !row.rolled_back_at).map(row => row.migration_name));
    const directories = fs.readdirSync('prisma/migrations', { withFileTypes: true })
      .filter(entry => entry.isDirectory()).map(entry => entry.name).sort();
    const pending = directories.filter(name => !applied.has(name));
    const expectedPending = migrations.filter(name => !applied.has(name));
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

    const tables = (await db.query(
      "SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE'"
    )).rows.map(row => row.table_name);
    for (const name of expectedTables) {
      if (!tables.includes(name)) throw new Error('Required v0.54 table missing: ' + name);
    }

    const matchColumns = (await db.query(
      "SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name='Match' AND column_name = ANY($1::text[])",
      [expectedColumns]
    )).rows.map(row => row.column_name);
    if (expectedColumns.some(name => !matchColumns.includes(name))) {
      throw new Error('One or more v0.54 Match columns are missing');
    }
    const ruleColumns = (await db.query(
      "SELECT table_name, column_name FROM information_schema.columns WHERE table_schema='public' AND ((table_name='Competition' AND column_name = ANY($1::text[])) OR (table_name='MatchPlayerStat' AND column_name='ownGoals'))",
      [['gameFormat', 'durationMinutes']]
    )).rows;
    if (!ruleColumns.some(row => row.table_name === 'Competition' && row.column_name === 'gameFormat') ||
        !ruleColumns.some(row => row.table_name === 'Competition' && row.column_name === 'durationMinutes') ||
        !ruleColumns.some(row => row.table_name === 'MatchPlayerStat' && row.column_name === 'ownGoals')) {
      throw new Error('One or more v0.54 competition or player-rule columns are missing');
    }

    const indexes = (await db.query(
      'SELECT indexname FROM pg_indexes WHERE schemaname=\'public\' AND indexname = ANY($1::text[])',
      [expectedIndexes]
    )).rows.map(row => row.indexname);
    if (expectedIndexes.some(name => !indexes.includes(name))) {
      throw new Error('One or more v0.54 indexes are missing');
    }

    const constraints = (await db.query(
      'SELECT conname, convalidated FROM pg_constraint WHERE conname = ANY($1::text[])',
      [expectedConstraints]
    )).rows;
    if (constraints.length !== expectedConstraints.length || constraints.some(row => row.convalidated !== true)) {
      throw new Error('One or more v0.54 foreign-key or check constraints are missing or unvalidated');
    }

    const appliedRows = (await db.query(
      'SELECT migration_name, count(*)::int AS n FROM public."_prisma_migrations" WHERE migration_name = ANY($1::text[]) AND finished_at IS NOT NULL AND rolled_back_at IS NULL GROUP BY migration_name',
      [migrations]
    )).rows;
    if (migrations.some(name => appliedRows.find(row => row.migration_name === name)?.n !== 1)) {
      throw new Error('Both v0.54 migrations must be recorded exactly once as successfully applied');
    }

    if (await tableCounts(db, existingTables) !== countsBefore) {
      throw new Error('Existing table row counts changed during the additive migration');
    }
    if (await financeTotals(db) !== financeBefore) {
      throw new Error('Existing financial counts or amounts changed during the migration');
    }

    console.log('status=PASS');
    console.log('migrations=' + migrations.join(','));
    console.log('migration_sha256=' + sqlHash);
    console.log('existing_tables_preserved=' + existingTables.length);
    console.log('financial_totals_preserved=true');
    console.log('new_tables_and_constraints=verified');
  } finally {
    await db.end();
  }
}

main().catch(error => {
  console.error('v0.54 migration stopped: ' + (error && error.message ? error.message : 'unknown error'));
  console.error('Do not retry automatically; inspect the Prisma ledger and restore evidence first.');
  process.exitCode = 1;
});
