import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeAthleteMatchStats, summarizeAthleteSeasonStats, summarizeTeamMatchStats } from '../lib/match-summary';

test('summarizes played match statistics for one athlete', () => {
  assert.deepEqual(summarizeAthleteMatchStats([
    { minutes: 90, goals: 1, goalsConceded: 2, assists: 0, rating: 4 },
    { minutes: 25, goals: 0, goalsConceded: 0, assists: 1, rating: 3.5 },
    { minutes: 0, goals: 0, goalsConceded: 0, assists: 0, rating: null },
  ]), {
    games: 3,
    minutes: 115,
    goals: 1,
    goalsConceded: 2,
    assists: 1,
    averageRating: 3.8,
  });
});

test('handles empty or unrated match records', () => {
  assert.deepEqual(summarizeAthleteMatchStats([]), {
    games: 0,
    minutes: 0,
    goals: 0,
    goalsConceded: 0,
    assists: 0,
    averageRating: null,
  });
  assert.equal(summarizeAthleteMatchStats([
    { minutes: 40, goals: 0, goalsConceded: 0, assists: 0, rating: null },
  ]).averageRating, null);
});

test('summarizes team results without counting incomplete scorelines', () => {
  assert.deepEqual(summarizeTeamMatchStats([
    { goalsFor: 3, goalsAgainst: 1 },
    { goalsFor: 2, goalsAgainst: 2 },
    { goalsFor: 0, goalsAgainst: 1 },
    { goalsFor: null, goalsAgainst: null },
  ]), {
    games: 3, wins: 1, draws: 1, losses: 1, goalsFor: 5, goalsAgainst: 4,
    goalDifference: 1, averageGoalsFor: 1.67, winRate: 33.3,
  });
});
test('returns empty team summary for a team without completed results', () => {
  assert.deepEqual(summarizeTeamMatchStats([]), {
    games: 0, wins: 0, draws: 0, losses: 0, goalsFor: 0, goalsAgainst: 0,
    goalDifference: 0, averageGoalsFor: null, winRate: null,
  });
});


test('keeps former team members in season totals using their historical match records', () => {
  const roster = [{ id: 'current', name: 'Atleta Atual', jerseyNumber: 8 }];
  const rows = [
    { athleteId: 'former', athlete: { id: 'former', name: 'Atleta Transferido', jerseyNumber: 9 }, starter: true, minutes: 70, goals: 1, goalsConceded: 1, assists: 0, rating: 8 },
    { athleteId: 'former', athlete: { id: 'former', name: 'Atleta Transferido', jerseyNumber: 9 }, starter: false, minutes: 20, goals: 0, goalsConceded: 2, assists: 1, rating: null },
  ];
  assert.deepEqual(summarizeAthleteSeasonStats(roster, rows), [
    { id: 'current', name: 'Atleta Atual', jerseyNumber: 8, games: 0, minutes: 0, goals: 0, goalsConceded: 0, assists: 0, averageRating: null, starts: 0 },
    { id: 'former', name: 'Atleta Transferido', jerseyNumber: 9, games: 2, minutes: 90, goals: 1, goalsConceded: 3, assists: 1, averageRating: 8, starts: 1 },
  ]);
});
