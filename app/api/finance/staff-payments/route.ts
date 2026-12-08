import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '../../../../lib/db';
import { sessionContext } from '../../../../lib/session';
import { currentClubScope } from '../../../../lib/tenant-context';
import { validAmountCents } from '../../../../lib/finance-policy';
import { financeOriginAllowed } from '../../../../lib/finance-origin';
import { canPerformClubAction } from '../../../../lib/club-permissions';
import { writeSportsAudit } from '../../../../lib/sports-audit';

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });
const staffRoles = ['CLUB_MANAGER', 'ADMIN', 'COORDINATOR', 'ADMINISTRATIVE', 'COACH'] as const;

export async function GET() {
  try {
    const session = await sessionContext();
    if (!session || session.impersonator) return fail('Acesso negado.', 403);
    const global = session.user.role === 'SUPER_ADMIN';
    const scope = global ? null : await currentClubScope(session.user.id);
    if (!global && !scope) return fail('Clube não autorizado.', 403);
    if (scope?.role === 'GUARDIAN') return fail('Acesso negado.', 403);
    if (!global && !await canPerformClubAction({ userId: session.user.id, clubId: scope!.clubId, role: scope!.role, area: 'FINANCE', action: 'VIEW' })) return fail('Sem permissão para consultar pagamentos ao staff.', 403);

    const [payments, staff, clubs] = await Promise.all([
      prisma.staffPayment.findMany({
        where: scope ? { clubId: scope.clubId } : {},
        select: {
          id: true, clubId: true, description: true, amountCents: true, currency: true,
          period: true, paidAt: true, reference: true, createdAt: true,
          recipient: { select: { id: true, name: true, email: true } },
          recordedBy: { select: { id: true, name: true, email: true } },
          club: { select: { name: true } },
        },
        orderBy: [{ paidAt: 'desc' }, { createdAt: 'desc' }],
        take: 200,
      }),
      prisma.user.findMany({
        where: {
          isActive: true,
          clubMemberships: {
            some: {
              isActive: true, role: { in: [...staffRoles] },
              ...(scope ? { clubId: scope.clubId } : { club: { isActive: true } }),
            },
          },
        },
        select: {
          id: true, name: true, email: true, role: true,
          clubMemberships: { where: { isActive: true, role: { in: [...staffRoles] } }, select: { clubId: true, role: true } },
        },
        orderBy: [{ name: 'asc' }, { email: 'asc' }],
        take: 500,
      }),
      global ? prisma.club.findMany({ where: { isActive: true }, select: { id: true, name: true }, orderBy: { name: 'asc' } }) : Promise.resolve([]),
    ]);
    return NextResponse.json({ payments, staff, clubs, global }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('[staff-payments] list_failed', { type: error instanceof Error ? error.name : 'UnknownError' });
    return fail('Não foi possível carregar os pagamentos ao staff.', 503);
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await sessionContext();
    if (!session || session.impersonator) return fail('Acesso negado.', 403);
    const global = session.user.role === 'SUPER_ADMIN';
    const scope = global ? null : await currentClubScope(session.user.id);
    if (!global && !scope) return fail('Clube não autorizado.', 403);
    if (scope?.role === 'GUARDIAN') return fail('Acesso negado.', 403);
    if (!global && !await canPerformClubAction({ userId: session.user.id, clubId: scope!.clubId, role: scope!.role, area: 'FINANCE', action: 'CREATE' })) return fail('Sem permissão para registar pagamentos ao staff.', 403);
    if (!financeOriginAllowed(request)) return fail('Origem não autorizada.', 403);

    const body = await request.json().catch(() => null);
    const recipientId = typeof body?.recipientId === 'string' ? body.recipientId.trim() : '';
    const clubId = scope?.clubId ?? (global && typeof body?.clubId === 'string' ? body.clubId.trim() : '');
    const description = typeof body?.description === 'string' ? body.description.trim() : '';
    const period = body?.period === '' || body?.period == null ? null : body.period;
    const reference = body?.reference === '' || body?.reference == null ? null : body.reference;
    if (!clubId || !recipientId || description.length < 2 || description.length > 180 ||
        !validAmountCents(body?.amountCents) ||
        (period !== null && (typeof period !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(period))) ||
        (reference !== null && (typeof reference !== 'string' || reference.trim().length > 120)))
      return fail('Dados do pagamento inválidos.', 400);

    const paidAtText = typeof body?.paidAt === 'string' ? body.paidAt : '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(paidAtText)) return fail('Data de pagamento inválida.', 400);
    const paidAt = new Date(paidAtText + 'T12:00:00.000Z');
    if (Number.isNaN(paidAt.getTime()) || paidAt.toISOString().slice(0, 10) !== paidAtText)
      return fail('Data de pagamento inválida.', 400);

    if (scope && clubId !== scope.clubId) return fail('Clube não autorizado.', 403);
    const club = await prisma.club.findFirst({ where: { id: clubId, isActive: true }, select: { id: true } });
    if (!club) return fail('Clube não encontrado.', 404);
    const membership = await prisma.clubMembership.findFirst({
      where: { clubId, userId: recipientId, isActive: true, role: { in: [...staffRoles] }, club: { isActive: true }, user: { isActive: true } },
      select: { userId: true },
    });
    if (!membership) return fail('O destinatário tem de ser um membro ativo do staff deste clube.', 400);

    const key = request.headers.get('idempotency-key');
    if (!key || !/^[A-Za-z0-9_-]{8,100}$/.test(key)) return fail('Chave idempotente obrigatória.', 400);
    const existing = await prisma.staffPayment.findUnique({ where: { idempotencyKey: key } });
    if (existing) {
      if (existing.clubId !== clubId || existing.recipientId !== recipientId ||
          existing.amountCents !== body.amountCents || existing.description !== description ||
          existing.period !== period || existing.paidAt.toISOString().slice(0, 10) !== paidAtText)
        return fail('A chave já foi utilizada para outro pagamento.', 409);
      return NextResponse.json({ payment: { id: existing.id }, replayed: true });
    }

    const payment = await prisma.$transaction(async tx => {
      const created = await tx.staffPayment.create({
        data: {
          clubId, recipientId, recordedById: session.user.id, description,
          amountCents: body.amountCents, period, paidAt,
          reference: typeof reference === 'string' ? reference.trim() || null : null,
          idempotencyKey: key,
        },
        select: { id: true, clubId: true, recipientId: true, description: true, amountCents: true, period: true, paidAt: true },
      });
      await writeSportsAudit(tx, { clubId, actorId: session.user.id, entityType: 'STAFF_PAYMENT', entityId: created.id, action: 'CREATED', after: { recipientId: created.recipientId, amountCents: created.amountCents, period: created.period, paidAt: created.paidAt } });
      return created;
    });
    return NextResponse.json({ payment, replayed: false }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'P2002')
      return fail('Pagamento já registado.', 409);
    console.error('[staff-payments] create_failed', { type: error instanceof Error ? error.name : 'UnknownError' });
    return fail('Não foi possível registar o pagamento.', 503);
  }
}
