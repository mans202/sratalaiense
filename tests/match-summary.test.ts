import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeAthleteMatchStats } from '../lib/match-summary';

test('summarizes played match statistics for one athlete', () => {
  assert.deepEqual(summarizeAthleteMatchStats([
    { minutes: 90, goals: 1, assists: 0, rating: 4 },
    { minutes: 25, goals: 0, assists: 1, rating: 3.5 },
    { minutes: 0, goals: 0, assists: 0, rating: null },
  ]), {
    games: 3,
    minutes: 115,
    goals: 1,
    assists: 1,
    averageRating: 3.8,
  });
});

test('handles empty or unrated match records', () => {
  assert.deepEqual(summarizeAthleteMatchStats([]), {
    games: 0,
    minutes: 0,
    goals: 0,
    assists: 0,
    averageRating: null,
  });
  assert.equal(summarizeAthleteMatchStats([
    { minutes: 40, goals: 0, assists: 0, rating: null },
  ]).averageRating, null);
});
