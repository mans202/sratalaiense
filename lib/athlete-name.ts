export type AthleteNameFields = {
  name?: string | null;
  fullName?: string | null;
  displayName?: string | null;
};

export function athleteDisplayName(athlete: AthleteNameFields, fallback = 'Atleta'): string {
  return athlete.displayName?.trim() || athlete.name?.trim() || athlete.fullName?.trim() || fallback;
}

export function athleteOfficialName(athlete: AthleteNameFields, fallback = 'Atleta'): string {
  return athlete.fullName?.trim() || athlete.name?.trim() || fallback;
}
