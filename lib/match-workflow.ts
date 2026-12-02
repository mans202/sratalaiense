import type { MatchStatus } from './match-validation';

/** Completed matches cannot be reopened through the generic update endpoint.
 * Correcting a result must preserve the COMPLETED state; reopening needs a
 * dedicated, auditable workflow.
 */
export function validateMatchStatusTransition(current: MatchStatus, next: MatchStatus): string | null {
  if (current === 'COMPLETED' && next !== 'COMPLETED') {
    return 'Um jogo concluído não pode ser reaberto ou cancelado através da atualização normal.';
  }
  return null;
}
