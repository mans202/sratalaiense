#!/usr/bin/env node
const { PrismaClient } = require('@prisma/client');
const { createHash } = require('node:crypto');
const { readFileSync, readdirSync } = require('node:fs');
const { execFileSync } = require('node:child_process');

const migrationName = '20261205220000_v071_match_sheet_lifecycle';
const migrationFile = `prisma/migrations/${migrationName}/migration.sql`;
const checksum = createHash('sha256').update(readFileSync(migrationFile)).digest('hex');
let prisma = new PrismaClient();

async function snapshotMatches(client) {
  const rows = await client.$queryRaw`
    SELECT count(*)::int AS count,
      md5(coalesce(string_agg((to_jsonb(m) - ARRAY['sheetStatus','archivedAt'])::text, E'\\n' ORDER BY m.id), '')) AS digest
    FROM "Match" m
  `;
  return rows[0];
}

async function snapshotPlayerStats(client) {
  const rows = await client.$queryRaw`
    SELECT count(*)::int AS count,
      md5(coalesce(string_agg(to_jsonb(s)::text, E'\\n' ORDER BY s."matchId", s."athleteId"), '')) AS digest
    FROM "MatchPlayerStat" s
  `;
  return rows[0];
}

async function snapshotLegacyStatuses(client) {
  return client.$queryRaw`
    SELECT "status"::text AS status, count(*)::int AS count
    FROM "Match"
    WHERE "status" IN ('POSTPONED', 'CANCELLED')
    GROUP BY "status"
    ORDER BY "status"
  `;
}

async function main() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required.');
  const directories = readdirSync('prisma/migrations', { withFileTypes: true })
    .filter(entry => entry.isDirectory()).map(entry => entry.name).sort();
  if (!directories.includes(migrationName)) throw new Error('Reviewed v0.71 migration directory is missing.');

  const appliedRows = await prisma.$queryRaw`
    SELECT migration_name, checksum
    FROM "_prisma_migrations"
    WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL
  `;
  const applied = new Map(appliedRows.map(row => [row.migration_name, row.checksum]));
  const pending = directories.filter(name => !applied.has(name));
  if (pending.length !== 1 || pending[0] !== migrationName) {
    throw new Error('Unexpected pending migrations; refusing to apply: ' + pending.join(', '));
  }

  const beforeMatches = await snapshotMatches(prisma);
  const beforeStats = await snapshotPlayerStats(prisma);
  const beforeLegacy = await snapshotLegacyStatuses(prisma);
  await prisma.$disconnect();

  execFileSync('npx', ['prisma', 'migrate', 'deploy'], { stdio: 'inherit', env: process.env });

  prisma = new PrismaClient();
  try {
    const columns = await prisma.$queryRaw`
      SELECT column_name, data_type, is_nullable, column_default, udt_name
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'Match'
        AND column_name IN ('sheetStatus', 'archivedAt')
      ORDER BY column_name
    `;
    const sheet = columns.find(column => column.column_name === 'sheetStatus');
    const archived = columns.find(column => column.column_name === 'archivedAt');
    if (!sheet || sheet.udt_name !== 'MatchSheetStatus' || sheet.is_nullable !== 'NO' || !String(sheet.column_default).includes('OPEN')) {
      throw new Error('Match.sheetStatus is not the expected non-null OPEN-default enum.');
    }
    if (!archived || archived.data_type !== 'timestamp without time zone' || archived.is_nullable !== 'YES') {
      throw new Error('Match.archivedAt is not the expected nullable timestamp.');
    }

    const nonOpen = await prisma.$queryRaw`
      SELECT count(*)::int AS count FROM "Match"
      WHERE "sheetStatus" <> 'OPEN' OR "archivedAt" IS NOT NULL
    `;
    if (nonOpen[0].count !== 0) throw new Error('Existing matches were not preserved as OPEN and unarchived.');

    const triggers = await prisma.$queryRaw`
      SELECT t.tgname
      FROM pg_trigger t
      WHERE t.tgrelid IN ('"Match"'::regclass, '"MatchPlayerStat"'::regclass)
        AND NOT t.tgisinternal
        AND t.tgname IN ('Match_lifecycle_guard', 'MatchPlayerStat_lifecycle_guard', 'Match_no_physical_delete')
      ORDER BY t.tgname
    `;
    const triggerNames = triggers.map(row => row.tgname);
    for (const required of ['Match_lifecycle_guard', 'MatchPlayerStat_lifecycle_guard', 'Match_no_physical_delete']) {
      if (!triggerNames.includes(required)) throw new Error('Required database guard missing: ' + required);
    }

    const afterMatches = await snapshotMatches(prisma);
    const afterStats = await snapshotPlayerStats(prisma);
    const afterLegacy = await snapshotLegacyStatuses(prisma);
    if (beforeMatches.count !== afterMatches.count || beforeMatches.digest !== afterMatches.digest) {
      throw new Error('Existing Match rows changed during the additive migration.');
    }
    if (beforeStats.count !== afterStats.count || beforeStats.digest !== afterStats.digest) {
      throw new Error('Existing MatchPlayerStat rows changed during the additive migration.');
    }
    if (JSON.stringify(beforeLegacy) !== JSON.stringify(afterLegacy)) {
      throw new Error('Historical POSTPONED/CANCELLED match statuses changed during migration.');
    }

    const ledger = await prisma.$queryRaw`
      SELECT checksum, finished_at
      FROM "_prisma_migrations"
      WHERE migration_name = ${migrationName}
        AND finished_at IS NOT NULL AND rolled_back_at IS NULL
    `;
    if (ledger.length !== 1 || ledger[0].checksum !== checksum) {
      throw new Error('The exact reviewed v0.71 migration is not recorded as applied.');
    }
    console.log('v0.71 migration verified: exact checksum, OPEN defaults, nullable archive timestamp, database guards, and all historical Match/MatchPlayerStat data preserved.');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch(async error => {
  console.error(error instanceof Error ? error.message : 'v0.71 migration verification failed.');
  await prisma.$disconnect().catch(() => undefined);
  process.exitCode = 1;
});
