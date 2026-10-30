/** A sports season must span exactly two consecutive calendar years. */
export function isValidSportsSeason(value: string): boolean {
  const match = /^(20\d{2})\/(20\d{2})$/.exec(value);
  return !!match && Number(match[2]) === Number(match[1]) + 1;
}
