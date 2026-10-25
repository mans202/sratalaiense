import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '../../../../lib/db';
import { currentUser } from '../../../../lib/session';
import { canManageFinance } from '../../../../lib/finance-policy';
import { financeOriginAllowed } from '../../../../lib/finance-origin';
import { duePeriods } from '../../../../lib/finance-recurrence';

// Explicit, repeatable reconciliation of monthly charge states. No payments are created.
export async function POST(request: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  if (!canManageFinance(user.role)) return NextResponse.json({ error: 'Acesso negado.' }, { status: 403 });
  if (!financeOriginAllowed(request)) return NextResponse.json({ error: 'Origem não autorizada.' }, { status: 403 });
  try {
    const cutoff = duePeriods();
    const result = await prisma.financeCharge.updateMany({
      where: { recurrenceId: { not: null }, period: { lte: cutoff }, status: 'PENDING' },
      data: { status: 'OPEN' },
    });
    return NextResponse.json({ updated: result.count, through: cutoff });
  } catch (error) {
    console.error('[finance] monthly_activation_failed', { type: error instanceof Error ? error.name : 'UnknownError' });
    return NextResponse.json({ error: 'Não foi possível atualizar mensalidades.' }, { status: 503 });
  }
}
