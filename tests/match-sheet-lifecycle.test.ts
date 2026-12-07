import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  canManageMatchArchive,
  canReopenMatchSheet,
  isMatchSheetWritable,
  isOperationalMatchStatus,
  validateMatchLifecycleAction,
} from '../lib/match-sheet-policy';

const api = readFileSync('app/api/matches/route.ts', 'utf8');
const migration = readFileSync('prisma/migrations/20261205220000_v071_match_sheet_lifecycle/migration.sql', 'utf8');
const page = readFileSync('app/jogos/page.tsx', 'utf8');
const history = readFileSync('app/admin/desporto/historico/page.tsx', 'utf8');

test('only an open, non-archived match sheet is writable', () => {
  assert.equal(isMatchSheetWritable('OPEN', null), true);
  assert.equal(isMatchSheetWritable('CLOSED', null), false);
  assert.equal(isMatchSheetWritable('OPEN', new Date()), false);
});

test('reopen and archive actions include coaches while preserving other role boundaries', () => {
  for (const role of ['SUPER_ADMIN', 'CLUB_MANAGER', 'ADMIN', 'COORDINATOR', 'COACH']) {
    assert.equal(canReopenMatchSheet(role), true);
    assert.equal(canManageMatchArchive(role), true);
  }
  for (const role of ['ADMINISTRATIVE', 'GUARDIAN', 'UNKNOWN']) {
    assert.equal(canReopenMatchSheet(role), false);
    assert.equal(canManageMatchArchive(role), false);
  }
});

test('lifecycle transitions do not require a reason and enforce state', () => {
  const base = { sheetStatus: 'OPEN', archivedAt: null, role: 'COORDINATOR', reason: 'Fecho validado' };
  assert.equal(validateMatchLifecycleAction({ ...base, action: 'closeSheet' }), null);
  assert.equal(validateMatchLifecycleAction({ ...base, action: 'closeSheet', reason: '' }), null);
  assert.match(validateMatchLifecycleAction({ ...base, action: 'reopenSheet' }) ?? '', /já está aberta/);
  assert.equal(validateMatchLifecycleAction({ ...base, action: 'reopenSheet', sheetStatus: 'CLOSED' }), null);
  assert.equal(validateMatchLifecycleAction({ ...base, action: 'reopenSheet', role: 'COACH', sheetStatus: 'CLOSED' }), null);
  assert.equal(validateMatchLifecycleAction({ ...base, action: 'archive', role: 'COACH' }), null);
  assert.equal(validateMatchLifecycleAction({ ...base, action: 'archive' }), null);
  assert.equal(validateMatchLifecycleAction({ ...base, action: 'restore', archivedAt: new Date() }), null);
});

test('only scheduled and completed are operational statuses for new or changed matches', () => {
  assert.equal(isOperationalMatchStatus('SCHEDULED'), true);
  assert.equal(isOperationalMatchStatus('COMPLETED'), true);
  assert.equal(isOperationalMatchStatus('POSTPONED'), false);
  assert.equal(isOperationalMatchStatus('CANCELLED'), false);
});

test('matches API and database enforce the closed-sheet boundary', () => {
  assert.match(api, /isMatchSheetWritable/);
  assert.match(api, /closeSheet/);
  assert.match(api, /reopenSheet/);
  assert.match(api, /entityType:'MATCH_LIFECYCLE'/);
  assert.match(migration, /Match_lifecycle_guard/);
  assert.match(migration, /MatchPlayerStat_lifecycle_guard/);
  assert.match(migration, /FOR UPDATE/);
  assert.match(page, /Ficha fechada/);
  assert.doesNotMatch(page, /Motivo da operação \(obrigatório\)/);
  assert.doesNotMatch(page, /<option value="POSTPONED">Adiado<\/option>/);
  assert.doesNotMatch(page, /<option value="CANCELLED">Cancelado<\/option>/);
  assert.match(history, /MATCH_LIFECYCLE/);
  assert.match(history, /Fichas de jogo/);
  assert.match(history, /Jogo eliminado/);
});
