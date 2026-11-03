export function familyEvaluationFilter(clubId: string | null) {
  return {
    status: 'PUBLISHED' as const,
    deletedAt: null,
    ...(clubId ? { clubId } : {}),
  };
}
