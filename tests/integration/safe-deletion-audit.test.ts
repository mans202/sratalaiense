import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createTestDatabase } from '../helpers/test-database';

let db: Awaited<ReturnType<typeof createTestDatabase>>;
before(async () => { db = await createTestDatabase(); });
after(async () => { await db?.close(); });

test('safe deletion audit records actor, target and dependency summary', async () => {
  await db.prisma.user.create({ data: {
    id: 'safe-delete-actor', email: 'safe-delete@example.invalid', name: 'QA Super Admin', role: 'SUPER_ADMIN',
  } });
  const audit = await db.prisma.safeDeletionAudit.create({ data: {
    actorId: 'safe-delete-actor',
    targetKind: 'opponent-club',
    targetId: 'opponent-qa',
    targetLabel: 'Adversário QA',
    clubId: null,
    dependencies: [{ label: 'Jogos associados', count: 3, action: 'preserve' }],
  } });
  assert.equal(audit.actorId, 'safe-delete-actor');
  assert.equal(audit.targetKind, 'opponent-club');
  assert.equal(audit.targetLabel, 'Adversário QA');
  assert.deepEqual(audit.dependencies, [{ label: 'Jogos associados', count: 3, action: 'preserve' }]);
});

test('safe deletion audit prevents deleting the actor account and losing the audit trail', async () => {
  await db.prisma.user.create({ data: {
    id: 'safe-delete-retained-actor', email: 'safe-delete-retained@example.invalid', name: 'QA Auditor', role: 'SUPER_ADMIN',
  } });
  await db.prisma.safeDeletionAudit.create({ data: {
    actorId: 'safe-delete-retained-actor', targetKind: 'exercise', targetId: 'exercise-qa',
    targetLabel: 'Exercício QA', dependencies: [],
  } });
  await assert.rejects(db.prisma.user.delete({ where: { id: 'safe-delete-retained-actor' } }));
  assert.equal(await db.prisma.safeDeletionAudit.count({ where: { actorId: 'safe-delete-retained-actor' } }), 1);
});
