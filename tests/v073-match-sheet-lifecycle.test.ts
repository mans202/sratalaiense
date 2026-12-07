import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { canManageMatchArchive, canReopenMatchSheet, validateMatchLifecycleAction } from '../lib/match-sheet-policy';
import { defaultPermission, effectivePermission } from '../lib/club-permissions';

test('closing and reopening a match sheet do not require an operation reason', () => {
  assert.equal(validateMatchLifecycleAction({ action: 'closeSheet', sheetStatus: 'OPEN', archivedAt: null, role: 'COACH', reason: undefined }), null);
  assert.equal(validateMatchLifecycleAction({ action: 'reopenSheet', sheetStatus: 'CLOSED', archivedAt: null, role: 'COACH', reason: '' }), null);
});

test('coaches can reopen and archive matches within their assigned team', () => {
  assert.equal(canReopenMatchSheet('COACH'), true);
  assert.equal(canManageMatchArchive('COACH'), true);
  assert.equal(defaultPermission('COACH', 'MATCHES', 'DELETE'), false);
  assert.equal(effectivePermission('COACH', 'MATCHES', 'DELETE', true), false);
  assert.equal(defaultPermission('GUARDIAN', 'MATCHES', 'DELETE'), false);
});

test('coaches can manage training and planning lifecycle actions without club administration', () => {
  for (const area of ['TRAINING', 'PLANNING'] as const) {
    assert.equal(defaultPermission('COACH', area, 'CREATE'), true);
    assert.equal(defaultPermission('COACH', area, 'UPDATE'), true);
    assert.equal(defaultPermission('COACH', area, 'DELETE'), true);
  }
  assert.equal(defaultPermission('COACH', 'USERS', 'MANAGE'), false);
  assert.equal(defaultPermission('COACH', 'CLUB_SETTINGS', 'UPDATE'), false);
  for (const area of ['TRAINING', 'PLANNING'] as const) {
    for (const action of ['VIEW', 'CREATE', 'UPDATE', 'DELETE'] as const) {
      assert.equal(effectivePermission('COACH', area, action, false), true);
    }
  }
  assert.equal(effectivePermission('COACH', 'MATCHES', 'VIEW', false), true);
  assert.equal(effectivePermission('COACH', 'MATCHES', 'DELETE', false), false);
  assert.equal(effectivePermission('GUARDIAN', 'MATCHES', 'VIEW', true), false);
});

test('match statistics only include completed, closed, non-archived match sheets', () => {
  const source = readFileSync('app/api/match-stats/route.ts', 'utf8');
  const athleteHistory = readFileSync('app/api/athlete-history/route.ts', 'utf8');
  const trainingSummary = readFileSync('app/api/athletes/[id]/training-summary/route.ts', 'utf8');
  const dashboard = readFileSync('app/api/dashboard/route.ts', 'utf8');
  assert.match(source, /status:'COMPLETED',sheetStatus:'CLOSED',archivedAt:null/);
  assert.match(athleteHistory, /sheetStatus: 'CLOSED',[\s\S]*archivedAt: null/);
  assert.match(trainingSummary, /sheetStatus: 'CLOSED', archivedAt: null/);
  assert.match(dashboard, /status: 'COMPLETED', sheetStatus: 'CLOSED', archivedAt: null/);
  assert.match(dashboard, /archivedAt: null, OR: \[\{ status: \{ not: 'COMPLETED' \} \}, \{ status: 'COMPLETED', sheetStatus: 'CLOSED' \}\]/);
});

test('coach planning and training screens expose the existing create, edit and delete workflows', () => {
  const planning = readFileSync('app/admin/desporto/planeamento/page.tsx', 'utf8');
  const training = readFileSync('app/treinos/page.tsx', 'utf8');
  assert.match(planning, /removeCycle/);
  assert.match(planning, /method: 'DELETE'/);
  assert.match(training, /Data e hora<input required type="datetime-local"/);
  assert.match(training, /Objetivos<textarea/);
  assert.match(training, /Eliminar treino/);
});
