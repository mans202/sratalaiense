import test from 'node:test';
import assert from 'node:assert/strict';
import { isValidSportsSeason } from '../lib/sports-season';

test('accepts consecutive sports seasons', () => {
  for (const season of ['2025/2026', '2026/2027', '2098/2099']) assert.equal(isValidSportsSeason(season), true);
});
test('rejects nonconsecutive, malformed and out-of-range sports seasons', () => {
  for (const season of ['2026/2026', '2026/2028', '2027/2026', '2026-2027', '2026/27', '1999/2000', '2099/2100', '', '2026/2027 ']) assert.equal(isValidSportsSeason(season), false, season);
});
