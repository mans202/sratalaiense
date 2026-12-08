import { currentClubScope } from '../../../lib/tenant-context';
import { monthState } from '../../../lib/finance-recurrence';
import { financeOriginAllowed } from '../../../lib/finance-origin';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '../../../lib/db';
import { currentUser, sessionContext } from '../../../lib/session';
import { canViewAthleteFinance, validAmountCents } from '../../../lib/finance-policy';
import { canPerformClubAction } from '../../../lib/club-permissions';
import { writeSportsAudit } from '../../../lib/sports-audit';


/** Authorization never depends on the multi-club rollout flag. */
async function secureClubScope(userId:string){
 const session=await sessionContext();
 if(!session||session.user.id!==userId)return {allowed:false,scope:null};
 if(session.impersonator)return {allowed:false,scope:null};
 if(session.user.role==='SUPER_ADMIN')return {allowed:true,scope:null};
 const scope=await currentClubScope(userId);
 return {allowed:!!scope,scope};
}
const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function GET(request: NextRequest) {
  try {
    const user = await currentUser();
    if (!user) return fail('Não autenticado.', 401);
    const {scope,allowed} = await secureClubScope(user.id);
    if (!allowed) return fail('Clube não autorizado.', 403);
    if (user.role !== 'SUPER_ADMIN' && !await canPerformClubAction({ userId: user.id, clubId: scope!.clubId, role: scope!.role, area: 'FINANCE', action: 'VIEW' })) return fail('Sem permissão para consultar o financeiro.', 403);
    const athleteId = request.nextUrl.searchParams.get('athleteId');
    if (!athleteId) return fail('Atleta obrigatório.', 400);
    const effectiveRole = scope?.role ?? user.role;
    const linked = effectiveRole === 'GUARDIAN'
      ? await prisma.guardianLink.findMany({ where: { userId: user.id, ...(scope ? { athlete: { clubId: scope.clubId } } : {}) }, select: { athleteId: true } })
      : [];
    if (effectiveRole === 'GUARDIAN' && !canViewAthleteFinance(effectiveRole, linked.map(x => x.athleteId), athleteId))
      return fail('Acesso negado.', 403);
    const charges = await prisma.financeCharge.findMany({
      where: { athleteId, ...(scope ? { clubId: scope.clubId } : {}) },
      select: {
        id: true, athleteId: true, description: true, period: true, amountCents: true,
        currency: true, dueAt: true, status: true, recurrenceId: true, createdAt: true, updatedAt: true,
        payments: { ...(scope ? { where: { clubId: scope.clubId } } : {}), select: { id: true, amountCents: true, paidAt: true, method: true, receiptBlobPath: true, validationStatus: true, rejectionReason: true } },
      },
      orderBy: { dueAt: 'desc' },
      take: 100,
    });
    const monthLabel = (period: string) => new Intl.DateTimeFormat('pt-PT', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(period + '-01T00:00:00Z'));
    return NextResponse.json({
      charges: charges.map(({ payments, ...charge }) => ({
        ...charge,
        description: charge.period && !charge.description.toLocaleLowerCase('pt-PT').includes(monthLabel(charge.period)) ? `${charge.description} — ${monthLabel(charge.period)}` : charge.description,
        paidCents: payments.reduce((sum, p) => sum + (p.validationStatus === 'CONFIRMED' ? p.amountCents : 0), 0),
        status: charge.status === 'CANCELLED' ? 'CANCELLED' : charge.period && charge.recurrenceId ? monthState(charge.period, payments.reduce((sum, p) => sum + (p.validationStatus === 'CONFIRMED' ? p.amountCents : 0), 0), charge.amountCents) : charge.status,
        payments: payments.map(({ receiptBlobPath, ...payment }) => ({ ...payment, hasReceipt: !!receiptBlobPath })),
      })),
    });
  } catch (error) {
    console.error('[finance] list_failed', { type: error instanceof Error ? error.name : 'UnknownError' });
    return fail('Serviço financeiro indisponível.', 503);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await currentUser();
    if (!user) return fail('Não autenticado.', 401);
    const {scope,allowed} = await secureClubScope(user.id);
    if (!allowed) return fail('Clube não autorizado.', 403);
    if (scope?.role === 'GUARDIAN') return fail('Acesso negado.', 403);
    if (user.role !== 'SUPER_ADMIN' && !await canPerformClubAction({ userId: user.id, clubId: scope!.clubId, role: scope!.role, area: 'FINANCE', action: 'CREATE' })) return fail('Sem permissão para criar cobranças.', 403);
    if (!scope && user.role !== 'SUPER_ADMIN') return fail('Clube obrigatório.', 403);
    if (!financeOriginAllowed(request)) return fail('Origem não autorizada.', 403);
    const key = request.headers.get('idempotency-key');
    if (!key || !/^[A-Za-z0-9_-]{8,100}$/.test(key)) return fail('Chave de cobrança obrigatória.', 400);
    const body = await request.json().catch(() => null);
    if (!body || typeof body.athleteId !== 'string' || typeof body.description !== 'string' ||
        !body.description.trim() || body.description.length > 180 || !validAmountCents(body.amountCents))
      return fail('Dados de cobrança inválidos.', 400);
    const dueAt = typeof body.dueAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.dueAt)
      ? new Date(body.dueAt + 'T12:00:00.000Z') : new Date(NaN);
    if (Number.isNaN(dueAt.getTime()) || dueAt.toISOString().slice(0, 10) !== body.dueAt)
      return fail('Data de vencimento inválida.', 400);
    if (body.period !== undefined && (typeof body.period !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(body.period)))
      return fail('Período inválido.', 400);
    const description = body.description.trim();
    const period = body.period || null;
    const existing = await prisma.financeCharge.findUnique({ where: { idempotencyKey: key } });
    if (existing) {
      if (scope && existing.clubId !== scope.clubId) return fail('Chave indisponível.', 409);
      if (existing.athleteId !== body.athleteId || existing.description !== description ||
          existing.amountCents !== body.amountCents || existing.dueAt.getTime() !== dueAt.getTime() ||
          existing.period !== period) return fail('Chave já utilizada para outra cobrança.', 409);
      return NextResponse.json({ charge: { id: existing.id, athleteId: existing.athleteId, amountCents: existing.amountCents }, replayed: true });
    }
    const athlete = await prisma.athlete.findFirst({ where: { id: body.athleteId, ...(scope ? { clubId: scope.clubId } : {}) }, select: { id: true } });
    if (!athlete) return fail('Atleta não encontrado.', 404);
    const charge = await prisma.$transaction(async tx => {
      const created = await tx.financeCharge.create({
        data: { athleteId: athlete.id, description, amountCents: body.amountCents, dueAt, period, idempotencyKey: key, ...(scope ? { clubId: scope.clubId } : {}) },
      });
      await writeSportsAudit(tx, { clubId: created.clubId ?? scope?.clubId ?? null, actorId: user.id, entityType: 'FINANCE_CHARGE', entityId: created.id, action: 'CREATED', after: { athleteId: created.athleteId, amountCents: created.amountCents, dueAt: created.dueAt, period: created.period } });
      return created;
    });
    return NextResponse.json({ charge: { id: charge.id, athleteId: charge.athleteId, amountCents: charge.amountCents }, replayed: false }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'P2002')
      return fail('Pedido de cobrança já registado.', 409);
    console.error('[finance] create_failed', { type: error instanceof Error ? error.name : 'UnknownError' });
    return fail('Serviço financeiro indisponível.', 503);
  }
}
