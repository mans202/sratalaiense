const { PrismaClient } = require('@prisma/client');
const { readFileSync } = require('node:fs');

const prisma = new PrismaClient();

async function main() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required for the isolated migration test.');
  await prisma.$executeRawUnsafe('DROP TABLE IF EXISTS "CompetitionRound"');
  await prisma.$executeRawUnsafe(`
    CREATE TABLE "CompetitionRound" (
      "id" TEXT PRIMARY KEY,
      "competitionId" TEXT NOT NULL,
      "clubId" TEXT NOT NULL,
      "number" INTEGER NOT NULL,
      "name" VARCHAR(100) NOT NULL,
      "startsAt" DATE,
      "endsAt" DATE
    )
  `);
  await prisma.$executeRaw`
    INSERT INTO "CompetitionRound" ("id", "competitionId", "clubId", "number", "name", "startsAt", "endsAt")
    VALUES
      ('legacy-round-1', 'competition-1', 'club-1', 1, 'Jornada 1 - legacy', DATE '2026-09-01', DATE '2026-09-02'),
      ('legacy-round-2', 'competition-1', 'club-1', 2, 'Jornada 2 - legacy', NULL, NULL)
  `;
  const before = await prisma.$queryRaw`
    SELECT "id", "competitionId", "clubId", "number", "name", "startsAt", "endsAt"
    FROM "CompetitionRound" ORDER BY "id"
  `;
  const migration = readFileSync('prisma/migrations/20261205140000_v070_round_scheduled_at/migration.sql', 'utf8');
  const statements = migration.split(';').map(value => value.trim()).filter(value => value && !value.startsWith('--'));
  if (statements.length !== 1 || !/^ALTER TABLE "CompetitionRound"\s+ADD COLUMN "scheduledAt" TIMESTAMP\(3\)$/i.test(statements[0])) {
    throw new Error('The v0.70 migration is not the expected single additive nullable timestamp statement.');
  }
  await prisma.$executeRawUnsafe(statements[0]);
  const after = await prisma.$queryRaw`
    SELECT "id", "competitionId", "clubId", "number", "name", "startsAt", "endsAt", "scheduledAt"
    FROM "CompetitionRound" ORDER BY "id"
  `;
  if (before.length !== after.length) throw new Error('The v0.70 migration changed the number of legacy rounds.');
  for (let index = 0; index < before.length; index += 1) {
    for (const key of ['id', 'competitionId', 'clubId', 'number', 'name', 'startsAt', 'endsAt']) {
      if (String(before[index][key] ?? '') !== String(after[index][key] ?? '')) {
        throw new Error('Legacy round data changed during migration: ' + key);
      }
    }
    if (after[index].scheduledAt !== null) throw new Error('New scheduledAt must remain nullable for legacy rows.');
  }
  const column = await prisma.$queryRaw`
    SELECT data_type, is_nullable
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'CompetitionRound' AND column_name = 'scheduledAt'
  `;
  if (column.length !== 1 || column[0].data_type !== 'timestamp without time zone' || column[0].is_nullable !== 'YES') {
    throw new Error('scheduledAt column type/nullability is incorrect.');
  }
  console.log('v0.70 additive migration passed: timestamp column added; existing round records and legacy date fields preserved.');
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : 'v0.70 migration test failed.');
  process.exitCode = 1;
}).finally(async () => {
  await prisma.$executeRawUnsafe('DROP TABLE IF EXISTS "CompetitionRound"').catch(() => undefined);
  await prisma.$disconnect();
});
