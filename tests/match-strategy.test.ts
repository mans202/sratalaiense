import test from 'node:test';
import assert from 'node:assert/strict';
import { moveStrategyPosition, validateMatchStrategy, type MatchStrategy } from '../lib/match-strategy';

function validStrategy(): MatchStrategy {
  return {
    tacticalGameModelId: 'model-1',
    formation: '4-3-3',
    notes: 'Pressão alta após perda',
    calledUpAthleteIds: ['athlete-1'],
    startingAthleteIds: ['athlete-1'],
    principles: {
      offensiveOrganization: 'Criar largura',
      defensiveTransition: 'Reagir à perda',
      defensiveOrganization: 'Fechar o corredor central',
      offensiveTransition: 'Progredir rapidamente',
      offensiveSetPieces: 'Atacar primeiro poste',
      defensiveSetPieces: 'Defender zona',
    },
    positions: [{ athleteId: 'athlete-1', x: 50, y: 75 }],
    drawings: [],
  };
}

test('accepts a complete pre-match strategy with six principles and player positions', () => {
  assert.equal(validateMatchStrategy(validStrategy()), null);
});

test('rejects malformed strategy, unsupported formation and oversized notes', () => {
  assert.match(validateMatchStrategy(null) || '', /Estratégia inválida/);
  assert.match(validateMatchStrategy({ ...validStrategy(), formation: '1-9-0' }) || '', /Sistema tático/);
  assert.match(validateMatchStrategy({ ...validStrategy(), notes: 'x'.repeat(3001) }) || '', /notas/);
});

test('requires all six principle fields and valid unique player coordinates', () => {
  const strategy = validStrategy();
  const incomplete = { ...strategy, principles: { ...strategy.principles, defensiveSetPieces: undefined } };
  assert.match(validateMatchStrategy(incomplete) || '', /princípio/);
  assert.match(validateMatchStrategy({ ...strategy, positions: [{ athleteId: 'a', x: 101, y: 50 }] }) || '', /Coordenadas/);
  assert.match(validateMatchStrategy({ ...strategy, positions: [{ athleteId: 'athlete-1', x: 50, y: 50 }, { athleteId: 'athlete-1', x: 20, y: 20 }] }) || '', /duplicado/);
  assert.match(validateMatchStrategy({ ...strategy, startingAthleteIds: ['not-called-up'] }) || '', /titulares/);
  assert.match(validateMatchStrategy({ ...strategy, calledUpAthleteIds: Array.from({ length: 12 }, (_, index) => 'p' + index), startingAthleteIds: Array.from({ length: 12 }, (_, index) => 'p' + index), positions: [] }) || '', /exceder 11/);
  assert.match(validateMatchStrategy({ ...strategy, positions: [{ athleteId: 'not-called-up', x: 50, y: 50 }] }) || '', /convocados/);
  assert.match(validateMatchStrategy({ ...strategy, drawings: [{ kind: 'arrow', x1: 0, y1: 0, x2: 101, y2: 50, label: '' }] }) || '', /Coordenadas do desenho/);
});

test('enforces F7 and F5 limits when validating planned starters', () => {
  const strategy = validStrategy();
  const seven = { ...strategy, calledUpAthleteIds: Array.from({ length: 8 }, (_, index) => 'p' + index), startingAthleteIds: Array.from({ length: 8 }, (_, index) => 'p' + index), positions: [] };
  assert.match(validateMatchStrategy(seven, 7) || '', /exceder 7/);
  const five = { ...strategy, calledUpAthleteIds: Array.from({ length: 6 }, (_, index) => 'p' + index), startingAthleteIds: Array.from({ length: 6 }, (_, index) => 'p' + index), positions: [] };
  assert.match(validateMatchStrategy(five, 5) || '', /exceder 5/);
  assert.equal(validateMatchStrategy({ ...five, calledUpAthleteIds: five.calledUpAthleteIds.slice(0, 5), startingAthleteIds: five.startingAthleteIds.slice(0, 5) }, 5), null);
});

test('moves a player position, clamps pitch boundaries and replaces the old coordinate', () => {
  const moved = moveStrategyPosition([{ athleteId: 'a', x: 10, y: 20 }, { athleteId: 'b', x: 30, y: 40 }], 'a', 120, -5);
  assert.deepEqual(moved, [{ athleteId: 'b', x: 30, y: 40 }, { athleteId: 'a', x: 100, y: 0 }]);
});

test('validates opponent ball markers and keeps old strategies compatible', () => {
  const strategy = validStrategy();
  assert.equal(validateMatchStrategy(strategy), null);
  assert.equal(validateMatchStrategy({ ...strategy, opponentPositions: [{ id: 'opponent-1', x: 20, y: 15 }] }), null);
  assert.match(validateMatchStrategy({ ...strategy, opponentPositions: [{ id: 'opponent-1', x: 20, y: 15 }, { id: 'opponent-1', x: 30, y: 25 }] }) || '', /duplicado/);
  assert.match(validateMatchStrategy({ ...strategy, opponentPositions: [{ id: 'opponent-1', x: 101, y: 15 }] }) || '', /Coordenadas adversárias/);
  assert.match(validateMatchStrategy({ ...strategy, opponentPositions: Array.from({ length: 12 }, (_, index) => ({ id: 'opponent-' + index, x: 10, y: 10 })) }) || '', /11/);
});


test('restricts tactical formations to the selected team format', () => {
  const strategy = validStrategy();
  assert.equal(validateMatchStrategy({ ...strategy, formation: '2-3-1' }, 7, 'F7'), null);
  assert.match(validateMatchStrategy(strategy, 7, 'F7') || '', /incompatível/);
  assert.equal(validateMatchStrategy({ ...strategy, formation: '2-2' }, 5, 'F5'), null);
  assert.match(validateMatchStrategy({ ...strategy, formation: '4-3-3' }, 5, 'F5') || '', /incompatível/);
  assert.equal(validateMatchStrategy(strategy, 11, 'F11'), null);
});
