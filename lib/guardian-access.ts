export function guardianCanReadProfiles(role: string | null | undefined): boolean {
  return role === 'GUARDIAN';
}

export function guardianCanAccessAthlete(userId: string, links: readonly {userId: string}[]): boolean {
  return Boolean(userId) && links.some(link => link.userId === userId);
}
