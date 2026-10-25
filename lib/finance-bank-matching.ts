import { normalizeBankReference } from './finance-reconciliation';
import type { BankStatementRow } from './finance-bank-csv';

export type PendingTransfer = {
  id: string; amountCents: number; reference: string | null;
  athlete: string; description: string;
};
export type TransferSuggestion = {
  paymentId: string; athlete: string; description: string; confidence: 'reference' | 'amount';
};
export function suggestBankMatches(row: BankStatementRow, pending: readonly PendingTransfer[]): TransferSuggestion[] {
  if (row.duplicate) return [];
  const reference = normalizeBankReference(row.reference);
  const exact = pending.filter(p => p.amountCents === row.amountCents &&
    p.reference && normalizeBankReference(p.reference) === reference);
  const candidates = exact.length ? exact : pending.filter(p => p.amountCents === row.amountCents && !p.reference);
  return candidates.slice(0, 20).map(p => ({
    paymentId: p.id, athlete: p.athlete, description: p.description,
    confidence: exact.length ? 'reference' : 'amount',
  }));
}
