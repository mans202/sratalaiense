import test from 'node:test';
import assert from 'node:assert/strict';
import { monthState, seasonMonths, duePeriods, PAYMENT_DETAILS } from '../lib/finance-recurrence';
import { canManageFinance, canSubmitFinanceReceipt, canValidateFinancePayment, countsTowardsPaidBalance } from '../lib/finance-policy';

test('future months are pending, current and past months are open', () => {
  const now = new Date('2026-10-25T12:00:00Z');
  assert.equal(monthState('2026-11', 0, 2500, now), 'PENDING');
  assert.equal(monthState('2026-10', 0, 2500, now), 'OPEN');
  assert.equal(monthState('2026-09', 0, 2500, now), 'OPEN');
  assert.equal(monthState('2026-11', 2500, 2500, now), 'PAID');
  assert.equal(monthState('2026-10', 500, 2500, now), 'PARTIALLY_PAID');
});
test('season generates all months without extending beyond end', () => {
  const months = seasonMonths('2026-09', '2027-06');
  assert.equal(months.length, 10);
  assert.equal(months[0], '2026-09');
  assert.equal(months.at(-1), '2027-06');
  assert.throws(() => seasonMonths('2027-06', '2026-09'));
  assert.throws(() => seasonMonths('2026-01', '2029-01'));
});
test('administrative has coordinator-equivalent finance permissions', () => {
  for (const role of ['ADMIN', 'COORDINATOR', 'ADMINISTRATIVE']) {
    assert.equal(canManageFinance(role), true);
    assert.equal(canValidateFinancePayment(role), true);
  }
  assert.equal(canSubmitFinanceReceipt('GUARDIAN'), true);
  assert.equal(canManageFinance('GUARDIAN'), false);
  assert.equal(canValidateFinancePayment('COACH'), false);
  assert.equal(countsTowardsPaidBalance('PENDING'), false);
  assert.equal(countsTowardsPaidBalance('REJECTED'), false);
  assert.equal(countsTowardsPaidBalance('CONFIRMED'), true);
  assert.equal(PAYMENT_DETAILS.dueDay, 8);
});

test('activation cutoff advances at the UTC month boundary', () => {
  assert.equal(duePeriods(new Date('2026-10-31T23:59:59Z')), '2026-10');
  assert.equal(duePeriods(new Date('2026-11-01T00:00:00Z')), '2026-11');
  assert.throws(() => duePeriods(new Date(NaN)));
});
