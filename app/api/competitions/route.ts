import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '../../../lib/db';
import { currentUser, sessionContext } from '../../../lib/session';
import { currentClubScope } from '../../../lib/tenant-context';
import { canPerformClubAction } from '../../../lib/club-permissions';
import { financeOriginAllowed } from '../../../lib/finance-origin';
import { writeSportsAudit } from '../../../lib/sports-audit';
import { parseServerPagination, serverPaginationMetadata } from '../../../lib/server-pagination';

type Scope = { global: boolean; clubId: string | null; role: string; userId: string };
async function getScope(): Promise<Scope | null> {
  const user = await currentUser();
  const session = await sessionContext();
  if (!user || !session || session.user.id !== user.id || !user.isActive) return null;
  if (user.role === 'SUPER_ADMIN' && !session.impersonator) {
    return { global: true, clubId: null, role: user.role, userId: user.id };
  }
  const club = await currentClubScope(user.id);
  if (!club) return null;
  return { global: false, clubId: club.clubId, role: club.role, userId: user.id };
}
function canUse(scope: Scope, action: 'VIEW' | 'CREATE' | 'UPDATE' | 'DELETE') {
  return scope.global || canPerformClubAction({
    userId: scope.userId, clubId: scope.clubId, role: scope.role,
    area: 'MATCHES', action,
  });
}
function parseDate(value: unknown): Date | null {
  if (value === null || value === undefined || value === '') return null;
  const date = new Date(String(value));
  if (!Number.isFinite(date.getTime())) throw new Error('Data inválida.');
  return date;
}
function parseCompetition(body: any) {
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const season = typeof body.season === 'string' ? body.season.trim() : '';
  if (!name || name.length > 160) throw new Error('Nome da competição obrigatório (máximo 160 caracteres).');
  if (!/^\d{4}\/\d{4}$/.test(season) || Number(season.slice(5)) !== Number(season.slice(0, 4)) + 1) {
    throw new Error('Época inválida. Usa o formato AAAA/AAAA.');
  }
  const category = typeof body.category === 'string' ? body.category.trim() : '';
  const format = typeof body.format === 'string' ? body.format.trim() : '';
  if (category.length > 80 || format.length > 40) throw new Error('Categoria ou formato demasiado longo.');
  const gameFormat = typeof body.gameFormat === 'string' ? body.gameFormat : '';
  if (!['F11', 'F7', 'F5'].includes(gameFormat)) throw new Error('Formato de jogo obrigatório. Escolhe F11, F7 ou F5.');
  const durationMinutes = body.durationMinutes === null || body.durationMinutes === undefined || body.durationMinutes === '' ? null : Number(body.durationMinutes);
  if (durationMinutes === null || !Number.isInteger(durationMinutes) || durationMinutes < 1 || durationMinutes > 150) throw new Error('A duração por defeito deve estar entre 1 e 150 minutos.');
  const startsAt = parseDate(body.startsAt), endsAt = parseDate(body.endsAt);
  if (startsAt && endsAt && startsAt > endsAt) throw new Error('A data de início não pode ser posterior à data de fim.');
  return { name, season, category: category || null, format: format || null, gameFormat: gameFormat || null, durationMinutes, startsAt, endsAt };
}
async function authorizedWrite(req: NextRequest) {
  if (!financeOriginAllowed(req)) return NextResponse.json({ error: 'Origem não autorizada' }, { status: 403 });
  if (req.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    return NextResponse.json({ error: 'JSON obrigatório' }, { status: 415 });
  }
  return null;
}
export async function GET(req: NextRequest) {
  const scope = await getScope();
  if (!scope || !['SUPER_ADMIN','CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE','COACH'].includes(scope.role)) {
    return NextResponse.json({ error: 'Acesso negado' }, { status: 403 });
  }
  if (!await canUse(scope, 'VIEW')) return NextResponse.json({ error: 'Acesso negado' }, { status: 403 });

  const params = req.nextUrl.searchParams;
  const { page, pageSize, skip } = parseServerPagination(params, { defaultPageSize: 25, maxPageSize: 100 });
  const q = (params.get('q') || '').trim().slice(0, 120);
  const season = (params.get('season') || '').trim();
  if (season && !/^\d{4}\/\d{4}$/.test(season)) {
    return NextResponse.json({ error: 'Filtro de época inválido.' }, { status: 400 });
  }
  const where = {
    ...(scope.global ? {} : { clubId: scope.clubId! }),
    ...(season ? { season } : {}),
    ...(q ? { OR: [
      { name: { contains: q, mode: 'insensitive' as const } },
      { category: { contains: q, mode: 'insensitive' as const } },
      { format: { contains: q, mode: 'insensitive' as const } },
    ] } : {}),
  };
  const [competitions, total, canCreate, canUpdate, canDelete] = await Promise.all([
    prisma.competition.findMany({
      where, skip, take: pageSize,
      include: { rounds: { orderBy: [{ number: 'asc' }, { id: 'asc' }], include: { _count: { select: { matches: true } } } }, _count: { select: { matches: true } } },
      orderBy: [{ season: 'desc' }, { name: 'asc' }, { id: 'asc' }],
    }),
    prisma.competition.count({ where }),
    canUse(scope, 'CREATE'), canUse(scope, 'UPDATE'), canUse(scope, 'DELETE'),
  ]);
  const clubs = scope.global ? await prisma.club.findMany({
    where: { isActive: true }, select: { id: true, name: true },
    orderBy: [{ name: 'asc' }, { id: 'asc' }], take: 200,
  }) : [];
  const venues = await prisma.venue.findMany({
    where: scope.global ? {} : { clubId: scope.clubId! },
    include: { opponentClub: { select: { id: true, name: true } }, _count: { select: { matches: true } } },
    orderBy: [{ opponentClubId: 'asc' }, { isDefault: 'desc' }, { name: 'asc' }, { id: 'asc' }],
    take: 500,
  });
  return NextResponse.json({
    competitions, venues, clubs,
    pagination: serverPaginationMetadata(page, pageSize, total),
    permissions: { create: canCreate, update: canUpdate, delete: canDelete },
  });
}
export async function POST(req: NextRequest) {
  const invalid = await authorizedWrite(req); if (invalid) return invalid;
  const scope = await getScope();
  if (!scope || !await canUse(scope, 'CREATE')) return NextResponse.json({ error: 'Acesso negado' }, { status: 403 });
  try {
    const body = await req.json();
    if (body.action === 'createRound') {
      const competitionId = typeof body.competitionId === 'string' ? body.competitionId : '';
      const competition = await prisma.competition.findFirst({ where: { id: competitionId, ...(scope.global ? {} : { clubId: scope.clubId! }) }, select: { id: true, clubId: true, isActive: true } });
      if (!competition) return NextResponse.json({ error: 'Competição não encontrada' }, { status: 404 });
      if (!competition.isActive) return NextResponse.json({ error: 'Não é possível adicionar jornadas a uma competição arquivada.' }, { status: 409 });
      const number = Number(body.number);
      if (!Number.isInteger(number) || number < 1 || number > 100) return NextResponse.json({ error: 'Seleciona uma jornada entre 1 e 100.' }, { status: 400 });
      const scheduledAt = parseDate(body.scheduledAt);
      const round = await prisma.$transaction(async tx => {
        const created = await tx.competitionRound.create({
          data: { competitionId, clubId: competition.clubId, number, name: `Jornada ${number}`, scheduledAt },
        });
        await writeSportsAudit(tx, { clubId: competition.clubId, actorId: scope.userId, entityType: 'COMPETITION_ROUND', entityId: created.id, action: 'CREATED', after: { competitionId, number, name: created.name, scheduledAt } });
        return created;
      });
      return NextResponse.json({ round }, { status: 201 });
    }
    const data = parseCompetition(body);
    const clubId = scope.global ? (typeof body.clubId === 'string' ? body.clubId : '') : scope.clubId!;
    if (!clubId) return NextResponse.json({ error: 'Clube obrigatório' }, { status: 400 });
    const club = await prisma.club.findFirst({ where: { id: clubId, isActive: true }, select: { id: true } });
    if (!club) return NextResponse.json({ error: 'Clube inválido' }, { status: 404 });
    const competition = await prisma.$transaction(async tx => {
      const created = await tx.competition.create({ data: { ...data, clubId } });
      await writeSportsAudit(tx, { clubId, actorId: scope.userId, entityType: 'COMPETITION', entityId: created.id, action: 'CREATED', after: { name: created.name, season: created.season, gameFormat: created.gameFormat, durationMinutes: created.durationMinutes } });
      return created;
    });
    return NextResponse.json({ competition }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Dados inválidos';
    return NextResponse.json({ error: message }, { status: message.includes('Unique constraint') ? 409 : 400 });
  }
}
export async function PATCH(req: NextRequest) {
  const invalid = await authorizedWrite(req); if (invalid) return invalid;
  const scope = await getScope();
  if (!scope || !await canUse(scope, 'UPDATE')) return NextResponse.json({ error: 'Acesso negado' }, { status: 403 });
  try {
    const body = await req.json();
    if (body.action === 'setActive') {
      const id = typeof body.id === 'string' ? body.id : '';
      if (typeof body.isActive !== 'boolean') return NextResponse.json({ error: 'Estado da competição inválido' }, { status: 400 });
      const old = await prisma.competition.findFirst({ where: { id, ...(scope.global ? {} : { clubId: scope.clubId! }) }, select: { id: true, clubId: true, name: true, isActive: true } });
      if (!old) return NextResponse.json({ error: 'Competição não encontrada' }, { status: 404 });
      const competition = await prisma.$transaction(async tx => {
        const updated = await tx.competition.update({ where: { id }, data: { isActive: body.isActive } });
        await writeSportsAudit(tx, { clubId: old.clubId, actorId: scope.userId, entityType: 'COMPETITION', entityId: id, action: body.isActive ? 'ACTIVATED' : 'ARCHIVED', before: { name: old.name, isActive: old.isActive }, after: { name: updated.name, isActive: updated.isActive } });
        return updated;
      });
      return NextResponse.json({ competition });
    }
    if (body.action === 'updateRound') {
      const id = typeof body.id === 'string' ? body.id : '';
      const old = await prisma.competitionRound.findFirst({ where: { id, ...(scope.global ? {} : { clubId: scope.clubId! }) }, select: { id: true, competitionId: true, clubId: true, number: true, name: true, scheduledAt: true } });
      if (!old) return NextResponse.json({ error: 'Jornada não encontrada' }, { status: 404 });
      const number = Number(body.number);
      if (!Number.isInteger(number) || number < 1 || number > 100) return NextResponse.json({ error: 'Seleciona uma jornada entre 1 e 100.' }, { status: 400 });
      const scheduledAt = parseDate(body.scheduledAt);
      const round = await prisma.$transaction(async tx => {
        const updated = await tx.competitionRound.update({ where: { id }, data: { number, name: `Jornada ${number}`, scheduledAt } });
        await writeSportsAudit(tx, { clubId: old.clubId, actorId: scope.userId, entityType: 'COMPETITION_ROUND', entityId: id, action: 'UPDATED', before: { competitionId: old.competitionId, number: old.number, name: old.name, scheduledAt: old.scheduledAt }, after: { competitionId: updated.competitionId, number: updated.number, name: updated.name, scheduledAt: updated.scheduledAt } });
        return updated;
      });
      return NextResponse.json({ round });
    }
    const id = typeof body.id === 'string' ? body.id : '';
    const old = await prisma.competition.findFirst({ where: { id, ...(scope.global ? {} : { clubId: scope.clubId! }) }, select: { id: true, clubId: true, name: true, season: true, category: true, format: true, gameFormat: true, durationMinutes: true, startsAt: true, endsAt: true } });
    if (!old) return NextResponse.json({ error: 'Competição não encontrada' }, { status: 404 });
    const data = parseCompetition(body);
    if (data.season !== old.season && await prisma.match.count({ where: { competitionId: id } })) return NextResponse.json({ error: 'Não é possível alterar a época de uma competição que já tem jogos associados.' }, { status: 409 });
    const matches = await prisma.match.findMany({ where: { competitionId: id }, select: { id: true, durationMinutes: true, players: { where: { starter: true }, select: { athleteId: true } } } });
    const maxStarters = data.gameFormat === 'F11' ? 11 : data.gameFormat === 'F7' ? 7 : 5;
    if (matches.some(match => match.players.length > maxStarters)) return NextResponse.json({ error: 'O novo formato não é compatível com titulares já registados em jogos desta competição.' }, { status: 409 });
    const overDuration = await prisma.match.findFirst({ where: { competitionId: id, durationMinutes: null, players: { some: { minutes: { gt: data.durationMinutes } } } }, select: { id: true } });
    if (overDuration) return NextResponse.json({ error: 'A duração por defeito não pode ser inferior aos minutos já registados num jogo sem duração própria.' }, { status: 409 });
    const competition = await prisma.$transaction(async tx => {
      const updated = await tx.competition.update({ where: { id }, data });
      await writeSportsAudit(tx, { clubId: old.clubId, actorId: scope.userId, entityType: 'COMPETITION', entityId: id, action: 'UPDATED', before: { name: old.name, season: old.season, category: old.category, format: old.format, gameFormat: old.gameFormat, durationMinutes: old.durationMinutes, startsAt: old.startsAt, endsAt: old.endsAt }, after: { name: updated.name, season: updated.season, category: updated.category, format: updated.format, gameFormat: updated.gameFormat, durationMinutes: updated.durationMinutes, startsAt: updated.startsAt, endsAt: updated.endsAt }, metadata: { changedFields: Object.keys(data) } });
      return updated;
    });
    return NextResponse.json({ competition });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Dados inválidos';
    return NextResponse.json({ error: message }, { status: message.includes('Unique constraint') ? 409 : 400 });
  }
}
export async function DELETE(req: NextRequest) {
  const invalid = await authorizedWrite(req); if (invalid) return invalid;
  const scope = await getScope();
  if (!scope || !await canUse(scope, 'DELETE')) return NextResponse.json({ error: 'Acesso negado' }, { status: 403 });
  try {
    const body = await req.json();
    if (body.action === 'deleteRound') {
      const id = typeof body.id === 'string' ? body.id : '';
      const round = await prisma.competitionRound.findFirst({ where: { id, ...(scope.global ? {} : { clubId: scope.clubId! }) }, include: { _count: { select: { matches: true } } } });
      if (!round) return NextResponse.json({ error: 'Jornada não encontrada' }, { status: 404 });
      if (round._count.matches) return NextResponse.json({ error: 'A jornada tem jogos associados e não pode ser eliminada.' }, { status: 409 });
      await prisma.$transaction(async tx => {
        const current = await tx.competitionRound.findFirst({ where: { id, clubId: round.clubId }, select: { id: true, competitionId: true, clubId: true, number: true, name: true, scheduledAt: true } });
        if (!current) throw new Error('ROUND_NOT_FOUND');
        const matchCount = await tx.match.count({ where: { roundId: id } });
        if (matchCount) throw new Error('ROUND_IN_USE');
        await tx.competitionRound.delete({ where: { id } });
        await writeSportsAudit(tx, { clubId: current.clubId, actorId: scope.userId, entityType: 'COMPETITION_ROUND', entityId: id, action: 'DELETED', before: current, metadata: { matchCount } });
      });
      return NextResponse.json({ ok: true });
    }
    const id = typeof body.id === 'string' ? body.id : '';
    const competition = await prisma.competition.findFirst({ where: { id, ...(scope.global ? {} : { clubId: scope.clubId! }) }, include: { _count: { select: { matches: true } } } });
    if (!competition) return NextResponse.json({ error: 'Competição não encontrada' }, { status: 404 });
    if (competition._count.matches) return NextResponse.json({ error: 'A competição tem jogos associados; arquiva-a em vez de a eliminar.' }, { status: 409 });
    await prisma.$transaction(async tx => {
      const current = await tx.competition.findFirst({ where: { id, clubId: competition.clubId }, select: { id: true, clubId: true, name: true, season: true, gameFormat: true } });
      if (!current) throw new Error('COMPETITION_NOT_FOUND');
      const matchCount = await tx.match.count({ where: { competitionId: id } });
      if (matchCount) throw new Error('COMPETITION_IN_USE');
      await tx.competitionRound.deleteMany({ where: { competitionId: id, clubId: competition.clubId } });
      await tx.competition.delete({ where: { id } });
      await writeSportsAudit(tx, { clubId: current.clubId, actorId: scope.userId, entityType: 'COMPETITION', entityId: id, action: 'DELETED', before: current, metadata: { matchCount } });
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Não foi possível eliminar';
    const status = message === 'ROUND_NOT_FOUND' || message === 'COMPETITION_NOT_FOUND' ? 404 : message === 'ROUND_IN_USE' || message === 'COMPETITION_IN_USE' ? 409 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
