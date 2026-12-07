import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createTestDatabase } from '../helpers/test-database';
import { writeSportsAudit } from '../../lib/sports-audit';

let db: Awaited<ReturnType<typeof createTestDatabase>>;

before(async () => {
  db = await createTestDatabase();
});

after(async () => {
  await db?.close();
});

test('v1.0 records destructive sports operations for every audited entity type', async () => {
  const club = await db.prisma.club.create({
    data: { slug: 'v100-audit-club', name: 'Clube Auditoria v1.0' },
  });
  const entityTypes = ['TEAM', 'SPORTS_SEASON', 'PLANNING_CYCLE', 'TECHNICAL_CALENDAR_EVENT', 'TRAINING_SESSION'];

  await db.prisma.$transaction(async tx => {
    for (const entityType of entityTypes) {
      await writeSportsAudit(tx, {
        clubId: club.id,
        actorId: 'test-admin',
        entityType,
        entityId: `entity-${entityType.toLowerCase()}`,
        action: 'DELETED',
        before: { id: `entity-${entityType.toLowerCase()}`, name: 'Registo sintético' },
        metadata: { source: 'v1.0 integration test', dependencies: {} },
      });
    }
  });

  const entries = await db.prisma.sportsAuditLog.findMany({
    where: { clubId: club.id },
    orderBy: { entityType: 'asc' },
  });
  assert.deepEqual(entries.map(entry => entry.entityType), [...entityTypes].sort());
  assert.ok(entries.every(entry => entry.actorId === 'test-admin' && entry.action === 'DELETED'));
});

test('v1.0 rolls back the destructive operation if its audit record cannot be written', async () => {
  const club = await db.prisma.club.create({
    data: { slug: 'v100-audit-rollback', name: 'Clube Rollback v1.0' },
  });
  const event = await db.prisma.technicalCalendarEvent.create({
    data: {
      clubId: club.id,
      title: 'Evento de teste',
      kind: 'MEETING',
      startsAt: new Date('2026-12-07T10:00:00.000Z'),
      endsAt: new Date('2026-12-07T11:00:00.000Z'),
    },
  });
  const beforeCount = await db.prisma.sportsAuditLog.count();

  await assert.rejects(db.prisma.$transaction(async tx => {
    await tx.technicalCalendarEvent.delete({ where: { id: event.id } });
    await writeSportsAudit(tx, {
      clubId: club.id,
      actorId: 'missing-audit-actor',
      entityType: 'TECHNICAL_CALENDAR_EVENT',
      entityId: event.id,
      action: 'DELETED',
      before: event,
    });
  }));

  assert.ok(await db.prisma.technicalCalendarEvent.findUnique({ where: { id: event.id } }));
  assert.equal(await db.prisma.sportsAuditLog.count(), beforeCount);
});


test('v1.0 rolls back training deletion when its audit record cannot be written', async () => {
  const training = await db.prisma.trainingSession.create({
    data: {
      teamId: 'team-a',
      startsAt: new Date('2026-12-17T17:00:00.000Z'),
      durationMinutes: 90,
      location: 'Campo QA',
    },
  });
  const beforeCount = await db.prisma.sportsAuditLog.count();

  await assert.rejects(db.prisma.$transaction(async tx => {
    const current = await tx.trainingSession.findUniqueOrThrow({ where: { id: training.id } });
    await tx.trainingSession.delete({ where: { id: training.id } });
    await writeSportsAudit(tx, {
      clubId: current.clubId,
      actorId: 'missing-audit-actor',
      entityType: 'TRAINING_SESSION',
      entityId: training.id,
      action: 'DELETED',
      before: current,
      metadata: { attendanceCount: 0 },
    });
  }));

  assert.ok(await db.prisma.trainingSession.findUnique({ where: { id: training.id } }));
  assert.equal(await db.prisma.sportsAuditLog.count(), beforeCount);
});
