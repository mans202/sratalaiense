export type EvaluationActor = { id: string; role: string };
export type EvaluationRecord = { authorId: string; status: string };
export function canSeeEvaluation(actor: EvaluationActor, record: EvaluationRecord, assigned: boolean): boolean {
  if (actor.role === 'ADMIN') return true;
  if (actor.role !== 'COACH' || !assigned) return false;
  return record.status === 'PUBLISHED' || record.authorId === actor.id;
}
export function canPublishEvaluation(actor: EvaluationActor, record: EvaluationRecord, assigned: boolean): boolean {
  if (record.status !== 'DRAFT') return false;
  if (actor.role === 'ADMIN') return true;
  return actor.role === 'COACH' && assigned && record.authorId === actor.id;
}
