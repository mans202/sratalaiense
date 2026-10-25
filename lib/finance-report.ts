export type FinanceReportCharge = {
  id: string; description: string; period: string | null; status: string;
  amountCents: number; dueAt: Date;
  payments: { amountCents: number; validationStatus: string }[];
};
export function financeReportRows<T extends FinanceReportCharge>(charges: T[], today = new Date()) {
  const monthLabel = (period: string) => new Intl.DateTimeFormat('pt-PT', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(period + '-01T00:00:00Z'));
  return charges.map(({ payments, ...charge }) => {
    const paidCents = payments.filter(p => p.validationStatus === 'CONFIRMED').reduce((sum, p) => sum + p.amountCents, 0);
    const pendingCents = payments.filter(p => p.validationStatus === 'PENDING').reduce((sum, p) => sum + p.amountCents, 0);
    const outstandingCents = charge.status === 'CANCELLED' ? 0 : Math.max(0, charge.amountCents - paidCents);
    const futureCents = charge.status === 'PENDING' && charge.period && charge.period > today.toISOString().slice(0, 7) ? outstandingCents : 0;
    const dueCents = outstandingCents - futureCents;
    return { ...charge, description: charge.period && !charge.description.toLocaleLowerCase('pt-PT').includes(monthLabel(charge.period)) ? `${charge.description} — ${monthLabel(charge.period)}` : charge.description, paidCents, pendingCents, outstandingCents, dueCents, futureCents,
      overdue: charge.status !== 'CANCELLED' && charge.dueAt < today && dueCents > 0 };
  });
}
