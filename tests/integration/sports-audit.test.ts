import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createTestDatabase } from '../helpers/test-database';

let db: Awaited<ReturnType<typeof createTestDatabase>>;

before(async () => {
  db = await createTestDatabase();
});

after(async () => {
  await db?.close();
});

test('v0.55 sports audit records cannot be updated or deleted', async () => {
  const entry = await db.prisma.sportsAuditLog.create({
    data: {
      actorId: 'test-admin',
      entityType: 'ATHLETE',
      entityId: 'athlete-a',
      action: 'DEACTIVATED',
      before: { isActive: true },
      after: { isActive: false },
    },
  });

  await assert.rejects(
    db.prisma.sportsAuditLog.update({
      where: { id: entry.id },
      data: { action: 'ALTERED' },
    }),
    /Sports audit log is append-only/,
  );
  await assert.rejects(
    db.prisma.sportsAuditLog.delete({ where: { id: entry.id } }),
    /Sports audit log is append-only/,
  );
  assert.equal(await db.prisma.sportsAuditLog.count(), 1);
});
