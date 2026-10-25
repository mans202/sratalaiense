import { NextResponse } from 'next/server';
import { prisma } from '../../../../lib/db';
import { currentUser } from '../../../../lib/session';
import { canValidateFinancePayment } from '../../../../lib/finance-policy';

export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  if (!canValidateFinancePayment(user.role)) return NextResponse.json({ error: 'Acesso negado.' }, { status: 403 });
  const payments = await prisma.financePayment.findMany({
    where: { validationStatus: 'PENDING' },
    select: { id: true, amountCents: true, paidAt: true, method: true,
      charge: { select: { id: true, description: true, athlete: { select: { id: true, name: true } } } },
      submittedBy: { select: { name: true, email: true } },
      receiptBlobPath: true },
    orderBy: { createdAt: 'asc' }, take: 200,
  });
  return NextResponse.json({ payments: payments.map(({ receiptBlobPath, ...p }) => ({ ...p, hasReceipt: !!receiptBlobPath })) });
}
