function isWithinRetentionPeriod(retentionUntil: Date | null, now: Date): boolean {
  if (!retentionUntil) return true;
  // retentionUntil is a PostgreSQL DATE and the purge job expires records at the start of that UTC day.
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  return retentionUntil.getTime() > today.getTime();
}

export function canDownloadAthleteDocument(
  status: string,
  retentionUntil: Date | null,
  now: Date,
): boolean {
  return status !== 'EXPIRED' && isWithinRetentionPeriod(retentionUntil, now);
}

export function canUploadAthleteDocument(
  status: string,
  retentionUntil: Date | null,
  now: Date,
): boolean {
  return status !== 'APPROVED' && status !== 'EXPIRED' && isWithinRetentionPeriod(retentionUntil, now);
}
