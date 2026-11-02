import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createTestDatabase } from '../helpers/test-database';

let db: Awaited<ReturnType<typeof createTestDatabase>>;
before(async () => { db = await createTestDatabase(); });
after(async () => { await db?.close(); });

test('v0.40 migration keeps legacy trainings and prevents cross-club cycle relationships', async () => {
  const clubA = 'sra-legacy-club';
  const clubB = await db.prisma.club.create({ data: { slug: 'v040-foreign', name: 'Foreign planning club' } });
  const teamA = await db.prisma.team.create({ data: { name: 'Local planning team', season: '2026/2027', clubId: clubA } });
  const teamB = await db.prisma.team.create({ data: { name: 'Foreign team', season: '2026/2027', clubId: clubB.id } });
  const macro = await db.prisma.planningCycle.create({ data: { clubId: clubA, teamId: teamA.id, kind: 'MACRO', name: 'Annual', startsAt: new Date('2026-07-01'), endsAt: new Date('2027-06-30') } });
  const foreign = await db.prisma.planningCycle.create({ data: { clubId: clubB.id, teamId: teamB.id, kind: 'MACRO', name: 'Foreign annual', startsAt: new Date('2026-07-01'), endsAt: new Date('2027-06-30') } });
  await assert.rejects(db.prisma.planningCycle.create({ data: { clubId: clubA, teamId: teamA.id, kind: 'MESO', name: 'Invalid parent', startsAt: new Date('2026-08-01'), endsAt: new Date('2026-09-01'), parentId: foreign.id } }));
  await assert.rejects(db.prisma.planningCycle.create({ data: { clubId: clubB.id, teamId: teamA.id, kind: 'MACRO', name: 'Invalid owner', startsAt: new Date('2026-08-01'), endsAt: new Date('2026-09-01') } }));
  const training = await db.prisma.trainingSession.create({ data: { teamId: teamA.id, clubId: clubA, startsAt: new Date('2026-08-10'), durationMinutes: 90 } });
  await assert.rejects(db.prisma.trainingSession.update({ where: { id: training.id }, data: { planningCycleId: foreign.id } }));
  await db.prisma.trainingSession.update({ where: { id: training.id }, data: { planningCycleId: macro.id } });
  const updated = await db.prisma.trainingSession.findUniqueOrThrow({ where: { id: training.id } });
  assert.equal(updated.planningCycleId, macro.id);
});
