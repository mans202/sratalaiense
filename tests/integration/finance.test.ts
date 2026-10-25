import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createTestDatabase } from '../helpers/test-database';
let recordFinancePayment: typeof import('../../lib/finance-payment').recordFinancePayment;

let db: Awaited<ReturnType<typeof createTestDatabase>>;
before(async () => { db = await createTestDatabase(); recordFinancePayment = (await import('../../lib/finance-payment')).recordFinancePayment; });
after(async () => { await db?.close(); });
beforeEach(async () => {
  await db.client.query('TRUNCATE "FinanceReconciliationEvent"');
  await db.prisma.financePayment.deleteMany();
  await db.prisma.financeCharge.deleteMany();
});
async function charge(amountCents = 1000) {
  return db.prisma.financeCharge.create({
    data: { athleteId: 'athlete-a', description: 'Quota de teste', amountCents, dueAt: new Date('2026-11-15T12:00:00Z') },
  });
}
function payment(chargeId: string, key: string, amountCents: number) {
  return recordFinancePayment({
    chargeId, amountCents, method: 'BANK_TRANSFER', reference: null,
    paidAt: new Date('2026-10-25T10:00:00Z'), recordedById: 'test-admin', idempotencyKey: key,
  });
}

test('additive finance migration creates empty tables without changing existing athlete records', async () => {
  assert.equal(await db.prisma.financeCharge.count(), 0);
  assert.equal(await db.prisma.financePayment.count(), 0);
  assert.equal((await db.prisma.athlete.findUniqueOrThrow({ where: { id: 'athlete-a' } })).name, 'Atleta Sintético A');
});
test('partial then full payment updates charge state and preserves exact cents', async () => {
  const c = await charge();
  const first = await payment(c.id, 'payment-partial-123', 400);
  assert.ok('payment' in first && !first.replayed);
  assert.equal((await db.prisma.financeCharge.findUniqueOrThrow({ where: { id: c.id } })).status, 'PARTIALLY_PAID');
  const second = await payment(c.id, 'payment-final-123', 600);
  assert.ok('payment' in second && !second.replayed);
  assert.equal((await db.prisma.financeCharge.findUniqueOrThrow({ where: { id: c.id } })).status, 'PAID');
  assert.equal((await db.prisma.financePayment.aggregate({ where: { chargeId: c.id }, _sum: { amountCents: true } }))._sum.amountCents, 1000);
});
test('idempotent replay returns same payment without doubling balance', async () => {
  const c = await charge();
  const first = await payment(c.id, 'payment-replay-123', 400);
  const second = await payment(c.id, 'payment-replay-123', 400);
  assert.ok('payment' in first && 'payment' in second);
  if ('payment' in first && 'payment' in second && first.payment && second.payment) {
    assert.equal(first.payment.id, second.payment.id);
    assert.equal(second.replayed, true);
  }
  assert.equal(await db.prisma.financePayment.count(), 1);
  const conflict = await payment(c.id, 'payment-replay-123', 500);
  assert.ok('error' in conflict && conflict.status === 409);
});
test('simultaneous payments cannot overpay the same charge', async () => {
  const c = await charge();
  const results = await Promise.all([
    payment(c.id, 'payment-concurrent-a', 600),
    payment(c.id, 'payment-concurrent-b', 600),
  ]);
  assert.equal(results.filter(r => 'payment' in r).length, 1);
  assert.equal(results.filter(r => 'error' in r && r.status === 409).length, 1);
  assert.equal((await db.prisma.financePayment.aggregate({ where: { chargeId: c.id }, _sum: { amountCents: true } }))._sum.amountCents, 600);
});
test('cancelled charges cannot receive new payments', async () => {
  const c = await charge();
  await db.prisma.financeCharge.update({ where: { id: c.id }, data: { status: 'CANCELLED' } });
  const result = await payment(c.id, 'payment-cancelled-123', 200);
  assert.ok('error' in result && result.status === 409);
  assert.equal(await db.prisma.financePayment.count(), 0);
});
