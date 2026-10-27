import { prisma } from './db';
import { paymentWithinBalance } from './finance-policy';
import type { FinancePaymentMethod } from '@prisma/client';

export type PaymentInput = {
  chargeId: string;
  clubId?: string;
  amountCents: number;
  method: FinancePaymentMethod;
  reference: string | null;
  paidAt: Date;
  recordedById: string;
  idempotencyKey: string;
};

export async function recordFinancePayment(input: PaymentInput) {
  try {
    return await prisma.$transaction(async (tx) => {
      // Lock the charge before checking the sum to prevent concurrent overpayment.
      await tx.$queryRaw`SELECT "id" FROM "FinanceCharge" WHERE "id" = ${input.chargeId} AND (${input.clubId ?? null}::text IS NULL OR "clubId" = ${input.clubId ?? null}) FOR UPDATE`;
      const existing = await tx.financePayment.findUnique({
        where: { recordedById_idempotencyKey: { recordedById: input.recordedById, idempotencyKey: input.idempotencyKey } },
      });
      if (existing) {
        if (input.clubId && existing.clubId !== input.clubId) return { error: 'Pagamento não encontrado.', status: 404 } as const;
        if (existing.chargeId !== input.chargeId || existing.amountCents !== input.amountCents ||
            existing.method !== input.method || existing.reference !== input.reference)
          return { error: 'Chave de repetição utilizada para outro pagamento.', status: 409 } as const;
        return { payment: existing, replayed: true } as const;
      }
      const charge = await tx.financeCharge.findUnique({
        where: { id: input.chargeId },
        include: { payments: { where: { validationStatus: { in: ['CONFIRMED', 'PENDING'] } }, select: { amountCents: true, validationStatus: true } } },
      });
      if (!charge || (input.clubId && charge.clubId !== input.clubId)) return { error: 'Cobrança não encontrada.', status: 404 } as const;
      if (charge.status === 'CANCELLED') return { error: 'Cobrança anulada.', status: 409 } as const;
      const reserved = charge.payments.reduce((sum, p) => sum + p.amountCents, 0);
      const paid = charge.payments.filter(p => p.validationStatus === 'CONFIRMED').reduce((sum, p) => sum + p.amountCents, 0);
      if (!paymentWithinBalance(input.amountCents, charge.amountCents, reserved))
        return { error: 'O pagamento excede o saldo em dívida.', status: 409 } as const;
      const { clubId, ...paymentInput } = input;
      const payment = await tx.financePayment.create({ data: { ...paymentInput, ...(clubId ? { clubId } : {}) } });
      await tx.financeCharge.update({
        where: { id: charge.id },
        data: { status: paid + input.amountCents === charge.amountCents ? 'PAID' : 'PARTIALLY_PAID' },
      });
      return { payment, replayed: false } as const;
    });
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'P2002')
      return { error: 'Chave de pagamento já utilizada.', status: 409 } as const;
    throw error;
  }
}
