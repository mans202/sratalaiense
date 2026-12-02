import test from 'node:test';
import assert from 'node:assert/strict';
import { extractTacticalStrategyDrawings } from '../lib/tactical-drawing';

test('imports valid arrows and lines from a model principle', () => {
  assert.deepEqual(extractTacticalStrategyDrawings({ drawings: [
    { kind: 'arrow', x1: 10, y1: 20, x2: 80, y2: 70 },
    { kind: 'line', x1: 0, y1: 50, x2: 100, y2: 50, label: 'Linha defensiva' },
  ] }), [
    { kind: 'arrow', x1: 10, y1: 20, x2: 80, y2: 70, label: '' },
    { kind: 'line', x1: 0, y1: 50, x2: 100, y2: 50, label: 'Linha defensiva' },
  ]);
});

test('ignores malformed and out-of-bounds legacy drawing entries', () => {
  assert.deepEqual(extractTacticalStrategyDrawings({ drawings: [
    null,
    { kind: 'circle', x1: 0, y1: 0, x2: 20, y2: 20 },
    { kind: 'arrow', x1: -1, y1: 0, x2: 20, y2: 20 },
    { kind: 'line', x1: 0, y1: 0, x2: 20, y2: 20, label: 'x'.repeat(121) },
  ] }), []);
});

test('handles empty or unknown model drawing payloads safely', () => {
  assert.deepEqual(extractTacticalStrategyDrawings(null), []);
  assert.deepEqual(extractTacticalStrategyDrawings({}), []);
  assert.deepEqual(extractTacticalStrategyDrawings({ drawings: 'invalid' }), []);
});

test('limits imported drawings to the strategy payload maximum', () => {
  const drawings = Array.from({ length: 45 }, (_, index) => ({
    kind: 'arrow', x1: 0, y1: 0, x2: index, y2: 100,
  }));
  assert.equal(extractTacticalStrategyDrawings({ drawings }).length, 40);
});
