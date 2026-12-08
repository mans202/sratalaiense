import { currentClubScope } from '../../../../lib/tenant-context';
import { financeOriginAllowed } from '../../../../lib/finance-origin';
import { NextRequest, NextResponse } from 'next/server';
import { put, del } from '@vercel/blob';
import { randomUUID } from 'node:crypto';
import { prisma } from '../../../../lib/db';
import { currentUser, sessionContext } from '../../../../lib/session';

import { MAX_FINANCE_RECEIPT_BYTES, detectReceiptMime, receiptExtension } from '../../../../lib/finance-receipt';
import { canPerformClubAction } from '../../../../lib/club-permissions';
import { writeSportsAudit } from '../../../../lib/sports-audit';

export const runtime = 'nodejs';
const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function POST(request: NextRequest) {
  try {
    const user = await currentUser();
    if (!user) return fail('Não autenticado.', 401);
    const session = await sessionContext();
    if (!session || session.impersonator) return fail('Acesso negado.', 403);
    const global = user.role === 'SUPER_ADMIN';
    const scope = global ? null : await currentClubScope(user.id);
    if (!global && !scope) return fail('Clube não autorizado.', 403);
    if (scope?.role === 'GUARDIAN') return fail('Acesso negado.', 403);
    if (!global && !await canPerformClubAction({ userId: user.id, clubId: scope!.clubId, role: scope!.role, area: 'FINANCE', action: 'UPDATE' })) return fail('Sem permissão para gerir comprovativos.', 403);
    if (!financeOriginAllowed(request)) return fail('Origem não autorizada.', 403);
    if (request.headers.get('x-sra-finance-upload') !== '1') return fail('Pedido não autorizado.', 403);
    if (Number(request.headers.get('content-length') || 0) > MAX_FINANCE_RECEIPT_BYTES + 1024 * 1024)
      return fail('Ficheiro demasiado grande.', 413);

    const token = process.env.FINANCE_PRIVATE_BLOB_READ_WRITE_TOKEN;
    if (!token || token === process.env.BLOB_READ_WRITE_TOKEN)
      return fail('Armazenamento privado não configurado.', 503);

    const form = await request.formData();
    const paymentId = form.get('paymentId');
    const file = form.get('file');
    if (typeof paymentId !== 'string' || !paymentId.trim() || !(file instanceof File))
      return fail('Pagamento e ficheiro obrigatórios.', 400);
    if (file.size < 1 || file.size > MAX_FINANCE_RECEIPT_BYTES)
      return fail('Ficheiro inválido ou superior a 4 MB.', 400);
    const bytes = new Uint8Array(await file.arrayBuffer());
    const mime = detectReceiptMime(bytes);
    if (!mime || mime !== file.type)
      return fail('Comprovativo inválido. Usa PDF, PNG, JPEG ou WebP.', 400);

    const payment = await prisma.financePayment.findUnique({
      where: { id: paymentId, ...(scope ? { clubId: scope.clubId } : {}) },
      select: { id: true, clubId: true, chargeId: true, amountCents: true, receiptBlobPath: true },
    });
    if (!payment) return fail('Pagamento não encontrado.', 404);
    if (payment.receiptBlobPath) return fail('Já existe um comprovativo.', 409);

    const pathname = 'finance/receipts/' + (scope ? scope.clubId + '/' : '') + payment.id + '/' + randomUUID() + '.' + receiptExtension(mime);
    const blob = await put(pathname, Buffer.from(bytes), {
      access: 'private',
      token,
      contentType: mime,
      addRandomSuffix: false,
      allowOverwrite: false,
    });
    try {
      const updated = await prisma.$transaction(async tx => {
        const result = await tx.financePayment.updateMany({
          where: { id: payment.id, receiptBlobPath: null, ...(scope ? { clubId: scope.clubId } : {}) },
          data: { receiptBlobPath: blob.pathname },
        });
        if (result.count !== 1) return false;
        await writeSportsAudit(tx, { clubId: payment.clubId ?? scope?.clubId ?? null, actorId: user.id, entityType: 'FINANCE_PAYMENT', entityId: payment.id, action: 'RECEIPT_UPLOADED', after: { hasReceipt: true }, metadata: { chargeId: payment.chargeId, amountCents: payment.amountCents, mimeType: mime, sizeBytes: file.size } });
        return true;
      });
      if (!updated) {
        await del(blob.pathname, { token });
        return fail('Já existe um comprovativo.', 409);
      }
    } catch (error) {
      try { await del(blob.pathname, { token }); } catch { /* Reconcile orphan in storage audit. */ }
      throw error;
    }
    return NextResponse.json({ uploaded: true }, { status: 201 });
  } catch (error) {
    console.error('[finance-receipt] upload_failed', { type: error instanceof Error ? error.name : 'UnknownError' });
    return fail('Não foi possível guardar o comprovativo.', 503);
  }
}
