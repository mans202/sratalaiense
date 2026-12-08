import { NextRequest, NextResponse } from 'next/server';
import { activateMonthlyCharges } from '../../../../lib/finance-monthly-activation';
import { sessionContext } from '../../../../lib/session';
import { financeOriginAllowed } from '../../../../lib/finance-origin';

// Explicit, repeatable reconciliation of monthly charge states. No payments are created.
export async function POST(request: NextRequest) {
  const session = await sessionContext();
  const user = session?.user;
  if (!user) return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  // This operation updates charges across all clubs; never expose it to a club-local role.
  if (user.role !== 'SUPER_ADMIN' || session?.impersonator) return NextResponse.json({ error: 'Acesso negado.' }, { status: 403 });
  if (!financeOriginAllowed(request)) return NextResponse.json({ error: 'Origem não autorizada.' }, { status: 403 });
  try {
    const result = await activateMonthlyCharges(new Date(), user.id);
    return NextResponse.json(result);
  } catch (error) {
    console.error('[finance] monthly_activation_failed', { type: error instanceof Error ? error.name : 'UnknownError' });
    return NextResponse.json({ error: 'Não foi possível atualizar mensalidades.' }, { status: 503 });
  }
}
