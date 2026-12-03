export type DashboardMatchRow = {
  teamId: string;
  status: 'SCHEDULED' | 'COMPLETED' | 'POSTPONED' | 'CANCELLED';
  kickoff: Date;
  goalsFor: number | null;
  goalsAgainst: number | null;
};

export function summarizeDashboardMatches(rows: readonly DashboardMatchRow[]) {
  const completed = rows.filter((row) =>
    row.status === 'COMPLETED' &&
    Number.isInteger(row.goalsFor) &&
    Number.isInteger(row.goalsAgainst),
  );
  const wins = completed.filter((row) => (row.goalsFor as number) > (row.goalsAgainst as number)).length;
  const draws = completed.filter((row) => row.goalsFor === row.goalsAgainst).length;
  const losses = completed.length - wins - draws;
  const goalsFor = completed.reduce((sum, row) => sum + (row.goalsFor ?? 0), 0);
  const goalsAgainst = completed.reduce((sum, row) => sum + (row.goalsAgainst ?? 0), 0);
  return {
    total: rows.length,
    scheduled: rows.filter((row) => row.status === 'SCHEDULED').length,
    completed: completed.length,
    wins,
    draws,
    losses,
    goalsFor,
    goalsAgainst,
    goalDifference: goalsFor - goalsAgainst,
    winRate: completed.length ? Math.round((wins / completed.length) * 1000) / 10 : null,
  };
}

export type DashboardAttendanceSession = {
  teamId: string;
  startsAt: Date;
  status: 'PLANNED' | 'COMPLETED' | 'CANCELLED';
  attendance: readonly { participation: string }[];
};

const RECORDED_PARTICIPATION = new Set([
  'PRESENT',
  'CONDITIONED',
  'JUSTIFIED_ABSENCE',
  'UNJUSTIFIED_ABSENCE',
  'INJURED',
  'EXCUSED',
  'SUSPENDED',
]);

export function summarizeDashboardAttendance(sessions: readonly DashboardAttendanceSession[]) {
  const completed = sessions.filter((session) => session.status === 'COMPLETED');
  const records = completed.flatMap((session) => session.attendance)
    .filter((entry) => RECORDED_PARTICIPATION.has(entry.participation));
  const attended = records.filter((entry) =>
    entry.participation === 'PRESENT' || entry.participation === 'CONDITIONED',
  ).length;
  return {
    sessions: sessions.length,
    planned: sessions.filter((session) => session.status === 'PLANNED').length,
    completed: completed.length,
    cancelled: sessions.filter((session) => session.status === 'CANCELLED').length,
    recorded: records.length,
    attended,
    rate: records.length ? Math.round((attended / records.length) * 1000) / 10 : null,
  };
}

export function monthlyDashboardAttendance(sessions: readonly DashboardAttendanceSession[]) {
  const months = new Map<string, { recorded: number; attended: number }>();
  for (const session of sessions) {
    if (session.status !== 'COMPLETED') continue;
    const month = session.startsAt.toISOString().slice(0, 7);
    const current = months.get(month) ?? { recorded: 0, attended: 0 };
    for (const entry of session.attendance) {
      if (!RECORDED_PARTICIPATION.has(entry.participation)) continue;
      current.recorded += 1;
      if (entry.participation === 'PRESENT' || entry.participation === 'CONDITIONED') current.attended += 1;
    }
    months.set(month, current);
  }
  return [...months.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([month, value]) => ({
    month,
    ...value,
    rate: value.recorded ? Math.round((value.attended / value.recorded) * 1000) / 10 : null,
  }));
}

export type DashboardEvaluationRow = {
  status: 'DRAFT' | 'PUBLISHED';
  createdAt: Date;
  scores: readonly { score: number }[];
};

export function summarizeDashboardEvaluations(rows: readonly DashboardEvaluationRow[]) {
  const published = rows.filter((row) => row.status === 'PUBLISHED');
  const scores = published.flatMap((row) => row.scores.map((score) => score.score))
    .filter((score) => Number.isFinite(score) && score >= 0 && score <= 5);
  return {
    total: rows.length,
    published: published.length,
    drafts: rows.length - published.length,
    average: scores.length ? Math.round((scores.reduce((sum, score) => sum + score, 0) / scores.length) * 100) / 100 : null,
  };
}


export type DashboardPlayerStatLine = {
  teamId: string;
  athleteId: string;
  name: string;
  jerseyNumber: number | null;
  minutes: number;
  goals: number;
  assists: number;
};

export function summarizeDashboardPlayerStats(rows: readonly DashboardPlayerStatLine[]) {
  const grouped = new Map<string, {
    teamId: string; athleteId: string; name: string; jerseyNumber: number | null;
    minutes: number; goals: number; assists: number;
  }>();
  for (const row of rows) {
    const key = `${row.teamId}:${row.athleteId}`;
    const current = grouped.get(key) ?? {
      teamId: row.teamId, athleteId: row.athleteId, name: row.name,
      jerseyNumber: row.jerseyNumber, minutes: 0, goals: 0, assists: 0,
    };
    current.minutes += Math.max(0, row.minutes);
    current.goals += Math.max(0, row.goals);
    current.assists += Math.max(0, row.assists);
    grouped.set(key, current);
  }
  return [...grouped.values()].sort((a, b) =>
    b.goals - a.goals || b.assists - a.assists || b.minutes - a.minutes || a.name.localeCompare(b.name, 'pt-PT'),
  );
}


export function monthlyDashboardEvaluations(rows: readonly DashboardEvaluationRow[]) {
  const months = new Map<string, { evaluations: number; scores: number[] }>();
  for (const row of rows) {
    if (row.status !== 'PUBLISHED') continue;
    const month = row.createdAt.toISOString().slice(0, 7);
    const current = months.get(month) ?? { evaluations: 0, scores: [] };
    current.evaluations += 1;
    for (const item of row.scores) {
      if (Number.isFinite(item.score) && item.score >= 0 && item.score <= 5) current.scores.push(item.score);
    }
    months.set(month, current);
  }
  return [...months.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([month, value]) => ({
    month,
    evaluations: value.evaluations,
    average: value.scores.length
      ? Math.round((value.scores.reduce((sum, score) => sum + score, 0) / value.scores.length) * 100) / 100
      : null,
  }));
}


export type DashboardCriterionEvaluationRow = {
  teamId: string;
  season: string;
  status: 'DRAFT' | 'PUBLISHED';
  scores: readonly { criterion: string; score: number }[];
};

export function summarizeDashboardCriterionEvolution(rows: readonly DashboardCriterionEvaluationRow[]) {
  const groups = new Map<string, { teamId: string; season: string; criterion: string; scores: number[] }>();
  for (const row of rows) {
    if (row.status !== 'PUBLISHED') continue;
    for (const item of row.scores) {
      if (!Number.isFinite(item.score) || item.score < 0 || item.score > 5) continue;
      const key = `${row.teamId}:${row.season}:${item.criterion}`;
      const group = groups.get(key) ?? { teamId: row.teamId, season: row.season, criterion: item.criterion, scores: [] };
      group.scores.push(item.score);
      groups.set(key, group);
    }
  }
  return [...groups.values()].map(({ scores, ...group }) => ({
    ...group,
    evaluations: scores.length,
    average: Math.round((scores.reduce((sum, score) => sum + score, 0) / scores.length) * 100) / 100,
  })).sort((a, b) => a.season.localeCompare(b.season) || a.teamId.localeCompare(b.teamId) || a.criterion.localeCompare(b.criterion, 'pt-PT'));
}
