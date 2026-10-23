import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeAthleteTraining, type TrainingRecord } from '../lib/training-analytics';

const session = (status: TrainingRecord['status'], participation: TrainingRecord['attendance'][number]['participation'], minutes = 0, volumeValue = 0, volumeUnit = 'min'): TrainingRecord => ({
  id: String(Math.random()), teamId: 'team-1', status, durationMinutes: 90, volumeUnit,
  attendance: [{ athleteId: 'a1', participation, minutes, volumeValue }],
});

test('counts only completed sessions with recorded attendance', () => {
  const result = summarizeAthleteTraining('a1', [
    session('COMPLETED', 'PRESENT', 80, 80),
    session('COMPLETED', 'UNJUSTIFIED_ABSENCE'),
    session('COMPLETED', 'UNRECORDED'),
    session('PLANNED', 'PRESENT', 90, 90),
    session('CANCELLED', 'PRESENT', 90, 90),
  ]);
  assert.equal(result.completedSessions, 3);
  assert.equal(result.recordedSessions, 2);
  assert.equal(result.attendanceRate, 50);
  assert.equal(result.totalMinutes, 80);
  assert.equal(result.unjustifiedAbsences, 1);
});

test('does not report a rate when no attendance is recorded', () => {
  const result = summarizeAthleteTraining('a1', [session('COMPLETED', 'UNRECORDED')]);
  assert.equal(result.attendanceRate, null);
});

test('counts conditioned attendance and justified absences separately', () => {
  const result = summarizeAthleteTraining('a1', [
    session('COMPLETED', 'CONDITIONED', 40, 40),
    session('COMPLETED', 'JUSTIFIED_ABSENCE'),
  ]);
  assert.equal(result.attended, 1);
  assert.equal(result.conditioned, 1);
  assert.equal(result.justifiedAbsences, 1);
  assert.equal(result.attendanceRate, 50);
});

test('does not add incompatible volume units', () => {
  const result = summarizeAthleteTraining('a1', [
    session('COMPLETED', 'PRESENT', 60, 60, 'min'),
    session('COMPLETED', 'PRESENT', 60, 4, 'km'),
  ]);
  assert.equal(result.totalMinutes, 120);
  assert.equal(result.totalVolume, null);
  assert.equal(result.volumeUnit, null);
});
