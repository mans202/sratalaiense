import { currentClubScope } from '../../../../lib/tenant-context';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '../../../../lib/db';
import { currentUser, sessionContext } from '../../../../lib/session';
import { validAmountCents } from '../../../../lib/finance-policy';
import { canPerformClubAction } from '../../../../lib/club-permissions';
import { financeOriginAllowed } from '../../../../lib/finance-origin';
import { seasonMonths, monthState } from '../../../../lib/finance-recurrence';
import { writeSportsAudit } from '../../../../lib/sports-audit';

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });
export async function POST(request: NextRequest) {
  const user = await currentUser();
  if (!user) return fail('Não autenticado.', 401);
  const session = await sessionContext();
  if (!session || session.impersonator) return fail('Acesso negado.', 403);
  const global = user.role === 'SUPER_ADMIN';
  const scope = global ? null : await currentClubScope(user.id);
  if (!global && !scope) return fail('Clube não autorizado.', 403);
  if (scope?.role === 'GUARDIAN') return fail('Acesso negado.', 403);
  if (!global && !await canPerformClubAction({ userId: user.id, clubId: scope!.clubId, role: scope!.role, area: 'FINANCE', action: 'CREATE' })) return fail('Sem permissão para criar mensalidades.', 403);
  if (!financeOriginAllowed(request)) return fail('Origem não autorizada.', 403);
  const body = await request.json().catch(() => null);
  if (!body || typeof body.athleteId !== 'string' || typeof body.description !== 'string' ||
      !body.description.trim() || body.description.length > 180 || !validAmountCents(body.amountCents) ||
      typeof body.season !== 'string' || body.season.length > 30 ||
      typeof body.startsOn !== 'string' || typeof body.endsOn !== 'string')
    return fail('Dados inválidos.', 400);
  let months: string[];
  try { months = seasonMonths(body.startsOn, body.endsOn); } catch { return fail('Período inválido.', 400); }
  if (!months.length) return fail('Época vazia.', 400);
  const athlete = await prisma.athlete.findFirst({ where: { id: body.athleteId, ...(scope ? { clubId: scope.clubId } : {}) }, select: { id: true } });
  if (!athlete) return fail('Atleta não encontrado.', 404);
  try {
    const recurrence = await prisma.$transaction(async tx => {
      const item = await tx.financeRecurrence.create({ data: {
        athleteId: athlete.id, ...(scope ? { clubId: scope.clubId } : {}), description: body.description.trim(), amountCents: body.amountCents,
        season: body.season.trim(), startsOn: new Date(months[0] + '-01T00:00:00Z'),
        endsOn: new Date(months[months.length - 1] + '-01T00:00:00Z'), dueDay: 8,
      } });
      await tx.financeCharge.createMany({ data: months.map(period => ({
        athleteId: athlete.id, recurrenceId: item.id, ...(scope ? { clubId: scope.clubId } : {}), description: `${body.description.trim()} — ${new Intl.DateTimeFormat('pt-PT', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(period + '-01T00:00:00Z'))}`,
        amountCents: body.amountCents, period,
        dueAt: new Date(period + '-08T12:00:00Z'), status: monthState(period, 0, body.amountCents),
      })) });
      await writeSportsAudit(tx, { clubId: item.clubId ?? scope?.clubId ?? null, actorId: user.id, entityType: 'FINANCE_RECURRENCE', entityId: item.id, action: 'CREATED', after: { athleteId: item.athleteId, season: item.season, amountCents: item.amountCents, startsOn: item.startsOn, endsOn: item.endsOn }, metadata: { generatedChargeCount: months.length } });
      return item;
    });
    return NextResponse.json({ recurrenceId: recurrence.id, months: months.length }, { status: 201 });
  } catch {
    return fail('Não foi possível criar as mensalidades.', 503);
  }
}
