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

test('v1.0 stores audit records for destructive and access-management entity types', async () => {
  const club = await db.prisma.club.create({
    data: { slug: 'v100-audit-club', name: 'Clube Auditoria v1.0' },
  });
  const entityTypes = ['TEAM', 'SPORTS_SEASON', 'PLANNING_CYCLE', 'TECHNICAL_CALENDAR_EVENT', 'ATHLETE', 'USER', 'TEAM_MEMBERSHIP', 'COACH_ASSIGNMENT', 'TRAINING_SESSION', 'TRAINING_ATTENDANCE', 'MATCH', 'MATCH_STRATEGY', 'MATCH_REPORT', 'MATCH_LIFECYCLE', 'COMPETITION', 'COMPETITION_ROUND', 'ATHLETE_DOCUMENT', 'FINANCE_CHARGE', 'FINANCE_PAYMENT', 'STAFF_PAYMENT', 'FINANCE_RECURRENCE', 'FINANCE_MONTH_ACTIVATION', 'OPPONENT_CLUB', 'ANNOUNCEMENT'];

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
