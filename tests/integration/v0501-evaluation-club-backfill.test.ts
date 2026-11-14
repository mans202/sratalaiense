import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createTestDatabase } from '../helpers/test-database';

let db: Awaited<ReturnType<typeof createTestDatabase>>;
before(async () => { db = await createTestDatabase(); });
after(async () => { await db?.close(); });

test('v0.50.1 backfills club ownership for historical evaluations without changing their content', async () => {
  const clubId = 'sra-legacy-club';
  await db.prisma.teamMembership.deleteMany({ where: { teamId: 'team-a' } });
  await db.prisma.athlete.update({ where: { id: 'athlete-a' }, data: { clubId } });
  await db.prisma.team.update({ where: { id: 'team-a' }, data: { clubId } });
  await db.prisma.teamMembership.create({ data: { teamId: 'team-a', athleteId: 'athlete-a' } });

  const legacy = await db.prisma.evaluation.create({
    data: {
      id: 'legacy-evaluation-without-club',
      athleteId: 'athlete-a',
      teamId: 'team-a',
      authorId: 'test-admin',
      clubId: null,
      periodYear: 2026,
      periodQuarter: 3,
      status: 'PUBLISHED',
      observation: 'Registo histórico preservado',
    },
  });
  assert.equal(legacy.clubId, null);

  const migration = await readFile(
    'prisma/migrations/20261114153000_v0501_evaluation_club_backfill/migration.sql',
    'utf8',
  );
  await db.client.query(migration);

  const backfilled = await db.prisma.evaluation.findUniqueOrThrow({
    where: { id: legacy.id },
    select: { clubId: true, status: true, observation: true, periodYear: true, periodQuarter: true },
  });
  assert.equal(backfilled.clubId, clubId);
  assert.equal(backfilled.status, 'PUBLISHED');
  assert.equal(backfilled.observation, 'Registo histórico preservado');
  assert.equal(backfilled.periodYear, 2026);
  assert.equal(backfilled.periodQuarter, 3);
});
