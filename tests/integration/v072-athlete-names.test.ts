import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createTestDatabase } from '../helpers/test-database';

let db: Awaited<ReturnType<typeof createTestDatabase>>;
before(async () => { db = await createTestDatabase({ seedLegacyAthleteV072: true }); });
after(async () => { await db?.close(); });

test('v0.72 backfills legacy names and keeps the optional display name empty', async () => {
  const legacy = await db.prisma.athlete.findUniqueOrThrow({ where: { id: 'legacy-athlete-v072' } });
  assert.equal(legacy.fullName, 'João da Silva');
  assert.equal(legacy.displayName, null);
  assert.equal(legacy.name, 'João da Silva');
  const shortLegacy = await db.prisma.athlete.findUniqueOrThrow({ where: { id: 'legacy-athlete-v072-short' } });
  assert.equal(shortLegacy.fullName, 'A');
  const longLegacy = await db.prisma.athlete.findUniqueOrThrow({ where: { id: 'legacy-athlete-v072-long' } });
  assert.equal(longLegacy.fullName, 'x'.repeat(121));
});

test('new clients can set full and display names while the legacy alias follows display name', async () => {
  const athlete = await db.prisma.athlete.create({
    data: { id: 'athlete-v072-display', name: 'Maria José Silva', fullName: 'Maria José Silva', displayName: 'Mimi' },
  });
  assert.equal(athlete.fullName, 'Maria José Silva');
  assert.equal(athlete.displayName, 'Mimi');
  assert.equal(athlete.name, 'Mimi');
});

test('legacy name-only updates remain compatible and clear a stale display name', async () => {
  await db.client.query('UPDATE "Athlete" SET "name"=$1 WHERE "id"=$2', ['João Silva','legacy-athlete-v072']);
  const athlete = await db.prisma.athlete.findUniqueOrThrow({ where: { id: 'legacy-athlete-v072' } });
  assert.equal(athlete.fullName, 'João Silva');
  assert.equal(athlete.displayName, null);
  assert.equal(athlete.name, 'João Silva');
});

test('changing display name updates the compatibility alias without changing official identity', async () => {
  const athlete = await db.prisma.athlete.update({
    where: { id: 'athlete-v072-display' },
    data: { displayName: 'Maria' },
  });
  assert.equal(athlete.fullName, 'Maria José Silva');
  assert.equal(athlete.displayName, 'Maria');
  assert.equal(athlete.name, 'Maria');
});

test('invalid names are rejected by the database constraints', async () => {
  await assert.rejects(
    db.client.query('UPDATE "Athlete" SET "fullName"=$1 WHERE "id"=$2', [' ','athlete-v072-display']),
  );
  await assert.rejects(
    db.client.query('UPDATE "Athlete" SET "displayName"=repeat($1,121) WHERE "id"=$2', ['x','athlete-v072-display']),
  );
});
