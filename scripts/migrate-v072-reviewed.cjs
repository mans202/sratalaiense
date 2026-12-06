#!/usr/bin/env node
const { PrismaClient } = require('@prisma/client');
const { createHash } = require('node:crypto');
const { readFileSync, readdirSync } = require('node:fs');
const { execFileSync } = require('node:child_process');

const migrationName = '20261206110000_v072_athlete_names';
const migrationFile = `prisma/migrations/${migrationName}/migration.sql`;
const checksum = createHash('sha256').update(readFileSync(migrationFile)).digest('hex');
let prisma = new PrismaClient();

async function snapshotAthletes(client) {
  const rows = await client.$queryRaw`
    SELECT count(*)::int AS count
    FROM "Athlete"
  `;
  return rows[0];
}

async function main() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required.');
  const directories = readdirSync('prisma/migrations', { withFileTypes: true })
    .filter(entry => entry.isDirectory()).map(entry => entry.name).sort();
  if (!directories.includes(migrationName)) throw new Error('Reviewed v0.72 migration directory is missing.');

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

  const before = await snapshotAthletes(prisma);
  await prisma.$disconnect();

  execFileSync('npx', ['prisma', 'migrate', 'deploy'], { stdio: 'inherit', env: process.env });

  prisma = new PrismaClient();
  try {
    const columns = await prisma.$queryRaw`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'Athlete'
        AND column_name IN ('fullName', 'displayName')
      ORDER BY column_name
    `;
    const fullName = columns.find(column => column.column_name === 'fullName');
    const displayName = columns.find(column => column.column_name === 'displayName');
    if (!fullName || fullName.is_nullable !== 'NO') {
      throw new Error('Athlete.fullName is not present as a required column.');
    }
    if (!displayName || displayName.is_nullable !== 'YES') {
      throw new Error('Athlete.displayName is not present as an optional column.');
    }

    const after = await snapshotAthletes(prisma);
    if (before.count !== after.count) {
      throw new Error('Athlete row count changed during the additive migration.');
    }

    const preservation = await prisma.$queryRaw`
      SELECT count(*)::int AS count
      FROM "Athlete"
      WHERE "fullName" IS DISTINCT FROM "name" OR "displayName" IS NOT NULL
    `;
    if (preservation[0].count !== 0) {
      throw new Error('Existing official names were not backfilled exactly from Athlete.name.');
    }

    const triggers = await prisma.$queryRaw`
      SELECT t.tgname
      FROM pg_trigger t
      WHERE t.tgrelid = '"Athlete"'::regclass
        AND NOT t.tgisinternal
        AND t.tgname = 'Athlete_sync_name_fields'
    `;
    if (!triggers.some(row => row.tgname === 'Athlete_sync_name_fields')) {
      throw new Error('Required Athlete name compatibility trigger is missing.');
    }

    const ledger = await prisma.$queryRaw`
      SELECT checksum, finished_at
      FROM "_prisma_migrations"
      WHERE migration_name = ${migrationName}
        AND finished_at IS NOT NULL AND rolled_back_at IS NULL
    `;
    if (ledger.length !== 1 || ledger[0].checksum !== checksum) {
      throw new Error('The exact reviewed v0.72 migration is not recorded as applied.');
    }
    console.log('v0.72 migration verified: exact checksum, official-name backfill, optional display name, compatibility trigger and athlete row count preserved.');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch(async error => {
  console.error(error instanceof Error ? error.message : 'v0.72 migration verification failed.');
  await prisma.$disconnect().catch(() => undefined);
  process.exitCode = 1;
});
