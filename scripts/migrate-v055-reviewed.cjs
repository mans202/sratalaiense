#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { Client } = require('pg');

const migrationName = '20261201190000_v055_sports_audit_callup_origin';
const migrationPath = path.join('prisma', 'migrations', migrationName, 'migration.sql');
const mode = process.env.MODE;
const reviewedSha = process.env.REVIEWED_SHA || '';
const databaseUrl = process.env.DATABASE_URL;

function fail(message) {
  throw new Error(message);
}

function quoteIdentifier(value) {
  return '"' + String(value).replace(/"/g, '""') + '"';
}

function runPrisma(args) {
  const result = spawnSync('npx', ['prisma', ...args], {
    cwd: process.cwd(),
    env: process.env,
    encoding: 'utf8',
    stdio: 'inherit',
    maxBuffer: 10 * 1024 * 1024,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) fail('Prisma command failed: prisma ' + args.join(' '));
}

async function tableExists(db, table) {
  const result = await db.query('SELECT to_regclass($1) IS NOT NULL AS exists', ['public."' + table + '"']);
  return result.rows[0].exists === true;
}

async function countRows(db, table) {
  const result = await db.query('SELECT count(*)::text AS count FROM public.' + quoteIdentifier(table));
  return result.rows[0].count;
}

async function snapshot(db) {
  const result = {};
  for (const table of ['Athlete', 'Team', 'MatchPlayerStat', 'Evaluation']) {
    if (!(await tableExists(db, table))) fail('Required table missing before/after migration: ' + table);
    result[table] = await countRows(db, table);
  }
  for (const table of ['FinancePayment', 'FinanceCharge']) {
    if (!(await tableExists(db, table))) fail('Required financial table missing: ' + table);
    const totals = await db.query(
      'SELECT count(*)::text AS count, coalesce(sum("amountCents"), 0)::text AS amount FROM public.' + quoteIdentifier(table),
    );
    result[table] = totals.rows[0];
  }
  return result;
}

async function verifySchema(db) {
  const column = await db.query(
    'SELECT data_type, is_nullable FROM information_schema.columns WHERE table_schema = $1 AND table_name = $2 AND column_name = $3',
    ['public', 'MatchPlayerStat', 'sourceTeamId'],
  );
  if (column.rows.length !== 1 || column.rows[0].data_type !== 'text' || column.rows[0].is_nullable !== 'YES') {
    fail('MatchPlayerStat.sourceTeamId must exist as nullable TEXT');
  }

  const sourceFk = await db.query(
    'SELECT convalidated FROM pg_constraint WHERE conname = $1 AND conrelid = $2::regclass AND confrelid = $3::regclass',
    ['MatchPlayerStat_sourceTeamId_fkey', '"MatchPlayerStat"', '"Team"'],
  );
  if (sourceFk.rows.length !== 1 || sourceFk.rows[0].convalidated !== true) {
    fail('MatchPlayerStat.sourceTeamId foreign key is missing or unvalidated');
  }

  const requiredIndexes = [
    'MatchPlayerStat_sourceTeamId_idx',
    'SportsAuditLog_clubId_createdAt_idx',
    'SportsAuditLog_actorId_createdAt_idx',
    'SportsAuditLog_entityType_entityId_createdAt_idx',
  ];
  const indexes = await db.query(
    'SELECT indexname FROM pg_indexes WHERE schemaname = $1 AND indexname = ANY($2::text[])',
    ['public', requiredIndexes],
  );
  const foundIndexes = new Set(indexes.rows.map(row => row.indexname));
  for (const name of requiredIndexes) if (!foundIndexes.has(name)) fail('Required v0.55 index missing: ' + name);

  if (!(await tableExists(db, 'SportsAuditLog'))) fail('SportsAuditLog table is missing');
  const auditColumns = await db.query(
    'SELECT column_name FROM information_schema.columns WHERE table_schema = $1 AND table_name = $2',
    ['public', 'SportsAuditLog'],
  );
  const foundColumns = new Set(auditColumns.rows.map(row => row.column_name));
  for (const name of ['id', 'clubId', 'actorId', 'entityType', 'entityId', 'action', 'before', 'after', 'metadata', 'createdAt']) {
    if (!foundColumns.has(name)) fail('SportsAuditLog column missing: ' + name);
  }

  const trigger = await db.query(
    'SELECT tgname FROM pg_trigger WHERE tgrelid = $1::regclass AND tgname = $2 AND NOT tgisinternal',
    ['"SportsAuditLog"', 'SportsAuditLog_append_only'],
  );
  const fn = await db.query("SELECT to_regprocedure('public.sports_audit_log_reject_mutation()') AS function");
  if (trigger.rows.length !== 1 || !fn.rows[0].function) fail('SportsAuditLog append-only trigger/function missing');

  const auditFks = await db.query(
    'SELECT conname, convalidated FROM pg_constraint WHERE conrelid = $1::regclass AND conname = ANY($2::text[])',
    ['"SportsAuditLog"', ['SportsAuditLog_clubId_fkey', 'SportsAuditLog_actorId_fkey']],
  );
  const foundAuditFks = new Set(auditFks.rows.filter(row => row.convalidated).map(row => row.conname));
  for (const name of ['SportsAuditLog_clubId_fkey', 'SportsAuditLog_actorId_fkey']) {
    if (!foundAuditFks.has(name)) fail('SportsAuditLog foreign key missing or unvalidated: ' + name);
  }

  const migration = await db.query(
    'SELECT count(*)::text AS count FROM public."_prisma_migrations" WHERE migration_name = $1 AND finished_at IS NOT NULL AND rolled_back_at IS NULL',
    [migrationName],
  );
  if (migration.rows[0].count !== '1') fail('v0.55 migration is not recorded exactly once in Prisma migration ledger');
}

async function verifyAppendOnlyBehavior(db) {
  const actor = await db.query('SELECT id FROM public."User" ORDER BY id LIMIT 1');
  if (!actor.rows.length) fail('Cannot test audit immutability: no synthetic actor exists in restored database');
  const probeId = 'v055-audit-immutability-probe';

  async function expectBlocked(statement, params, label) {
    await db.query('BEGIN');
    try {
      await db.query(
        'INSERT INTO public."SportsAuditLog" ("id","actorId","entityType","entityId","action") VALUES ($1,$2,$3,$4,$5)',
        [probeId, actor.rows[0].id, 'ATHLETE', 'v055-probe', 'PROBE'],
      );
      let blocked = false;
      try {
        await db.query(statement, params);
      } catch (error) {
        if (String(error && error.message).includes('Sports audit log is append-only')) blocked = true;
        else throw error;
      }
      if (!blocked) fail('SportsAuditLog ' + label + ' was unexpectedly allowed');
    } finally {
      await db.query('ROLLBACK').catch(() => {});
    }
  }

  await expectBlocked(
    'UPDATE public."SportsAuditLog" SET "action" = $1 WHERE "id" = $2',
    ['ALTERED', probeId],
    'UPDATE',
  );
  await expectBlocked(
    'DELETE FROM public."SportsAuditLog" WHERE "id" = $1',
    [probeId],
    'DELETE',
  );
  const residue = await db.query('SELECT count(*)::text AS count FROM public."SportsAuditLog" WHERE "id" = $1', [probeId]);
  if (residue.rows[0].count !== '0') fail('Audit immutability probe left a row behind');
}

async function main() {
  if (!['rehearsal', 'apply'].includes(mode)) fail('MODE must be rehearsal or apply');
  if (!/^[0-9a-f]{40}$/.test(reviewedSha)) fail('REVIEWED_SHA must be the exact 40-character reviewed commit SHA');
  if (!databaseUrl) fail('DATABASE_URL is required');
  if (!fs.existsSync(migrationPath)) fail('Reviewed v0.55 migration file is missing');

  const migrationSql = fs.readFileSync(migrationPath, 'utf8');
  if (/^\s*(DROP|TRUNCATE|DELETE|UPDATE)\b/im.test(migrationSql)) {
    fail('v0.55 migration contains a disallowed destructive or data-mutating statement');
  }
  const migrationHash = crypto.createHash('sha256').update(migrationSql).digest('hex');
  const migrationDirectories = fs.readdirSync(path.join('prisma', 'migrations'))
    .filter(name => fs.statSync(path.join('prisma', 'migrations', name)).isDirectory())
    .sort();

  const db = new Client({
    connectionString: databaseUrl,
    connectionTimeoutMillis: 10000,
    statement_timeout: 120000,
    query_timeout: 120000,
  });
  await db.connect();
  try {
    if (!(await tableExists(db, '_prisma_migrations'))) {
      fail('Prisma migration ledger is missing; this database cannot be safely rehearsed');
    }
    const ledger = await db.query(
      'SELECT migration_name, finished_at, rolled_back_at FROM public."_prisma_migrations"',
    );
    if (ledger.rows.some(row => !row.finished_at && !row.rolled_back_at)) {
      fail('Prisma migration ledger contains an unfinished/failed migration');
    }
    const applied = new Set(
      ledger.rows.filter(row => row.finished_at && !row.rolled_back_at).map(row => row.migration_name),
    );
    const pending = migrationDirectories.filter(name => !applied.has(name));
    const alreadyApplied = applied.has(migrationName);

    if (mode === 'rehearsal') {
      if (alreadyApplied) fail('v0.55 migration is already applied in the restored production copy; rehearsal would not be meaningful');
      if (pending.length !== 1 || pending[0] !== migrationName) {
        fail('Unexpected pending Prisma migrations: ' + (pending.join(', ') || '(none)'));
      }
    } else if (alreadyApplied) {
      if (pending.length !== 0) fail('Other pending Prisma migrations block production verification: ' + pending.join(', '));
    } else if (pending.length !== 1 || pending[0] !== migrationName) {
      fail('Unexpected pending Prisma migrations block production apply: ' + (pending.join(', ') || '(none)'));
    }

    runPrisma(['validate']);
    const before = await snapshot(db);
    if (!alreadyApplied) runPrisma(['migrate', 'deploy']);
    runPrisma(['migrate', 'status']);

    await verifySchema(db);
    const after = await snapshot(db);
    if (JSON.stringify(before) !== JSON.stringify(after)) {
      fail('Critical athlete/team/match/evaluation or financial counts/totals changed during v0.55 migration');
    }

    if (!alreadyApplied) {
      const auditRows = await countRows(db, 'SportsAuditLog');
      if (auditRows !== '0') fail('New SportsAuditLog table must be empty immediately after migration');
    }
    if (mode === 'rehearsal') await verifyAppendOnlyBehavior(db);

    console.log('status=PASS');
    console.log('mode=' + mode);
    console.log('reviewed_sha=' + reviewedSha);
    console.log('migration_sha256=' + migrationHash);
    console.log('critical_counts_and_financial_totals_preserved=true');
    console.log('sourceTeamId_nullable_and_fk_verified=true');
    console.log('SportsAuditLog_schema_and_prisma_ledger_verified=true');
    console.log('SportsAuditLog_append_only=' + (mode === 'rehearsal' ? 'behavior-tested' : 'trigger-verified'));
  } finally {
    await db.end();
  }
}

main().catch(error => {
  console.error('v0.55 migration stopped safely: ' + (error && error.stack ? error.stack : String(error)));
  process.exitCode = 1;
});
