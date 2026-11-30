import type { MatchStatus } from './match-validation';

/** A completed match is immutable with respect to lifecycle state.
 * Score corrections remain possible while the match stays completed.
 * Reopening requires a dedicated, auditable workflow rather than a generic PATCH.
 */
export function validateMatchStatusTransition(current: MatchStatus, next: MatchStatus): string | null {
  if (current === 'COMPLETED' && next !== 'COMPLETED') {
    return 'Um jogo concluído não pode ser reaberto ou cancelado sem um fluxo de correção próprio';
  }
  return null;
}

export function canSaveCollectiveReport(status: MatchStatus): boolean {
  return status === 'COMPLETED';
}
