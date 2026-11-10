import { currentClubScope } from '../../../../lib/tenant-context';
import { financeOriginAllowed } from '../../../../lib/finance-origin';
import { NextRequest, NextResponse } from 'next/server';
import { currentUser, sessionContext } from '../../../../lib/session';
import { validAmountCents } from '../../../../lib/finance-policy';
import { recordFinancePayment } from '../../../../lib/finance-payment';
import { canPerformClubAction } from '../../../../lib/club-permissions';
import type { FinancePaymentMethod } from '@prisma/client';

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });
const methods: FinancePaymentMethod[] = ['CASH', 'BANK_TRANSFER', 'MBWAY', 'OTHER'];

export async function POST(request: NextRequest) {
  try {
    const user = await currentUser();
    if (!user) return fail('Não autenticado.', 401);
    const session = await sessionContext();
    const globalAdmin = user.role === 'SUPER_ADMIN' && !session?.impersonator;
    const scope = globalAdmin ? null : await currentClubScope(user.id);
    if (!globalAdmin && !scope) return fail('Clube não autorizado.', 403);
    if (session?.impersonator) return fail('Acesso negado durante impersonação.', 403);
    if (!globalAdmin && !await canPerformClubAction({
      userId: user.id, clubId: scope!.clubId, role: scope!.role, area: 'FINANCE', action: 'CREATE',
    })) return fail('Sem permissão para registar pagamentos neste clube.', 403);
    if (!financeOriginAllowed(request)) return fail('Origem não autorizada.', 403);
    const key = request.headers.get('idempotency-key');
    if (!key || !/^[A-Za-z0-9_-]{8,100}$/.test(key)) return fail('Chave de pagamento obrigatória.', 400);
    const body = await request.json().catch(() => null);
    if (!body || typeof body.chargeId !== 'string' || !validAmountCents(body.amountCents) ||
        !methods.includes(body.method)) return fail('Dados de pagamento inválidos.', 400);
    if (body.reference !== undefined && body.reference !== null && typeof body.reference !== 'string')
      return fail('Referência inválida.', 400);
    const reference = typeof body.reference === 'string' ? body.reference.trim() || null : null;
    if (reference && reference.length > 120) return fail('Referência demasiado longa.', 400);
    const paidAt = body.paidAt === undefined ? new Date() :
      typeof body.paidAt === 'string' ? new Date(body.paidAt) : new Date(NaN);
    if (Number.isNaN(paidAt.getTime())) return fail('Data de pagamento inválida.', 400);
    const result = await recordFinancePayment({
      chargeId: body.chargeId, ...(scope ? { clubId: scope.clubId } : {}), amountCents: body.amountCents, method: body.method,
      reference, paidAt, recordedById: user.id, idempotencyKey: key,
    });
    if ('error' in result) return fail(result.error ?? 'Pagamento não aceite.', result.status ?? 409);
    return NextResponse.json({ payment: { id: result.payment.id, chargeId: result.payment.chargeId, amountCents: result.payment.amountCents, method: result.payment.method, paidAt: result.payment.paidAt }, replayed: result.replayed }, { status: result.replayed ? 200 : 201 });
  } catch (error) {
    console.error('[finance] payment_failed', { type: error instanceof Error ? error.name : 'UnknownError' });
    return fail('Serviço financeiro indisponível.', 503);
  }
}
