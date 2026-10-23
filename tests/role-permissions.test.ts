import assert from 'node:assert/strict';
import test from 'node:test';
import { canViewAthlete, canViewEvaluation } from '../lib/permissions';

test('administradores e coordenadores consultam atletas', () => {
  assert.equal(canViewAthlete('ADMIN', 'u', [], []), true);
  assert.equal(canViewAthlete('COORDINATOR', 'u', [], []), true);
});
test('treinador precisa de associação', () => {
  assert.equal(canViewAthlete('COACH', 'u', [], ['u']), true);
  assert.equal(canViewAthlete('COACH', 'u', ['u'], []), false);
});
test('encarregado precisa de associação', () => {
  assert.equal(canViewAthlete('GUARDIAN', 'u', ['u'], []), true);
  assert.equal(canViewAthlete('GUARDIAN', 'u', [], ['u']), false);
});
test('avaliações não publicadas são ocultadas aos encarregados', () => {
  assert.equal(canViewEvaluation('GUARDIAN', false), false);
  assert.equal(canViewEvaluation('GUARDIAN', true), true);
  assert.equal(canViewEvaluation('COACH', false), true);
  assert.equal(canViewEvaluation('COORDINATOR', false), true);
  assert.equal(canViewEvaluation('ADMIN', false), true);
});
