export type FinanceRole = 'ADMIN' | 'COORDINATOR' | 'COACH' | 'GUARDIAN';
export function canManageFinance(role: string): boolean {
  return role === 'ADMIN' || role === 'COORDINATOR';
}
export function canViewAthleteFinance(role: string, linkedAthleteIds: readonly string[], athleteId: string): boolean {
  return canManageFinance(role) || (role === 'GUARDIAN' && linkedAthleteIds.includes(athleteId));
}
export function validAmountCents(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 && value <= 100_000_000;
}
export function paymentWithinBalance(amountCents: number, chargeAmountCents: number, paidAmountCents: number): boolean {
  return validAmountCents(amountCents) && validAmountCents(chargeAmountCents) &&
    Number.isSafeInteger(paidAmountCents) && paidAmountCents >= 0 &&
    amountCents <= chargeAmountCents - paidAmountCents;
}
