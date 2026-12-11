export type AthleteMatchLine = {
  minutes: number;
  goals: number;
  goalsConceded?: number;
  assists: number;
  rating: number | null;
};

export function summarizeAthleteMatchStats(rows: readonly AthleteMatchLine[]) {
  const rated = rows.filter((row) => typeof row.rating === 'number' && Number.isFinite(row.rating));
  return {
    games: rows.length,
    minutes: rows.reduce((total, row) => total + row.minutes, 0),
    goals: rows.reduce((total, row) => total + row.goals, 0),
    goalsConceded: rows.reduce((total, row) => total + (row.goalsConceded ?? 0), 0),
    assists: rows.reduce((total, row) => total + row.assists, 0),
    averageRating: rated.length
      ? Math.round(rated.reduce((total, row) => total + (row.rating ?? 0), 0) / rated.length * 10) / 10
      : null,
  };
}

export type AthleteIdentity = { id: string; name: string; jerseyNumber: number | null };
export type AthleteSeasonMatchLine = AthleteMatchLine & {
  athleteId: string;
  starter: boolean;
  athlete: AthleteIdentity;
};

/**
 * Includes the current roster and athletes recorded in completed matches.
 * Historical participants remain visible after leaving the team's current roster.
 */
export function summarizeAthleteSeasonStats(
  roster: readonly AthleteIdentity[],
  rows: readonly AthleteSeasonMatchLine[],
) {
  const grouped = new Map<string, { athlete: AthleteIdentity; matches: AthleteMatchLine[]; starts: number }>();
  for (const athlete of roster) grouped.set(athlete.id, { athlete, matches: [], starts: 0 });
  for (const row of rows) {
    const current = grouped.get(row.athleteId) ?? {
      athlete: row.athlete,
      matches: [],
      starts: 0,
    };
    current.matches.push(row);
    if (row.starter) current.starts += 1;
    grouped.set(row.athleteId, current);
  }
  return [...grouped.values()]
    .map(({ athlete, matches, starts }) => ({
      ...athlete,
      ...summarizeAthleteMatchStats(matches),
      starts,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-PT'));
}

export type TeamMatchLine = { goalsFor: number | null; goalsAgainst: number | null };
export function summarizeTeamMatchStats(rows: readonly TeamMatchLine[]) {
  const completed = rows.filter((row) => Number.isInteger(row.goalsFor) && Number.isInteger(row.goalsAgainst));
  const wins = completed.filter((row) => (row.goalsFor as number) > (row.goalsAgainst as number)).length;
  const draws = completed.filter((row) => row.goalsFor === row.goalsAgainst).length;
  const losses = completed.length - wins - draws;
  const goalsFor = completed.reduce((total, row) => total + (row.goalsFor ?? 0), 0);
  const goalsAgainst = completed.reduce((total, row) => total + (row.goalsAgainst ?? 0), 0);
  return {
    games: completed.length,
    wins,
    draws,
    losses,
    goalsFor,
    goalsAgainst,
    goalDifference: goalsFor - goalsAgainst,
    averageGoalsFor: completed.length ? Math.round(goalsFor / completed.length * 100) / 100 : null,
    winRate: completed.length ? Math.round(wins / completed.length * 1000) / 10 : null,
  };
}
