import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createTestDatabase } from '../helpers/test-database';

let db: Awaited<ReturnType<typeof createTestDatabase>>;
before(async () => { db = await createTestDatabase(); });
after(async () => { await db?.close(); });
beforeEach(async () => {
  await db.client.query('TRUNCATE "FinanceReconciliationEvent"');
  await db.prisma.financePayment.deleteMany();
  await db.prisma.financeCharge.deleteMany();
});

test('isolated v0.25 audit migration is additive and persists a confirmation event', async () => {
  const c = await db.prisma.financeCharge.create({
    data: { athleteId: 'athlete-a', description: 'Quota auditada', amountCents: 2500, dueAt: new Date('2026-10-25') },
  });
  const payment = await db.prisma.financePayment.create({
    data: { chargeId: c.id, amountCents: 2500, method: 'BANK_TRANSFER', paidAt: new Date('2026-10-25'),
      recordedById: 'test-admin', validationStatus: 'PENDING' },
  });
  await db.prisma.$transaction(async tx => {
    await tx.financePayment.update({ where: { id: payment.id }, data: { validationStatus: 'CONFIRMED' } });
    await tx.financeReconciliationEvent.create({ data: {
      paymentId: payment.id, actorId: 'test-admin', bankReference: 'PT5000123456',
      amountCents: 2500, action: 'CONFIRMED',
    } });
  });
  const event = await db.prisma.financeReconciliationEvent.findFirstOrThrow({ where: { paymentId: payment.id } });
  assert.equal(event.actorId, 'test-admin');
  assert.equal(event.amountCents, 2500);
  assert.equal((await db.prisma.financePayment.findUniqueOrThrow({ where: { id: payment.id } })).validationStatus, 'CONFIRMED');
  await assert.rejects(db.prisma.financeReconciliationEvent.update({
    where: { id: event.id }, data: { action: 'REJECTED' },
  }));
  await assert.rejects(db.prisma.financeReconciliationEvent.delete({ where: { id: event.id } }));
  assert.equal(await db.prisma.financeReconciliationEvent.count(), 1);
});

test('audit insert failure rolls back payment confirmation atomically', async () => {
  const c = await db.prisma.financeCharge.create({
    data: { athleteId: 'athlete-a', description: 'Rollback', amountCents: 1000, dueAt: new Date('2026-10-25') },
  });
  const payment = await db.prisma.financePayment.create({
    data: { chargeId: c.id, amountCents: 1000, method: 'BANK_TRANSFER', paidAt: new Date('2026-10-25'),
      recordedById: 'test-admin', validationStatus: 'PENDING' },
  });
  await assert.rejects(db.prisma.$transaction(async tx => {
    await tx.financePayment.update({ where: { id: payment.id }, data: { validationStatus: 'CONFIRMED' } });
    await tx.financeReconciliationEvent.create({ data: {
      paymentId: payment.id, actorId: 'nonexistent-actor', bankReference: 'PT5000123456',
      amountCents: 1000, action: 'CONFIRMED',
    } });
  }));
  assert.equal((await db.prisma.financePayment.findUniqueOrThrow({ where: { id: payment.id } })).validationStatus, 'PENDING');
  assert.equal(await db.prisma.financeReconciliationEvent.count(), 0);
});
