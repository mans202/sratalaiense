import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '../../../../lib/db';
import { sessionContext } from '../../../../lib/session';
import { currentClubScope } from '../../../../lib/tenant-context';
import { financeOriginAllowed } from '../../../../lib/finance-origin';

import { canPerformClubAction } from '../../../../lib/club-permissions';
import { normalizeBankReference, reconciliationInputValid } from '../../../../lib/finance-reconciliation';
import { writeSportsAudit } from '../../../../lib/sports-audit';

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/**
 * Manual bank-statement reconciliation. Only an authorised finance manager
 * may confirm a pending bank transfer after matching its bank reference and
 * exact amount against the bank statement. This does not import bank feeds.
 */
export async function POST(request: NextRequest) {
  try {
    const session = await sessionContext();
    const user = session?.user;
    if (!user) return fail('Não autenticado.', 401);
    const global = user.role === 'SUPER_ADMIN' && !session?.impersonator;
    const scope = global ? null : await currentClubScope(user.id);
    if (!global && (!scope || scope.role === 'GUARDIAN')) return fail('Clube não autorizado.', 403);
    if (!global && !await canPerformClubAction({ userId: user.id, clubId: scope!.clubId, role: scope!.role, area: 'FINANCE', action: 'VALIDATE' })) return fail('Sem permissão para reconciliar pagamentos.', 403);
    if (!financeOriginAllowed(request))
      return fail('Acesso negado.', 403);
    const body = await request.json().catch(() => null);
    if (!reconciliationInputValid(body)) return fail('Dados de reconciliação inválidos.', 400);
    const bankReference = normalizeBankReference(body.bankReference);
    const result = await prisma.$transaction(async tx => {
      const payment = await tx.financePayment.findUnique({
        where: { id: body.paymentId, ...(scope ? { clubId: scope.clubId } : {}) },
        select: { id: true, chargeId: true },
      });
      if (!payment) return 'NOT_FOUND';
      // Serialise attempts using the same reference even across different charges.
      await tx.$queryRaw`SELECT 1 AS "locked" FROM (SELECT pg_advisory_xact_lock(hashtext(${bankReference})::bigint)) AS lock_result`;
      await tx.$queryRaw`SELECT "id" FROM "FinanceCharge" WHERE "id" = ${payment.chargeId} FOR UPDATE`;
      const charge = await tx.financeCharge.findUnique({
        where: { id: payment.chargeId, ...(scope ? { clubId: scope.clubId } : {}) },
        include: { payments: { select: { id: true, amountCents: true, method: true, reference: true, validationStatus: true } } },
      });
      if (!charge || charge.status === 'CANCELLED') return 'INVALID';
      const target = charge.payments.find(p => p.id === payment.id);
      if (!target || target.method !== 'BANK_TRANSFER' || target.validationStatus !== 'PENDING')
        return 'INVALID';
      if (target.amountCents !== body.amountCents) return 'AMOUNT';
      // Preserve guardian-submitted references; never silently overwrite them.
      if (target.reference && normalizeBankReference(target.reference) !== bankReference) return 'REFERENCE';
      const alreadyMatched = await tx.financePayment.findFirst({
        where: { id: { not: target.id }, ...(scope ? { clubId: scope.clubId } : {}), method: 'BANK_TRANSFER', validationStatus: 'CONFIRMED', reference: { equals: bankReference, mode: 'insensitive' } },
        select: { id: true },
      });
      if (alreadyMatched) return 'DUPLICATE';
      const confirmed = charge.payments.filter(p => p.validationStatus === 'CONFIRMED').reduce((sum, p) => sum + p.amountCents, 0);
      if (confirmed + target.amountCents > charge.amountCents) return 'AMOUNT';
      await tx.financePayment.update({
        where: { id: target.id },
        data: { validationStatus: 'CONFIRMED', reference: bankReference, validatedById: user.id, validatedAt: new Date(), rejectionReason: null },
      });
      await tx.financeReconciliationEvent.create({ data: {
        paymentId: target.id, actorId: user.id, bankReference,
        amountCents: target.amountCents, action: 'CONFIRMED',
      } });
      const paid = confirmed + target.amountCents;
      const nextChargeStatus = paid >= charge.amountCents ? 'PAID' : 'PARTIALLY_PAID';
      await tx.financeCharge.update({ where: { id: charge.id }, data: { status: nextChargeStatus } });
      await writeSportsAudit(tx, { clubId: charge.clubId ?? scope?.clubId ?? null, actorId: user.id, entityType: 'FINANCE_PAYMENT', entityId: target.id, action: 'RECONCILED', before: { validationStatus: target.validationStatus, reference: target.reference, chargeStatus: charge.status }, after: { validationStatus: 'CONFIRMED', reference: bankReference, chargeStatus: nextChargeStatus }, metadata: { chargeId: charge.id, amountCents: target.amountCents } });
      await writeSportsAudit(tx, { clubId: charge.clubId ?? scope?.clubId ?? null, actorId: user.id, entityType: 'FINANCE_CHARGE', entityId: charge.id, action: 'STATUS_UPDATED', before: { status: charge.status }, after: { status: nextChargeStatus }, metadata: { paymentId: target.id } });
      return 'OK';
    });
    if (result === 'OK') return NextResponse.json({ reconciled: true });
    const messages: Record<string, string> = {
      NOT_FOUND: 'Pagamento não encontrado.',
      INVALID: 'A transferência já foi processada ou não pode ser reconciliada.',
      AMOUNT: 'O valor não coincide com a transferência ou excede o saldo.',
      REFERENCE: 'A referência indicada não coincide com a referência submetida. Valida manualmente antes de confirmar.',
      DUPLICATE: 'Esta referência bancária já está associada a um pagamento confirmado.',
    };
    return fail(messages[result] || 'Reconciliação não permitida.', result === 'NOT_FOUND' ? 404 : 409);
  } catch (error) {
    console.error('[finance-reconciliation] failed', { type: error instanceof Error ? error.name : 'UnknownError' });
    return fail('Serviço de reconciliação indisponível.', 503);
  }
}
