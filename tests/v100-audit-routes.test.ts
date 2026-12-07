import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const routes = [
  'app/api/admin/athletes/route.ts',
  'app/api/admin/assignments/route.ts',
  'app/api/admin/users/[id]/route.ts',
  'app/api/admin/access/route.ts',
];

test('v1.0 critical access and destructive routes persist audit records', () => {
  for (const path of routes) {
    const source = readFileSync(path, 'utf8');
    assert.match(source, /writeSportsAudit/, path + ' must write an audit record');
    assert.match(source, /prisma\.\$transaction/, path + ' must use a database transaction');
  }
});

test('v1.0 assignment mutations audit both coach and athlete membership changes', () => {
  const source = readFileSync('app/api/admin/assignments/route.ts', 'utf8');
  assert.match(source, /entityType:\s*'COACH_ASSIGNMENT'/);
  assert.match(source, /entityType:\s*'TEAM_MEMBERSHIP'/);
  assert.match(source, /action:\s*remove\s*\?\s*'REMOVED'\s*:\s*'ASSIGNED'/);
});

test('v1.0 user administration records role, active-state and club-scope changes without storing PII snapshots', () => {
  const source = readFileSync('app/api/admin/users/[id]/route.ts', 'utf8');
  assert.match(source, /entityType:\s*'USER'/);
  assert.match(source, /changedFields:\s*keys/);
  assert.match(source, /clubAssociationChanged/);
  assert.doesNotMatch(source, /before:\s*target\s*,\s*after:\s*updated/);
});
