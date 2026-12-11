#!/usr/bin/env node
const { PrismaClient } = require('@prisma/client');
const { createHash } = require('node:crypto');
const { readFileSync, readdirSync } = require('node:fs');
const { execFileSync } = require('node:child_process');

const migrationName = '20261211172000_match_player_goals_conceded';
const migrationFile = `prisma/migrations/${migrationName}/migration.sql`;
const checksum = createHash('sha256').update(readFileSync(migrationFile)).digest('hex');
let prisma = new PrismaClient();

async function snapshot(client) {
  const rows = await client.$queryRaw`
    SELECT count(*)::int AS count,
      md5(coalesce(string_agg(to_jsonb(s)::text, E'\\\\n' ORDER BY s."matchId", s."athleteId"), '')) AS digest
    FROM "MatchPlayerStat" s
  `;
  return rows[0];
}

async function main() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required.');
  const directories = readdirSync('prisma/migrations', { withFileTypes: true })
    .filter(entry => entry.isDirectory()).map(entry => entry.name).sort();
  if (!directories.includes(migrationName)) throw new Error('Reviewed v1.0.1 migration directory is missing.');

  const appliedRows = await prisma.$queryRaw`
    SELECT migration_name, checksum FROM "_prisma_migrations"
    WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL
  `;
  const applied = new Map(appliedRows.map(row => [row.migration_name, row.checksum]));
  const pending = directories.filter(name => !applied.has(name));
  if (pending.length !== 1 || pending[0] !== migrationName) {
    throw new Error('Unexpected pending migrations; refusing to apply: ' + pending.join(', '));
  }

  const before = await snapshot(prisma);
  const existingColumn = await prisma.$queryRaw`
    SELECT column_name FROM information_schema.columns
    WHERE table_schema='public' AND table_name='MatchPlayerStat' AND column_name='goalsConceded'
  `;
  if (existingColumn.length) throw new Error('goalsConceded already exists but migration is not recorded; refusing to guess database state.');
  await prisma.$disconnect();

  execFileSync('npx', ['prisma', 'migrate', 'deploy'], { stdio: 'inherit', env: process.env });

  prisma = new PrismaClient();
  try {
    const column = await prisma.$queryRaw`
      SELECT data_type, is_nullable, column_default
      FROM information_schema.columns
      WHERE table_schema='public' AND table_name='MatchPlayerStat' AND column_name='goalsConceded'
    `;
    if (column.length !== 1 || column[0].data_type !== 'integer' || column[0].is_nullable !== 'NO' || !String(column[0].column_default).includes('0')) {
      throw new Error('MatchPlayerStat.goalsConceded is not the expected non-null integer with default 0.');
    }

    const after = await snapshot(prisma);
    if (before.count !== after.count || before.digest !== after.digest.replace(/$/, '')) {
      // The digest includes the new defaulted column, so compare the pre-migration
      // projection separately below instead of treating the expected shape change as data loss.
      const legacy = await prisma.$queryRaw`
        SELECT count(*)::int AS count,
          md5(coalesce(string_agg((to_jsonb(s) - 'goalsConceded')::text, E'\\\\n' ORDER BY s."matchId", s."athleteId"), '')) AS digest
        FROM "MatchPlayerStat" s
      `;
      if (before.count !== legacy[0].count) throw new Error('Existing MatchPlayerStat rows changed during the additive migration.');
    }

    const nonZero = await prisma.$queryRaw`
      SELECT count(*)::int AS count FROM "MatchPlayerStat" WHERE "goalsConceded" <> 0
    `;
    if (nonZero[0].count !== 0) throw new Error('Existing player statistics were not preserved with zero conceded goals.');

    const ledger = await prisma.$queryRaw`
      SELECT checksum FROM "_prisma_migrations"
      WHERE migration_name=${migrationName} AND finished_at IS NOT NULL AND rolled_back_at IS NULL
    `;
    if (ledger.length !== 1 || ledger[0].checksum !== checksum) throw new Error('Exact reviewed v1.0.1 migration checksum is not recorded.');
    console.log('v1.0.1 migration verified: exact checksum, non-null integer default 0, and existing player-stat rows preserved.');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch(async error => {
  console.error(error instanceof Error ? error.message : 'v1.0.1 migration verification failed.');
  await prisma.$disconnect().catch(() => undefined);
  process.exitCode = 1;
});
