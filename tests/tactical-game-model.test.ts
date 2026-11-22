import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyTacticalPrinciples, tacticalPrinciples, validateTacticalGameModel } from '../lib/tactical-game-model';

test('provides the six required game principles independently', () => {
  const principles = emptyTacticalPrinciples();
  assert.equal(tacticalPrinciples.length, 6);
  assert.deepEqual(Object.keys(principles), tacticalPrinciples.map(item => item.key));
  assert.ok(tacticalPrinciples.every(({ key }) => principles[key].drawing !== null));
});

test('validates model name and all principle content', () => {
  const principles = emptyTacticalPrinciples();
  assert.equal(validateTacticalGameModel({ name: 'Modelo 4-3-3', principles }), null);
  assert.match(validateTacticalGameModel({ name: ' ', principles }) || '', /nome/);
  const incomplete = { ...principles } as Record<string, unknown>;
  delete incomplete.offensiveSetPieces;
  assert.match(validateTacticalGameModel({ name: 'Modelo', principles: incomplete }) || '', /princípio/);
  assert.match(validateTacticalGameModel({ name: 'Modelo', principles: { ...principles, defensiveTransition: { ...principles.defensiveTransition, description: 4 } } }) || '', /Descrição/);
});
