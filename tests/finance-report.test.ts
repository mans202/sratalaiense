import test from 'node:test';
import assert from 'node:assert/strict';
import { financeReportRows } from '../lib/finance-report';

test('reconciliation never counts pending proofs as received', () => {
  const report = financeReportRows([{
    id: 'c1', description: 'Mensalidade', period: '2026-10', status: 'OPEN',
    amountCents: 4000, dueAt: new Date('2026-10-08T12:00:00Z'),
    payments: [{ amountCents: 1000, validationStatus: 'CONFIRMED' }, { amountCents: 2000, validationStatus: 'PENDING' }],
  }], new Date('2026-10-25T00:00:00Z'));
  assert.equal(report[0].paidCents, 1000);
  assert.equal(report[0].pendingCents, 2000);
  assert.equal(report[0].outstandingCents, 3000);
  assert.equal(report[0].overdue, true);
});

test('future monthly charges remain pending and are not current debt', () => {
  const rows = financeReportRows([{
    id: 'c2', description: 'Mensalidade', period: '2026-12', status: 'PENDING',
    amountCents: 3000, dueAt: new Date('2026-12-08T12:00:00Z'), payments: [],
  }], new Date('2026-10-25T00:00:00Z'));
  assert.equal(rows[0].futureCents, 3000);
  assert.equal(rows[0].dueCents, 0);
  assert.equal(rows[0].overdue, false);
  assert.match(rows[0].description, /dezembro de 2026/);
});
test('cancelled charges never count as outstanding debt', () => {
  const rows = financeReportRows([{
    id: 'c3', description: 'Quota', period: null, status: 'CANCELLED',
    amountCents: 2000, dueAt: new Date('2026-09-08T12:00:00Z'), payments: [],
  }], new Date('2026-10-25T00:00:00Z'));
  assert.equal(rows[0].dueCents, 0);
  assert.equal(rows[0].overdue, false);
});
