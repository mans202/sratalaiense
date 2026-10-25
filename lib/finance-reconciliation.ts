export function normalizeBankReference(reference: string): string {
  return reference.trim().replace(/\s+/g, ' ').toUpperCase();
}
export function reconciliationInputValid(body: unknown): body is { paymentId: string; bankReference: string; amountCents: number } {
  if (!body || typeof body !== 'object') return false;
  const data = body as Record<string, unknown>;
  if (typeof data.paymentId !== 'string' || !/^[a-zA-Z0-9_-]{8,100}$/.test(data.paymentId)) return false;
  if (typeof data.bankReference !== 'string') return false;
  const reference = normalizeBankReference(data.bankReference);
  if (reference.length < 6 || reference.length > 120 || !new RegExp('^[A-Z0-9 ._/-]+$').test(reference)) return false;
  return typeof data.amountCents === 'number' && Number.isSafeInteger(data.amountCents) && data.amountCents > 0 && data.amountCents <= 100_000_000;
}
