import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '../../../../lib/db';
import { currentUser, sessionContext } from '../../../../lib/session';
import { canManageFinance } from '../../../../lib/finance-policy';
import { currentClubScope } from '../../../../lib/tenant-context';
import { financeReportRows } from '../../../../lib/finance-report';
import { canPerformClubAction } from '../../../../lib/club-permissions';

export async function GET(request: NextRequest) {
  try {
    const user = await currentUser();
    if (!user) return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
    const session = await sessionContext();
    if (!session || session.impersonator) return NextResponse.json({ error: 'Acesso negado.' }, { status: 403 });
    const global = user.role === 'SUPER_ADMIN';
    const scope = global ? null : await currentClubScope(user.id);
    if (!global && !scope) return NextResponse.json({ error: 'Clube não autorizado.' }, { status: 403 });
    if (!canManageFinance(scope?.role ?? user.role)) return NextResponse.json({ error: 'Acesso negado.' }, { status: 403 });
    if (!global && !await canPerformClubAction({ userId: user.id, clubId: scope!.clubId, role: scope!.role, area: 'FINANCE', action: 'VIEW' })) return NextResponse.json({ error: 'Sem permissão para consultar relatórios financeiros.' }, { status: 403 });
    const season = request.nextUrl.searchParams.get('season');
    if (season && !/^\d{4}\/\d{4}$/.test(season))
      return NextResponse.json({ error: 'Época inválida.' }, { status: 400 });
    const charges = await prisma.financeCharge.findMany({
      where: { ...(season ? { recurrence: { season } } : {}), ...(scope ? { clubId: scope.clubId } : {}) },
      select: {
        id: true, athleteId: true, description: true, period: true, amountCents: true,
        dueAt: true, status: true, recurrenceId: true,
        athlete: { select: { name: true } },
        recurrence: { select: { season: true } },
        payments: { ...(scope ? { where: { clubId: scope.clubId } } : {}), select: { amountCents: true, validationStatus: true } },
      },
      orderBy: [{ dueAt: 'asc' }, { id: 'asc' }],
      take: 5000,
    });
    const rows = financeReportRows(charges.map(({ athlete, recurrence, ...charge }) => ({ ...charge, season: recurrence?.season || null, athleteName: athlete.name })));
    const totals = rows.reduce((t, row) => ({
      billedCents: t.billedCents + (row.status === 'CANCELLED' ? 0 : row.amountCents),
      paidCents: t.paidCents + row.paidCents,
      pendingCents: t.pendingCents + row.pendingCents,
      outstandingCents: t.outstandingCents + row.outstandingCents,
      dueCents: t.dueCents + row.dueCents,
      futureCents: t.futureCents + row.futureCents,
      overdueCents: t.overdueCents + (row.overdue ? row.outstandingCents : 0),
    }), { billedCents: 0, paidCents: 0, pendingCents: 0, outstandingCents: 0, dueCents: 0, futureCents: 0, overdueCents: 0 });
    return NextResponse.json({ totals, rows, truncated: charges.length === 5000 }, {
      headers: { 'Cache-Control': 'private, no-store' },
    });
  } catch (error) {
    console.error('[finance-report] failed', { type: error instanceof Error ? error.name : 'UnknownError' });
    return NextResponse.json({ error: 'Relatório financeiro indisponível.' }, { status: 503 });
  }
}
