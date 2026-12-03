import test from 'node:test';
import assert from 'node:assert/strict';
import {
  summarizeDashboardMatches,
  summarizeDashboardAttendance,
  monthlyDashboardAttendance,
  summarizeDashboardEvaluations,
  summarizeDashboardPlayerStats,
  monthlyDashboardEvaluations,
  summarizeDashboardCriterionEvolution,
} from '../lib/dashboard-analytics';

test('dashboard match summary excludes incomplete and cancelled results', () => {
  const summary = summarizeDashboardMatches([
    { teamId: 'a', status: 'COMPLETED', kickoff: new Date('2026-09-01T10:00:00Z'), goalsFor: 2, goalsAgainst: 1 },
    { teamId: 'a', status: 'COMPLETED', kickoff: new Date('2026-09-08T10:00:00Z'), goalsFor: 1, goalsAgainst: 1 },
    { teamId: 'a', status: 'COMPLETED', kickoff: new Date('2026-09-15T10:00:00Z'), goalsFor: null, goalsAgainst: 0 },
    { teamId: 'a', status: 'CANCELLED', kickoff: new Date('2026-09-22T10:00:00Z'), goalsFor: null, goalsAgainst: null },
    { teamId: 'a', status: 'SCHEDULED', kickoff: new Date('2026-09-29T10:00:00Z'), goalsFor: null, goalsAgainst: null },
  ]);
  assert.deepEqual(summary, {
    total: 5, scheduled: 1, completed: 2, wins: 1, draws: 1, losses: 0,
    goalsFor: 3, goalsAgainst: 2, goalDifference: 1, winRate: 50,
  });
});

test('dashboard attendance ignores unrecorded attendance and cancelled sessions', () => {
  const sessions = [
    { teamId: 'a', startsAt: new Date('2026-09-01T10:00:00Z'), status: 'COMPLETED' as const, attendance: [
      { participation: 'PRESENT' }, { participation: 'CONDITIONED' },
      { participation: 'JUSTIFIED_ABSENCE' }, { participation: 'UNRECORDED' },
    ] },
    { teamId: 'a', startsAt: new Date('2026-09-08T10:00:00Z'), status: 'CANCELLED' as const, attendance: [
      { participation: 'PRESENT' },
    ] },
  ];
  assert.deepEqual(summarizeDashboardAttendance(sessions), {
    sessions: 2, planned: 0, completed: 1, cancelled: 1, recorded: 3, attended: 2, rate: 66.7,
  });
  assert.deepEqual(monthlyDashboardAttendance(sessions), [
    { month: '2026-09', recorded: 3, attended: 2, rate: 66.7 },
  ]);
});

test('dashboard evaluation summary excludes drafts from the published average', () => {
  const summary = summarizeDashboardEvaluations([
    { status: 'PUBLISHED', createdAt: new Date('2026-09-01T10:00:00Z'), scores: [{ score: 4 }, { score: 3 }] },
    { status: 'DRAFT', createdAt: new Date('2026-09-02T10:00:00Z'), scores: [{ score: 5 }] },
    { status: 'PUBLISHED', createdAt: new Date('2026-09-03T10:00:00Z'), scores: [{ score: 5 }, { score: 9 }] },
  ]);
  assert.deepEqual(summary, { total: 3, published: 2, drafts: 1, average: 4 });
});


test('dashboard player stats aggregate match minutes, goals and assists per team', () => {
  const rows = summarizeDashboardPlayerStats([
    { teamId: 'u15', athleteId: 'a1', name: 'Ana', jerseyNumber: 9, minutes: 60, goals: 1, assists: 0 },
    { teamId: 'u15', athleteId: 'a1', name: 'Ana', jerseyNumber: 9, minutes: 30, goals: 2, assists: 1 },
    { teamId: 'u15', athleteId: 'a2', name: 'Beatriz', jerseyNumber: 10, minutes: 80, goals: 2, assists: 0 },
    { teamId: 'u17', athleteId: 'a1', name: 'Ana', jerseyNumber: 9, minutes: 20, goals: 0, assists: 2 },
  ]);
  assert.equal(rows.length, 3);
  assert.deepEqual(rows[0], {
    teamId: 'u15', athleteId: 'a1', name: 'Ana', jerseyNumber: 9,
    minutes: 90, goals: 3, assists: 1,
  });
  assert.equal(rows[2].teamId, 'u17');
});


test('dashboard monthly evaluation trend uses only published valid scores', () => {
  const trend = monthlyDashboardEvaluations([
    { status: 'PUBLISHED', createdAt: new Date('2026-09-10T10:00:00Z'), scores: [{ score: 4 }, { score: 3 }] },
    { status: 'DRAFT', createdAt: new Date('2026-09-15T10:00:00Z'), scores: [{ score: 1 }] },
    { status: 'PUBLISHED', createdAt: new Date('2026-10-10T10:00:00Z'), scores: [{ score: 5 }, { score: 8 }] },
  ]);
  assert.deepEqual(trend, [
    { month: '2026-09', evaluations: 1, average: 3.5 },
    { month: '2026-10', evaluations: 1, average: 5 },
  ]);
});


test('dashboard criterion evolution groups published scores by team and season, excluding drafts', () => {
  const result = summarizeDashboardCriterionEvolution([
    { teamId: 'team-a', season: '2025/2026', status: 'PUBLISHED', scores: [{ criterion: 'Velocidade', score: 3 }, { criterion: 'Deslocamento', score: 4 }] },
    { teamId: 'team-a', season: '2025/2026', status: 'PUBLISHED', scores: [{ criterion: 'Velocidade', score: 5 }] },
    { teamId: 'team-a', season: '2026/2027', status: 'PUBLISHED', scores: [{ criterion: 'Velocidade', score: 4 }] },
    { teamId: 'team-a', season: '2025/2026', status: 'DRAFT', scores: [{ criterion: 'Velocidade', score: 1 }] },
  ]);
  assert.deepEqual(result, [
    { teamId: 'team-a', season: '2025/2026', criterion: 'Deslocamento', evaluations: 1, average: 4 },
    { teamId: 'team-a', season: '2025/2026', criterion: 'Velocidade', evaluations: 2, average: 4 },
    { teamId: 'team-a', season: '2026/2027', criterion: 'Velocidade', evaluations: 1, average: 4 },
  ]);
});
