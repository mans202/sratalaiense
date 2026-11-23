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

test('rejects invalid optional metadata, oversized content and malformed drawings', () => {
  const principles = emptyTacticalPrinciples();
  assert.match(validateTacticalGameModel({ name: 'Modelo', season: 'x'.repeat(31), principles }) || '', /Época/);
  assert.match(validateTacticalGameModel({ name: 'Modelo', description: 'x'.repeat(3001), principles }) || '', /Descrição inválida/);
  assert.match(validateTacticalGameModel({ name: 'Modelo', principles: { ...principles, offensiveOrganization: { ...principles.offensiveOrganization, drawing: [] } } }) || '', /Desenho tático/);
  assert.match(validateTacticalGameModel({ name: 'Modelo', principles: { ...principles, offensiveOrganization: { ...principles.offensiveOrganization, coachingPoints: 'x'.repeat(3001) } } }) || '', /Pontos de treino/);
});

test('rejects non-object model payloads and oversized tactical JSON', () => {
  assert.match(validateTacticalGameModel(null) || '', /Modelo inválido/);
  const principles = emptyTacticalPrinciples();
  principles.offensiveOrganization.drawing = { content: 'x'.repeat(121_000) };
  assert.match(validateTacticalGameModel({ name: 'Modelo', principles }) || '', /limite permitido/);
});

test('enforces the model name length boundary', () => {
  const principles = emptyTacticalPrinciples();
  assert.equal(validateTacticalGameModel({ name: 'M'.repeat(120), principles }), null);
  assert.match(validateTacticalGameModel({ name: 'M'.repeat(121), principles }) || '', /nome/);
});
