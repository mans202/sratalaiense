import { NextRequest, NextResponse } from 'next/server';
import { get } from '@vercel/blob';
import { prisma } from '../../../../../lib/db';
import { currentUser, sessionContext } from '../../../../../lib/session';
import { currentClubScope } from '../../../../../lib/tenant-context';
import { canManageFinance } from '../../../../../lib/finance-policy';
import { canPerformClubAction } from '../../../../../lib/club-permissions';

export const runtime = 'nodejs';
const fail = (error: string, status: number) => NextResponse.json({ error }, { status, headers: { 'Cache-Control': 'private, no-store' } });

export async function GET(_request: NextRequest, context: { params: Promise<{ paymentId: string }> }) {
  try {
    const user = await currentUser();
    if (!user) return fail('Não autenticado.', 401);
    const session = await sessionContext();
    const global = user.role === 'SUPER_ADMIN' && !session?.impersonator;
    const scope = global ? null : await currentClubScope(user.id);
    if (!global && !scope) return fail('Comprovativo não encontrado.', 404);
    if (!global && !await canPerformClubAction({ userId: user.id, clubId: scope!.clubId, role: scope!.role, area: 'FINANCE', action: 'VIEW' })) return fail('Comprovativo não encontrado.', 404);
    const { paymentId } = await context.params;
    if (!paymentId || user.role === 'COACH') return fail('Comprovativo não encontrado.', 404);

    const payment = await prisma.financePayment.findUnique({
      where: { id: paymentId, ...(scope ? { clubId: scope.clubId } : {}) },
      select: { clubId: true, receiptBlobPath: true, charge: { select: { athleteId: true } } },
    });
    if (!payment || !payment.receiptBlobPath) return fail('Comprovativo não encontrado.', 404);
    if (!canManageFinance(scope?.role ?? user.role)) {
      if (user.role !== 'GUARDIAN') return fail('Comprovativo não encontrado.', 404);
      const link = await prisma.guardianLink.findUnique({
        where: { userId_athleteId: { userId: user.id, athleteId: payment.charge.athleteId } },
        select: { athleteId: true },
      });
      if (!link) return fail('Comprovativo não encontrado.', 404);
    }
    const legacyPath = 'finance/receipts/' + paymentId + '/';
    const tenantPath = payment.clubId ? 'finance/receipts/' + payment.clubId + '/' + paymentId + '/' : null;
    if (!payment.receiptBlobPath.startsWith(legacyPath) && !(tenantPath && payment.receiptBlobPath.startsWith(tenantPath)))
      return fail('Comprovativo não encontrado.', 404);
    const token = process.env.FINANCE_PRIVATE_BLOB_READ_WRITE_TOKEN;
    if (!token || token === process.env.BLOB_READ_WRITE_TOKEN)
      return fail('Armazenamento privado não configurado.', 503);

    const result = await get(payment.receiptBlobPath, { access: 'private', token });
    if (!result || result.statusCode !== 200) return fail('Comprovativo não encontrado.', 404);
    const contentType = ['application/pdf','image/png','image/jpeg','image/webp'].includes(result.blob.contentType)
      ? result.blob.contentType : 'application/octet-stream';
    const extension = contentType === 'application/pdf' ? 'pdf' : contentType === 'image/png' ? 'png' : contentType === 'image/jpeg' ? 'jpg' : contentType === 'image/webp' ? 'webp' : 'bin';
    return new NextResponse(result.stream, {
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': 'attachment; filename="comprovativo.' + extension + '"',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, no-store',
        'Content-Security-Policy': 'sandbox',
      },
    });
  } catch (error) {
    console.error('[finance-receipt] download_failed', { type: error instanceof Error ? error.name : 'UnknownError' });
    return fail('Não foi possível obter o comprovativo.', 503);
  }
}
