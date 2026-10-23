import type { ParticipationState } from './training-policy';

export type AttendanceRecord = {
  athleteId: string;
  participation: ParticipationState;
  minutes: number;
  volumeValue: number;
};
export type TrainingRecord = {
  id: string;
  teamId: string;
  status: 'PLANNED' | 'COMPLETED' | 'CANCELLED';
  durationMinutes: number;
  volumeUnit: string;
  attendance: readonly AttendanceRecord[];
};
export type AthleteTrainingSummary = {
  athleteId: string;
  completedSessions: number;
  recordedSessions: number;
  attended: number;
  conditioned: number;
  justifiedAbsences: number;
  unjustifiedAbsences: number;
  otherAbsences: number;
  attendanceRate: number | null;
  totalMinutes: number;
  totalVolume: number | null;
  volumeUnit: string | null;
};
const attendedStates = new Set(['PRESENT', 'CONDITIONED']);
const absenceStates = new Set(['JUSTIFIED_ABSENCE', 'UNJUSTIFIED_ABSENCE', 'INJURED', 'EXCUSED', 'SUSPENDED']);
/**
 * Only completed sessions count. Unrecorded participation is excluded from
 * the attendance denominator, so missing data never becomes an absence.
 * Mixed volume units are not added together.
 */
export function summarizeAthleteTraining(
  athleteId: string,
  sessions: readonly TrainingRecord[],
): AthleteTrainingSummary {
  const completed = sessions.filter(session => session.status === 'COMPLETED');
  let recordedSessions = 0, attended = 0, conditioned = 0;
  let justifiedAbsences = 0, unjustifiedAbsences = 0, otherAbsences = 0;
  let totalMinutes = 0, totalVolume = 0;
  let volumeUnit: string | null = null, mixedUnits = false;
  for (const session of completed) {
    const record = session.attendance.find(item => item.athleteId === athleteId);
    if (!record || record.participation === 'UNRECORDED') continue;
    if (!attendedStates.has(record.participation) && !absenceStates.has(record.participation)) continue;
    recordedSessions++;
    if (attendedStates.has(record.participation)) {
      attended++;
      if (record.participation === 'CONDITIONED') conditioned++;
      totalMinutes += record.minutes;
      if (volumeUnit === null) volumeUnit = session.volumeUnit;
      if (volumeUnit !== session.volumeUnit) mixedUnits = true;
      totalVolume += record.volumeValue;
    } else if (record.participation === 'JUSTIFIED_ABSENCE') justifiedAbsences++;
    else if (record.participation === 'UNJUSTIFIED_ABSENCE') unjustifiedAbsences++;
    else otherAbsences++;
  }
  return {
    athleteId, completedSessions: completed.length, recordedSessions,
    attended, conditioned, justifiedAbsences, unjustifiedAbsences, otherAbsences,
    attendanceRate: recordedSessions ? Math.round(attended / recordedSessions * 1000) / 10 : null,
    totalMinutes, totalVolume: mixedUnits ? null : totalVolume,
    volumeUnit: mixedUnits ? null : volumeUnit,
  };
}
