export const PAYMENT_DETAILS = {
  beneficiary: 'TALENT IS BACK UNIP LDA',
  iban: 'PT5000330000458412025505',
  proofEmail: 'sociedaderecreativaatalaiense@gmail.com',
  dueDay: 8,
  paymentMethods: ['BANK_TRANSFER', 'CASH'] as const,
  instructions: 'Indicar o nome do atleta na descrição da transferência.',
} as const;

export type MonthlyChargeState = 'PENDING' | 'OPEN' | 'PARTIALLY_PAID' | 'PAID' | 'CANCELLED';

export function monthState(period: string, confirmedCents: number, totalCents: number, now = new Date()): MonthlyChargeState {
  const current = now.toISOString().slice(0, 7);
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) throw new Error('Invalid month');
  if (confirmedCents >= totalCents) return 'PAID';
  if (confirmedCents > 0) return 'PARTIALLY_PAID';
  return period > current ? 'PENDING' : 'OPEN';
}

export function seasonMonths(start: string, end: string): string[] {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(start) || !/^\d{4}-(0[1-9]|1[0-2])$/.test(end) || end < start) throw new Error('Invalid season');
  const months: string[] = [];
  let [year, month] = start.split('-').map(Number);
  while (`${year}-${String(month).padStart(2, '0')}` <= end && months.length < 24) {
    months.push(`${year}-${String(month).padStart(2, '0')}`);
    month++;
    if (month === 13) { month = 1; year++; }
  }
  if (months[months.length - 1] !== end) throw new Error('Season exceeds 24 months');
  return months;
}

/** UTC calendar-month cutoff: only unpaid pending charges can become due. */
export function duePeriods(now = new Date()): string {
  const current = now.toISOString().slice(0, 7);
  if (Number.isNaN(now.getTime())) throw new Error('Invalid date');
  return current;
}
