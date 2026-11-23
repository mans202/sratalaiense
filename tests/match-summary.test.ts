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

import { summarizeTeamMatchResults } from '../lib/match-summary';

test('summarizes wins, draws, losses and goal difference for completed matches', () => {
  assert.deepEqual(summarizeTeamMatchResults([
    { goalsFor: 3, goalsAgainst: 1 },
    { goalsFor: 2, goalsAgainst: 2 },
    { goalsFor: 0, goalsAgainst: 1 },
    { goalsFor: 1, goalsAgainst: 0 },
  ]), {
    games: 4,
    wins: 2,
    draws: 1,
    losses: 1,
    goalsFor: 6,
    goalsAgainst: 4,
    goalDifference: 2,
  });
});

test('returns zeroed collective statistics when there are no completed matches', () => {
  assert.deepEqual(summarizeTeamMatchResults([]), {
    games: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    goalsFor: 0,
    goalsAgainst: 0,
    goalDifference: 0,
  });
});

test('does not count completed records without a valid score as draws', () => {
  assert.deepEqual(summarizeTeamMatchResults([
    { goalsFor: 1, goalsAgainst: 0 },
    { goalsFor: null, goalsAgainst: null },
    { goalsFor: 2, goalsAgainst: null },
  ]), {
    games: 1,
    wins: 1,
    draws: 0,
    losses: 0,
    goalsFor: 1,
    goalsAgainst: 0,
    goalDifference: 1,
  });
});
