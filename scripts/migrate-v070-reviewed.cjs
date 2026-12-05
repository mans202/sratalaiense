#!/usr/bin/env node
const { PrismaClient } = require('@prisma/client');
const { createHash } = require('node:crypto');
const { readFileSync, readdirSync } = require('node:fs');
const { execFileSync } = require('node:child_process');

const migrationName = '20261205140000_v070_round_scheduled_at';
const migrationFile = `prisma/migrations/${migrationName}/migration.sql`;
const checksum = createHash('sha256').update(readFileSync(migrationFile)).digest('hex');
const prisma = new PrismaClient();

async function snapshot() {
  const rows = await prisma.$queryRaw`
    SELECT count(*)::int AS count,
      md5(coalesce(string_agg(
        jsonb_build_object(
          'id', "id",
          'competitionId', "competitionId",
          'clubId', "clubId",
          'number', "number",
          'name', "name",
          'startsAt', "startsAt",
          'endsAt', "endsAt"
        )::text, E'\\n' ORDER BY "id"
      ), '')) AS digest
    FROM "CompetitionRound"
  `;
  return rows[0];
}

async function main() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required.');
  const directories = readdirSync('prisma/migrations', { withFileTypes: true })
    .filter(entry => entry.isDirectory()).map(entry => entry.name).sort();
  if (!directories.includes(migrationName)) throw new Error('Reviewed v0.70 migration directory is missing.');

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

  const before = await snapshot();
  await prisma.$disconnect();

  execFileSync('npx', ['prisma', 'migrate', 'deploy'], { stdio: 'inherit', env: process.env });

  const verify = new PrismaClient();
  try {
    const column = await verify.$queryRaw`
      SELECT data_type, is_nullable
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'CompetitionRound'
        AND column_name = 'scheduledAt'
    `;
    if (column.length !== 1 || column[0].data_type !== 'timestamp without time zone' || column[0].is_nullable !== 'YES') {
      throw new Error('CompetitionRound.scheduledAt is not the expected nullable timestamp.');
    }
    const after = await snapshot();
    if (before.count !== after.count || before.digest !== after.digest) {
      throw new Error('Existing competition rounds changed during the additive migration.');
    }
    const ledger = await verify.$queryRaw`
      SELECT checksum, finished_at
      FROM "_prisma_migrations"
      WHERE migration_name = ${migrationName}
        AND finished_at IS NOT NULL
        AND rolled_back_at IS NULL
    `;
    if (ledger.length !== 1 || ledger[0].checksum !== checksum) {
      throw new Error('The exact reviewed v0.70 migration is not recorded as applied.');
    }
    console.log('v0.70 migration verified: exact checksum, nullable timestamp, and all legacy round data preserved.');
  } finally {
    await verify.$disconnect();
  }
}

main().catch(async error => {
  console.error(error instanceof Error ? error.message : 'v0.70 migration verification failed.');
  await prisma.$disconnect().catch(() => undefined);
  process.exitCode = 1;
});
