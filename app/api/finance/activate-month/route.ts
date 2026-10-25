import { NextRequest, NextResponse } from 'next/server';
import { activateMonthlyCharges } from '../../../../lib/finance-monthly-activation';
import { currentUser } from '../../../../lib/session';
import { canManageFinance } from '../../../../lib/finance-policy';
import { financeOriginAllowed } from '../../../../lib/finance-origin';

// Explicit, repeatable reconciliation of monthly charge states. No payments are created.
export async function POST(request: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  if (!canManageFinance(user.role)) return NextResponse.json({ error: 'Acesso negado.' }, { status: 403 });
  if (!financeOriginAllowed(request)) return NextResponse.json({ error: 'Origem não autorizada.' }, { status: 403 });
  try {
    const result = await activateMonthlyCharges();
    return NextResponse.json(result);
  } catch (error) {
    console.error('[finance] monthly_activation_failed', { type: error instanceof Error ? error.name : 'UnknownError' });
    return NextResponse.json({ error: 'Não foi possível atualizar mensalidades.' }, { status: 503 });
  }
}
