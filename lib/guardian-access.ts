export function guardianCanReadProfiles(role: string | null | undefined): boolean {
  return role === 'GUARDIAN';
}
