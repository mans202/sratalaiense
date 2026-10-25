import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeBankReference, reconciliationInputValid } from '../lib/finance-reconciliation';
import { canManageFinance } from '../lib/finance-policy';

test('bank references normalise whitespace and case', () => {
  assert.equal(normalizeBankReference('  ab12   345678  '), 'AB12 345678');
});
test('reconciliation requires a bank reference and exact positive cents', () => {
  assert.equal(reconciliationInputValid({ paymentId: 'payment_1234', bankReference: 'PT500000001', amountCents: 2500 }), true);
  for (const invalid of [
    { paymentId: 'x', bankReference: 'PT500000001', amountCents: 2500 },
    { paymentId: 'payment_1234', bankReference: '=HYPERLINK()', amountCents: 2500 },
    { paymentId: 'payment_1234', bankReference: 'AB', amountCents: 2500 },
    { paymentId: 'payment_1234', bankReference: 'PT500000001', amountCents: -1 },
    { paymentId: 'payment_1234', bankReference: 'PT500000001', amountCents: 25.1 },
  ]) assert.equal(reconciliationInputValid(invalid), false);
});
test('only finance managers can reconcile transfers', () => {
  for (const role of ['ADMIN', 'COORDINATOR', 'ADMINISTRATIVE']) assert.equal(canManageFinance(role), true);
  for (const role of ['GUARDIAN', 'COACH']) assert.equal(canManageFinance(role), false);
});
