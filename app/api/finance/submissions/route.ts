import { NextRequest, NextResponse } from 'next/server';
import { put, del } from '@vercel/blob';
import { randomUUID } from 'node:crypto';
import { prisma } from '../../../../lib/db';
import { currentUser } from '../../../../lib/session';
import { currentClubScope } from '../../../../lib/tenant-context';
import { financeOriginAllowed } from '../../../../lib/finance-origin';
import { canSubmitFinanceReceipt, validAmountCents } from '../../../../lib/finance-policy';
import { detectReceiptMime, receiptExtension, MAX_FINANCE_RECEIPT_BYTES } from '../../../../lib/finance-receipt';
import { Prisma } from '@prisma/client';
import { canPerformClubAction } from '../../../../lib/club-permissions';
import { writeSportsAudit } from '../../../../lib/sports-audit';

export const runtime = 'nodejs';
const fail = (error: string, status: number) => NextResponse.json({ error }, { status });
export async function POST(request: NextRequest) {
  const user = await currentUser();
  if (!user) return fail('Não autenticado.', 401);
  if (!canSubmitFinanceReceipt(user.role)) return fail('Acesso negado.', 403);
  const scope = await currentClubScope(user.id);
  if (!scope || scope.role !== 'GUARDIAN') return fail('Clube não autorizado.', 403);
  if (!await canPerformClubAction({ userId: user.id, clubId: scope.clubId, role: scope.role, area: 'FINANCE', action: 'CREATE' })) return fail('Sem permissão para submeter comprovativos.', 403);
  if (!financeOriginAllowed(request) || request.headers.get('x-sra-finance-upload') !== '1')
    return fail('Pedido não autorizado.', 403);
  if (Number(request.headers.get('content-length') || 0) > MAX_FINANCE_RECEIPT_BYTES + 1024 * 1024)
    return fail('Ficheiro demasiado grande.', 413);
  const form = await request.formData().catch(() => null);
  const chargeId = form?.get('chargeId');
  const file = form?.get('file');
  const amount = Number(form?.get('amountCents'));
  const method = form?.get('method');
  if (typeof chargeId !== 'string' || !validAmountCents(amount) || !(file instanceof File) ||
      (method !== 'BANK_TRANSFER' && method !== 'CASH'))
    return fail('Dados de pagamento inválidos.', 400);
  if (file.size < 1 || file.size > MAX_FINANCE_RECEIPT_BYTES) return fail('Ficheiro inválido.', 400);
  const link = await prisma.guardianLink.findFirst({ where: { userId: user.id, athlete: { clubId: scope.clubId, financeCharges: { some: { id: chargeId, clubId: scope.clubId } } } }, select: { athleteId: true } });
  if (!link) return fail('Cobrança não encontrada.', 404);
  const token = process.env.FINANCE_PRIVATE_BLOB_READ_WRITE_TOKEN;
  if (!token || token === process.env.BLOB_READ_WRITE_TOKEN)
    return fail('Armazenamento privado indisponível.', 503);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const mime = detectReceiptMime(bytes);
  if (!mime || file.type !== mime) return fail('Formato não permitido.', 400);
  const paymentId = randomUUID();
  const blobPath = 'finance/receipts/' + paymentId + '/proof.' + receiptExtension(mime);
  const blob = await put(blobPath, Buffer.from(bytes), { access: 'private', token, contentType: mime, addRandomSuffix: false, allowOverwrite: false });
  try {
    const result = await prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT "id" FROM "FinanceCharge" WHERE "id" = ${chargeId} FOR UPDATE`;
      const charge = await tx.financeCharge.findUnique({ where: { id: chargeId, clubId: scope.clubId }, include: { payments: { select: { amountCents: true, validationStatus: true } } } });
      if (!charge || charge.status === 'CANCELLED' || (charge.recurrenceId && charge.period && charge.period > new Date().toISOString().slice(0, 7))) throw new Error('INVALID_CHARGE');
      const committed = charge.payments.filter(p => p.validationStatus !== 'REJECTED').reduce((sum, p) => sum + p.amountCents, 0);
      if (amount > charge.amountCents - committed) throw new Error('INVALID_BALANCE');
      const created = await tx.financePayment.create({ data: {
        id: paymentId, chargeId, clubId: scope.clubId, amountCents: amount, method, paidAt: new Date(),
        recordedById: user.id, submittedById: user.id, validationStatus: 'PENDING',
        receiptBlobPath: blob.pathname,
      }, select: { id: true, validationStatus: true } });
      await writeSportsAudit(tx, { clubId: scope.clubId, actorId: user.id, entityType: 'FINANCE_PAYMENT', entityId: created.id, action: 'SUBMITTED', after: { chargeId, amountCents: amount, method, validationStatus: created.validationStatus, hasReceipt: true }, metadata: { submittedByRole: user.role } });
      return created;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return NextResponse.json({ payment: result }, { status: 201 });
  } catch (error) {
    try { await del(blob.pathname, { token }); } catch { /* Cleanup retry through storage audit. */ }
    if (error instanceof Error && ['INVALID_CHARGE', 'INVALID_BALANCE'].includes(error.message))
      return fail('Cobrança indisponível ou montante superior ao saldo.', 409);
    return fail('Não foi possível submeter o comprovativo.', 503);
  }
}
