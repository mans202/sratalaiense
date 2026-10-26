import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canManageFinance, canViewAthleteFinance, canSubmitFinanceReceipt } from '../lib/finance-policy';

test('guardian can view linked athlete but not unrelated athlete', () => {
  assert.equal(canViewAthleteFinance('GUARDIAN', ['athlete-1'], 'athlete-1'), true);
  assert.equal(canViewAthleteFinance('GUARDIAN', ['athlete-1'], 'athlete-2'), false);
  assert.equal(canManageFinance('GUARDIAN'), false);
  assert.equal(canSubmitFinanceReceipt('GUARDIAN'), true);
});

test('coach cannot view or manage financial data', () => {
  assert.equal(canViewAthleteFinance('COACH', ['athlete-1'], 'athlete-1'), false);
  assert.equal(canManageFinance('COACH'), false);
});

test('management roles can view and manage finance', () => {
  for (const role of ['ADMIN', 'COORDINATOR', 'ADMINISTRATIVE']) {
    assert.equal(canManageFinance(role), true);
    assert.equal(canViewAthleteFinance(role, [], 'athlete-1'), true);
  }
});
