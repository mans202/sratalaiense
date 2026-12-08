import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

const source = (path: string) => readFileSync(join(process.cwd(), path), 'utf8');

const auditedRoutes: Array<{ path: string; actions: string[] }> = [
  { path: 'app/api/admin/athletes/route.ts', actions: ["entityType:'ATHLETE'", "action:'CREATED'", "action:'UPDATED'"] },
  { path: 'app/api/admin/teams/route.ts', actions: ["entityType:'TEAM'", "action:'CREATED'", "action:'UPDATED'"] },
  { path: 'app/api/admin/users/route.ts', actions: ["entityType: 'USER'", "action: 'CREATED'", "action: 'INVITATION_FAILED'"] },
  { path: 'app/api/admin/users/[id]/route.ts', actions: ["entityType: 'USER'", "action: 'UPDATED'"] },
  { path: 'app/api/opponent-clubs/route.ts', actions: ["entityType:'OPPONENT_CLUB'", "action:'CREATED'", "action:'UPDATED'"] },
  { path: 'lib/announcement-service.ts', actions: ['entityType: "ANNOUNCEMENT"', '"CREATED"', '"PUBLISHED"', '"UPDATED"', '"ARCHIVED"', '"RESTORED"'] },
  { path: 'app/api/announcements/[id]/route.ts', actions: ["entityType: 'ANNOUNCEMENT'", "action: 'EMAIL_RETRY_REQUESTED'"] },
  { path: 'app/api/admin/planning/route.ts', actions: ["entityType: 'PLANNING_CYCLE'", "action: 'CREATED'", "action: 'UPDATED'", "action: 'DELETED'"] },
  { path: 'app/api/trainings/route.ts', actions: ["entityType:'TRAINING_SESSION'", "entityType:'TRAINING_ATTENDANCE'", "action:'CREATED'", "action:'UPDATED'", "action:'DELETED'", "action:'DELETE_BLOCKED'"] },
  { path: 'app/api/matches/route.ts', actions: ["entityType:'MATCH'", "entityType:'MATCH_STRATEGY'", "entityType:'MATCH_REPORT'", "action:'CREATED'", "action:'UPDATED'"] },
  { path: 'app/api/competitions/route.ts', actions: ["entityType: 'COMPETITION'", "entityType: 'COMPETITION_ROUND'", "action: 'CREATED'", "action: 'UPDATED'", "action: 'DELETED'"] },
  { path: 'app/api/family/documents/route.ts', actions: ["entityType: 'ATHLETE_DOCUMENT'", "'REQUIREMENT_CREATED'", "'FILE_UPLOADED'", "action: 'REVIEWED'"] },
  { path: 'app/api/finance/route.ts', actions: ["entityType: 'FINANCE_CHARGE'", "action: 'CREATED'"] },
  { path: 'app/api/finance/staff-payments/route.ts', actions: ["entityType: 'STAFF_PAYMENT'", "action: 'CREATED'"] },
  { path: 'app/api/finance/recurrences/route.ts', actions: ["entityType: 'FINANCE_RECURRENCE'", "action: 'CREATED'"] },
  { path: 'app/api/finance/submissions/route.ts', actions: ["entityType: 'FINANCE_PAYMENT'", "action: 'SUBMITTED'"] },
  { path: 'app/api/finance/validations/route.ts', actions: ["entityType: 'FINANCE_PAYMENT'", "action: 'VALIDATED'"] },
  { path: 'app/api/finance/reconciliation/route.ts', actions: ["entityType: 'FINANCE_PAYMENT'", "action: 'RECONCILED'"] },
  { path: 'app/api/finance/receipts/route.ts', actions: ["entityType: 'FINANCE_PAYMENT'", "action: 'RECEIPT_UPLOADED'"] },
  { path: 'lib/finance-monthly-activation.ts', actions: ["entityType: 'FINANCE_MONTH_ACTIVATION'", "action: 'EXECUTED'"] },
];

for (const contract of auditedRoutes) {
  test(contract.path + ' records operational audit events', () => {
    const text = source(contract.path);
    assert.match(text, /writeSportsAudit/);
    assert.match(text, /\$transaction/);
    for (const action of contract.actions) assert.ok(text.includes(action), 'Missing audit marker: ' + action);
  });
}

test('training deletion preserves attendance and records blocked attempts', () => {
  const text = source('app/api/trainings/route.ts');
  assert.match(text, /attendanceCount\s*>\s*0/);
  assert.match(text, /status:'IN_USE'/);
  assert.match(text, /action:'DELETE_BLOCKED'/);
  assert.match(text, /preservar o histórico/);
});

test('blob uploads roll back database state and remove the new blob on audit failure', () => {
  const familyDocs = source('app/api/family/documents/route.ts');
  const financeReceipts = source('app/api/finance/receipts/route.ts');
  const financeSubmissions = source('app/api/finance/submissions/route.ts');
  for (const text of [familyDocs, financeReceipts, financeSubmissions]) {
    assert.match(text, /prisma\.\$transaction/);
    assert.match(text, /writeSportsAudit/);
    assert.match(text, /del\(blob\.pathname/);
  }
});
