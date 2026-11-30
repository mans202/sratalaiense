export type AthleteMatchLine = {
  minutes: number;
  goals: number;
  assists: number;
  rating: number | null;
};

export function summarizeAthleteMatchStats(rows: readonly AthleteMatchLine[]) {
  const rated = rows.filter((row) => typeof row.rating === 'number' && Number.isFinite(row.rating));
  return {
    games: rows.length,
    minutes: rows.reduce((total, row) => total + row.minutes, 0),
    goals: rows.reduce((total, row) => total + row.goals, 0),
    assists: rows.reduce((total, row) => total + row.assists, 0),
    averageRating: rated.length
      ? Math.round(rated.reduce((total, row) => total + (row.rating ?? 0), 0) / rated.length * 10) / 10
      : null,
  };
}

export type CompletedMatchResult = {
  goalsFor: number | null;
  goalsAgainst: number | null;
};

export function summarizeTeamMatchResults(rows: readonly CompletedMatchResult[]) {
  const scored = rows.filter((row): row is { goalsFor: number; goalsAgainst: number } => row.goalsFor !== null && row.goalsAgainst !== null);
  const goalsFor = scored.reduce((total, row) => total + row.goalsFor, 0);
  const goalsAgainst = scored.reduce((total, row) => total + row.goalsAgainst, 0);
  return {
    games: scored.length,
    wins: scored.filter((row) => row.goalsFor > row.goalsAgainst).length,
    draws: scored.filter((row) => row.goalsFor === row.goalsAgainst).length,
    losses: scored.filter((row) => row.goalsFor < row.goalsAgainst).length,
    goalsFor,
    goalsAgainst,
    goalDifference: goalsFor - goalsAgainst,
  };
}
