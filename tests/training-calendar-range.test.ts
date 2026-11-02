import assert from 'node:assert/strict';
import test from 'node:test';
import {resolveTrainingDateRange} from '../lib/training-calendar-range';

test('default training date range uses the requested UTC month',()=>{
  const result=resolveTrainingDateRange('2026-11',null,null);
  assert.equal(result.error,null);
  if(!result.range)throw new Error('Expected a valid range');
  assert.equal(result.range.from.toISOString(),'2026-11-01T00:00:00.000Z');
  assert.equal(result.range.to.toISOString(),'2026-12-01T00:00:00.000Z');
});

test('explicit local-calendar boundaries preserve a month that starts before UTC midnight',()=>{
  const result=resolveTrainingDateRange('2026-11','2026-10-31T23:00:00.000Z','2026-12-01T00:00:00.000Z');
  assert.equal(result.error,null);
  if(!result.range)throw new Error('Expected a valid range');
  assert.equal(result.range.from.toISOString(),'2026-10-31T23:00:00.000Z');
  assert.equal(result.range.to.toISOString(),'2026-12-01T00:00:00.000Z');
});

test('rejects partial, malformed, reversed, oversized, and invalid-month ranges',()=>{
  assert.notEqual(resolveTrainingDateRange('2026-11','2026-11-01T00:00:00Z',null).error,null);
  assert.notEqual(resolveTrainingDateRange('2026-11','not-a-date','2026-12-01T00:00:00Z').error,null);
  assert.notEqual(resolveTrainingDateRange('2026-11','2026-12-01T00:00:00Z','2026-11-01T00:00:00Z').error,null);
  assert.notEqual(resolveTrainingDateRange('2026-11','2026-10-01T00:00:00Z','2026-12-01T00:00:00Z').error,null);
  assert.notEqual(resolveTrainingDateRange('2026-13',null,null).error,null);
});
