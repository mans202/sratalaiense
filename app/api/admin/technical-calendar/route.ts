import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '../../../../lib/db';
import { financeOriginAllowed } from '../../../../lib/finance-origin';
import { sessionContext } from '../../../../lib/session';
import { currentClubScope } from '../../../../lib/tenant-context';
import { canPerformClubAction } from '../../../../lib/club-permissions';
import { writeSportsAudit } from '../../../../lib/sports-audit';

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });
async function context(action: 'VIEW' | 'CREATE' | 'UPDATE' | 'DELETE' = 'VIEW') {
  const session = await sessionContext();
  if (!session || session.impersonator || !session.user.isActive || session.user.role === 'GUARDIAN') return null;
  if (session.user.role === 'SUPER_ADMIN') return { userId: session.user.id, role: session.user.role, clubId: null, global: true };
  const member = await currentClubScope(session.user.id);
  if (!member || !await canPerformClubAction({ userId: session.user.id, clubId: member.clubId, role: member.role, area: 'TECHNICAL_COORDINATION', action })) return null;
  return { userId: session.user.id, role: member.role, clubId: member.clubId, global: false };
}
function date(value: unknown) {
  if (typeof value !== 'string' || value.length > 40) return null;
  const d = new Date(value);
  return Number.isFinite(d.getTime()) ? d : null;
}
export async function GET(req: NextRequest) {
  const ctx = await context();
  if (!ctx) return fail('Acesso negado', 403);
  const start = date(req.nextUrl.searchParams.get('from'));
  const end = date(req.nextUrl.searchParams.get('to'));
  const events = await prisma.technicalCalendarEvent.findMany({
    where: { ...(ctx.global ? {} : { clubId: ctx.clubId! }), ...(start && end ? { startsAt: { gte: start, lt: end } } : {}) },
    orderBy: { startsAt: 'asc' },
  });
  const canCreate = ctx.global || await canPerformClubAction({ userId: ctx.userId, clubId: ctx.clubId, role: ctx.role, area: 'TECHNICAL_COORDINATION', action: 'CREATE' });
  return NextResponse.json({ events, canCreate });
}
export async function POST(req: NextRequest) {
  if (!financeOriginAllowed(req)) return fail('Origem não autorizada', 403);
  if (req.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return fail('JSON obrigatório', 415);
  const ctx = await context('CREATE');
  if (!ctx?.clubId) return fail('Sem permissão para criar eventos', 403);
  const body = await req.json().catch(() => null);
  const title = typeof body?.title === 'string' ? body.title.trim() : '';
  const kind = typeof body?.kind === 'string' ? body.kind : '';
  const description = typeof body?.description === 'string' ? body.description.trim() : '';
  const location = typeof body?.location === 'string' ? body.location.trim() : '';
  const startsAt = date(body?.startsAt), endsAt = date(body?.endsAt);
  if (!title || title.length > 160 || !['MEETING','ACTIVITY','TRAINING','CERTIFICATION'].includes(kind) || !startsAt || !endsAt || endsAt <= startsAt || [description,location].some(x => x.length > 5000)) return fail('Dados do evento inválidos');
  const event = await prisma.technicalCalendarEvent.create({ data: { clubId: ctx.clubId, title, kind, description: description || null, location: location || null, startsAt, endsAt } });
  return NextResponse.json({ event }, { status: 201 });
}
export async function PATCH(req: NextRequest) {
  if (!financeOriginAllowed(req)) return fail('Origem não autorizada', 403);
  if (req.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return fail('JSON obrigatório', 415);
  const ctx = await context('UPDATE');
  if (!ctx) return fail('Sem permissão para editar eventos', 403);
  const body = await req.json().catch(() => null);
  const id = typeof body?.id === 'string' ? body.id : '';
  const previous = await prisma.technicalCalendarEvent.findFirst({ where: { id, ...(ctx.global ? {} : { clubId: ctx.clubId! }) } });
  if (!previous) return fail('Evento não encontrado', 404);
  const title = typeof body?.title === 'string' ? body.title.trim() : previous.title;
  const kind = typeof body?.kind === 'string' ? body.kind : previous.kind;
  const description = typeof body?.description === 'string' ? body.description.trim() : previous.description;
  const location = typeof body?.location === 'string' ? body.location.trim() : previous.location;
  const startsAt = body?.startsAt === undefined ? previous.startsAt : date(body.startsAt);
  const endsAt = body?.endsAt === undefined ? previous.endsAt : date(body.endsAt);
  if (!title || title.length > 160 || !['MEETING','ACTIVITY','TRAINING','CERTIFICATION'].includes(kind) || !startsAt || !endsAt || endsAt <= startsAt) return fail('Dados do evento inválidos');
  const event = await prisma.technicalCalendarEvent.update({ where: { id }, data: { title, kind, description, location, startsAt, endsAt } });
  return NextResponse.json({ event });
}
export async function DELETE(req: NextRequest) {
  if (!financeOriginAllowed(req)) return fail('Origem não autorizada', 403);
  if (req.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return fail('JSON obrigatório', 415);
  const ctx = await context('DELETE');
  if (!ctx) return fail('Sem permissão para eliminar eventos', 403);
  const body = await req.json().catch(() => null);
  const id = typeof body?.id === 'string' ? body.id : '';
  if (!id) return fail('Evento obrigatório');

  try {
    const deleted = await prisma.$transaction(async tx => {
      const event = await tx.technicalCalendarEvent.findFirst({
        where: { id, ...(ctx.global ? {} : { clubId: ctx.clubId! }) },
      });
      if (!event) return false;
      await tx.technicalCalendarEvent.delete({ where: { id: event.id } });
      await writeSportsAudit(tx, {
        clubId: event.clubId,
        actorId: ctx.userId,
        entityType: 'TECHNICAL_CALENDAR_EVENT',
        entityId: event.id,
        action: 'DELETED',
        before: event,
      });
      return true;
    }, { isolationLevel: 'Serializable' });
    if (!deleted) return fail('Evento não encontrado', 404);
    return NextResponse.json({ ok: true });
  } catch {
    return fail('Não foi possível eliminar o evento devido a uma alteração simultânea. Atualiza a página e tenta novamente.', 409);
  }
}
