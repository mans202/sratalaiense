import { NextRequest, NextResponse } from 'next/server';
import { financeOriginAllowed } from '../../../../lib/finance-origin';
import { prisma } from '../../../../lib/db';
import { sessionContext } from '../../../../lib/session';
import { currentClubScope } from '../../../../lib/tenant-context';

import { canPerformClubAction } from '../../../../lib/club-permissions';
import { writeSportsAudit } from '../../../../lib/sports-audit';

export async function GET() {
  const session = await sessionContext();
  const user = session?.user;
  const globalAdmin = user?.role === 'SUPER_ADMIN' && !session?.impersonator;
  const scope = user && !globalAdmin ? await currentClubScope(user.id) : null;
  if (user && !globalAdmin && (!scope || scope.role === 'GUARDIAN')) return NextResponse.json({ error: 'Clube não autorizado.' }, { status: 403 });
  if (!user) return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  if (!globalAdmin && scope?.role === 'GUARDIAN') return NextResponse.json({ error: 'Acesso negado.' }, { status: 403 });
  if (!globalAdmin && !await canPerformClubAction({ userId: user.id, clubId: scope!.clubId, role: scope!.role, area: 'FINANCE', action: 'VIEW' })) return NextResponse.json({ error: 'Sem permissão para consultar validações financeiras.' }, { status: 403 });
  const payments = await prisma.financePayment.findMany({
    where: { validationStatus: 'PENDING', ...(scope ? { clubId: scope.clubId } : {}) },
    select: { id: true, amountCents: true, paidAt: true, method: true, reference: true,
      charge: { select: { id: true, description: true, period: true, athlete: { select: { id: true, name: true } } } },
      submittedBy: { select: { name: true, email: true } },
      receiptBlobPath: true },
    orderBy: { createdAt: 'asc' }, take: 200,
  });
  const monthLabel = (period: string) => new Intl.DateTimeFormat('pt-PT', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(period + '-01T00:00:00Z'));
  return NextResponse.json({ payments: payments.map(({ receiptBlobPath, ...p }) => ({ ...p, charge: { ...p.charge, description: p.charge.period && !p.charge.description.toLocaleLowerCase('pt-PT').includes(monthLabel(p.charge.period)) ? `${p.charge.description} — ${monthLabel(p.charge.period)}` : p.charge.description }, hasReceipt: !!receiptBlobPath })) });
}

export async function POST(request: NextRequest) {
  const session = await sessionContext();
  const user = session?.user;
  if (!user) return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  const globalAdmin = user.role === 'SUPER_ADMIN' && !session?.impersonator;
  const scope = globalAdmin ? null : await currentClubScope(user.id);
  if (!globalAdmin && (!scope || scope.role === 'GUARDIAN')) return NextResponse.json({ error: 'Clube não autorizado.' }, { status: 403 });
  if (!globalAdmin && !await canPerformClubAction({ userId: user.id, clubId: scope!.clubId, role: scope!.role, area: 'FINANCE', action: 'VALIDATE' })) return NextResponse.json({ error: 'Sem permissão para validar pagamentos.' }, { status: 403 });
  if (!financeOriginAllowed(request))
    return NextResponse.json({ error: 'Acesso negado.' }, { status: 403 });
  const body = await request.json().catch(() => null);
  if (!body || typeof body.paymentId !== 'string' || !['CONFIRMED', 'REJECTED'].includes(body.decision))
    return NextResponse.json({ error: 'Decisão inválida.' }, { status: 400 });
  const reason = typeof body.reason === 'string' ? body.reason.trim() : '';
  if (body.decision === 'REJECTED' && (!reason || reason.length > 500))
    return NextResponse.json({ error: 'Indica o motivo da rejeição.' }, { status: 400 });
  try {
    const result = await prisma.$transaction(async tx => {
      const payment = await tx.financePayment.findFirst({ where: { id: body.paymentId, ...(scope ? { clubId: scope.clubId } : {}) }, select: { chargeId: true } });
      if (!payment) return 'NOT_FOUND';
      await tx.$queryRaw`SELECT "id" FROM "FinanceCharge" WHERE "id" = ${payment.chargeId} FOR UPDATE`;
      const charge = await tx.financeCharge.findUnique({ where: { id: payment.chargeId, ...(scope ? { clubId: scope.clubId } : {}) },
        include: { payments: { select: { id: true, amountCents: true, validationStatus: true } } } });
      if (!charge || charge.status === 'CANCELLED') return 'INVALID';
      const target = charge.payments.find(p => p.id === body.paymentId);
      if (!target || target.validationStatus !== 'PENDING') return 'INVALID';
      const confirmed = charge.payments.filter(p => p.validationStatus === 'CONFIRMED').reduce((sum, p) => sum + p.amountCents, 0);
      if (body.decision === 'CONFIRMED' && confirmed + target.amountCents > charge.amountCents) return 'INVALID';
      await tx.financePayment.update({ where: { id: body.paymentId }, data: {
        validationStatus: body.decision as 'CONFIRMED' | 'REJECTED', validatedById: user.id,
        validatedAt: new Date(), rejectionReason: body.decision === 'REJECTED' ? reason : null,
      } });
      const paid = confirmed + (body.decision === 'CONFIRMED' ? target.amountCents : 0);
      const nextChargeStatus = paid >= charge.amountCents ? 'PAID' : paid > 0 ? 'PARTIALLY_PAID' : charge.recurrenceId && charge.period && charge.period > new Date().toISOString().slice(0, 7) ? 'PENDING' : 'OPEN';
      await tx.financeCharge.update({ where: { id: charge.id }, data: { status: nextChargeStatus } });
      await writeSportsAudit(tx, { clubId: charge.clubId ?? scope?.clubId ?? null, actorId: user.id, entityType: 'FINANCE_PAYMENT', entityId: body.paymentId, action: 'VALIDATED', before: { validationStatus: target.validationStatus, chargeStatus: charge.status }, after: { validationStatus: body.decision, chargeStatus: nextChargeStatus }, metadata: { chargeId: charge.id, rejectionReason: body.decision === 'REJECTED' ? reason : null } });
      await writeSportsAudit(tx, { clubId: charge.clubId ?? scope?.clubId ?? null, actorId: user.id, entityType: 'FINANCE_CHARGE', entityId: charge.id, action: 'STATUS_UPDATED', before: { status: charge.status }, after: { status: nextChargeStatus }, metadata: { paymentId: body.paymentId } });
      return 'OK';
    });
    return result === 'OK' ? NextResponse.json({ validated: true }) :
      NextResponse.json({ error: 'Pagamento indisponível para validação.' }, { status: result === 'NOT_FOUND' ? 404 : 409 });
  } catch {
    return NextResponse.json({ error: 'Erro na validação.' }, { status: 503 });
  }
}
