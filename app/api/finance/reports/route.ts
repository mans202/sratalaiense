import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '../../../../lib/db';
import { currentUser } from '../../../../lib/session';
import { canManageFinance } from '../../../../lib/finance-policy';

export async function GET(request: NextRequest) {
  try {
    const user = await currentUser();
    if (!user) return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
    if (!canManageFinance(user.role)) return NextResponse.json({ error: 'Acesso negado.' }, { status: 403 });
    const season = request.nextUrl.searchParams.get('season');
    if (season && !/^\d{4}\/\d{4}$/.test(season))
      return NextResponse.json({ error: 'Época inválida.' }, { status: 400 });
    const charges = await prisma.financeCharge.findMany({
      where: season ? { recurrence: { season } } : {},
      select: {
        id: true, athleteId: true, description: true, period: true, amountCents: true,
        dueAt: true, status: true, recurrenceId: true,
        athlete: { select: { name: true } },
        payments: { select: { amountCents: true, validationStatus: true } },
      },
      orderBy: [{ dueAt: 'asc' }, { id: 'asc' }],
      take: 5000,
    });
    const today = new Date();
    const monthLabel = (period: string) => new Intl.DateTimeFormat('pt-PT', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(period + '-01T00:00:00Z'));
    const rows = charges.map(({ athlete, payments, ...charge }) => {
      const paidCents = payments.filter(p => p.validationStatus === 'CONFIRMED').reduce((sum, p) => sum + p.amountCents, 0);
      const pendingCents = payments.filter(p => p.validationStatus === 'PENDING').reduce((sum, p) => sum + p.amountCents, 0);
      const outstandingCents = charge.status === 'CANCELLED' ? 0 : Math.max(0, charge.amountCents - paidCents);
      return {
        ...charge, description: charge.period && !charge.description.toLocaleLowerCase('pt-PT').includes(monthLabel(charge.period)) ? `${charge.description} — ${monthLabel(charge.period)}` : charge.description,
        athleteName: athlete.name, paidCents, pendingCents, outstandingCents,
        overdue: charge.status !== 'CANCELLED' && charge.dueAt < today && outstandingCents > 0,
      };
    });
    const totals = rows.reduce((t, row) => ({
      billedCents: t.billedCents + (row.status === 'CANCELLED' ? 0 : row.amountCents),
      paidCents: t.paidCents + row.paidCents,
      pendingCents: t.pendingCents + row.pendingCents,
      outstandingCents: t.outstandingCents + row.outstandingCents,
      overdueCents: t.overdueCents + (row.overdue ? row.outstandingCents : 0),
    }), { billedCents: 0, paidCents: 0, pendingCents: 0, outstandingCents: 0, overdueCents: 0 });
    return NextResponse.json({ totals, rows, truncated: charges.length === 5000 }, {
      headers: { 'Cache-Control': 'private, no-store' },
    });
  } catch (error) {
    console.error('[finance-report] failed', { type: error instanceof Error ? error.name : 'UnknownError' });
    return NextResponse.json({ error: 'Relatório financeiro indisponível.' }, { status: 503 });
  }
}
