import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createTestDatabase } from '../helpers/test-database';
import { activateMonthlyCharges } from '../../lib/finance-monthly-activation';

let db: Awaited<ReturnType<typeof createTestDatabase>>;
before(async () => { db = await createTestDatabase(); });
after(async () => { await db?.close(); });
beforeEach(async () => {
  await db.client.query('TRUNCATE "FinanceReconciliationEvent"');
  await db.prisma.financePayment.deleteMany();
  await db.prisma.financeCharge.deleteMany();
  await db.prisma.financeRecurrence.deleteMany();
});

test('month activation changes only due pending recurring charges and is idempotent', async () => {
  const recurrence = await db.prisma.financeRecurrence.create({
    data: { athleteId: 'athlete-a', description: 'Quota', amountCents: 2500,
      season: '2026/27', startsOn: new Date('2026-09-01T00:00:00Z'),
      endsOn: new Date('2027-06-01T00:00:00Z') },
  });
  const base = { athleteId: 'athlete-a', amountCents: 2500, dueAt: new Date('2026-10-08T12:00:00Z'), recurrenceId: recurrence.id };
  const due = await db.prisma.financeCharge.create({ data: { ...base, description: 'Outubro', period: '2026-10', status: 'PENDING' } });
  const future = await db.prisma.financeCharge.create({ data: { ...base, description: 'Novembro', period: '2026-11', status: 'PENDING' } });
  const paid = await db.prisma.financeCharge.create({ data: { ...base, description: 'Setembro', period: '2026-09', status: 'PAID' } });
  const manual = await db.prisma.financeCharge.create({ data: { athleteId: 'athlete-a', description: 'Manual', amountCents: 2500, dueAt: base.dueAt, status: 'PENDING' } });
  assert.deepEqual(await activateMonthlyCharges(new Date('2026-10-25T12:00:00Z')), { updated: 1, through: '2026-10' });
  assert.equal((await db.prisma.financeCharge.findUniqueOrThrow({ where: { id: due.id } })).status, 'OPEN');
  assert.equal((await db.prisma.financeCharge.findUniqueOrThrow({ where: { id: future.id } })).status, 'PENDING');
  assert.equal((await db.prisma.financeCharge.findUniqueOrThrow({ where: { id: paid.id } })).status, 'PAID');
  assert.equal((await db.prisma.financeCharge.findUniqueOrThrow({ where: { id: manual.id } })).status, 'PENDING');
  assert.equal((await activateMonthlyCharges(new Date('2026-10-25T12:00:00Z'))).updated, 0);
  assert.equal((await activateMonthlyCharges(new Date('2026-11-01T00:00:00Z'))).updated, 1);
});
