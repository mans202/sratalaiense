import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '../../../../lib/db';
import { sessionContext } from '../../../../lib/session';
import { currentClubScope } from '../../../../lib/tenant-context';
import { financeOriginAllowed } from '../../../../lib/finance-origin';
import { isValidSportsSeason } from '../../../../lib/sports-season';
import { canPerformClubAction, type Action } from '../../../../lib/club-permissions';

async function scopeForSeasons(action: Action = 'VIEW') {
  const session = await sessionContext();
  if (!session || session.impersonator || !session.user.isActive) return null;
  if (session.user.role === 'SUPER_ADMIN') return { global: true, clubId: null as string | null, canWrite: true };
  const club = await currentClubScope(session.user.id);
  if (!club) return null;
  if (!await canPerformClubAction({userId:session.user.id,clubId:club.clubId,role:club.role,area:'TEAMS',action})) return null;
  const canWrite = action === 'VIEW'
    ? await canPerformClubAction({userId:session.user.id,clubId:club.clubId,role:club.role,area:'TEAMS',action:'MANAGE'})
    : true;
  return { global: false, clubId: club.clubId as string | null, canWrite };
}

export async function GET() {
  const scope = await scopeForSeasons();
  if (!scope) return NextResponse.json({ error: 'Acesso negado' }, { status: 403 });
  const seasons = await prisma.sportsSeason.findMany({
    where: scope.global ? {} : { clubId: scope.clubId! },
    orderBy: [{ startsAt: 'desc' }, { label: 'desc' }],
  });
  return NextResponse.json({ seasons, canWrite: scope.canWrite });
}

export async function POST(req: NextRequest) {
  if (!financeOriginAllowed(req)) return NextResponse.json({ error: 'Origem não autorizada' }, { status: 403 });
  if (req.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return NextResponse.json({ error: 'JSON obrigatório' }, { status: 415 });
  const scope = await scopeForSeasons('MANAGE');
  if (!scope?.canWrite) return NextResponse.json({ error: 'Acesso negado' }, { status: 403 });
  if (scope.global) return NextResponse.json({ error: 'O SUPER_ADMIN deve utilizar a pré-visualização e confirmação de eliminação.' }, { status: 409 });
  const body = await req.json().catch(() => null);
  const label = typeof body?.label === 'string' ? body.label.trim() : '';
  if (!isValidSportsSeason(label)) return NextResponse.json({ error: 'Época inválida' }, { status: 400 });
  const clubId = scope.global ? (typeof body?.clubId === 'string' ? body.clubId : '') : scope.clubId;
  if (!clubId) return NextResponse.json({ error: 'Clube obrigatório' }, { status: 400 });
  const club = await prisma.club.findFirst({ where: { id: clubId, isActive: true }, select: { id: true } });
  if (!club) return NextResponse.json({ error: 'Clube inválido' }, { status: 404 });
  const year = Number(label.slice(0, 4));
  const startsAt = new Date(Date.UTC(year, 6, 1));
  const endsAt = new Date(Date.UTC(year + 1, 5, 30));
  const existing = await prisma.sportsSeason.findUnique({ where: { clubId_label: { clubId, label } } });
  if (existing) return NextResponse.json({ error: 'Época já existente' }, { status: 409 });
  const season = await prisma.sportsSeason.create({ data: { clubId, label, startsAt, endsAt } });
  return NextResponse.json({ season }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  if (!financeOriginAllowed(req)) return NextResponse.json({ error: 'Origem não autorizada' }, { status: 403 });
  if (req.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return NextResponse.json({ error: 'JSON obrigatório' }, { status: 415 });
  const scope = await scopeForSeasons('MANAGE');
  if (!scope?.canWrite) return NextResponse.json({ error: 'Acesso negado' }, { status: 403 });
  const body = await req.json().catch(() => null);
  const id = typeof body?.id === 'string' ? body.id : '';
  if (!id || typeof body?.isActive !== 'boolean') return NextResponse.json({ error: 'Dados inválidos' }, { status: 400 });
  const existing = await prisma.sportsSeason.findUnique({ where: { id }, select: { clubId: true } });
  if (!existing || (!scope.global && existing.clubId !== scope.clubId)) return NextResponse.json({ error: 'Época não encontrada' }, { status: 404 });
  const updated = await prisma.$transaction(async tx => {
    if (body.isActive) await tx.sportsSeason.updateMany({ where: { clubId: existing.clubId, isActive: true }, data: { isActive: false } });
    return tx.sportsSeason.update({ where: { id }, data: { isActive: body.isActive } });
  });
  return NextResponse.json({ season: updated });
}

export async function DELETE(req: NextRequest) {
  if (!financeOriginAllowed(req)) return NextResponse.json({ error: 'Origem não autorizada' }, { status: 403 });
  if (req.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return NextResponse.json({ error: 'JSON obrigatório' }, { status: 415 });
  const scope = await scopeForSeasons('MANAGE');
  if (!scope?.canWrite) return NextResponse.json({ error: 'Acesso negado' }, { status: 403 });
  if (scope.global) return NextResponse.json({ error: 'O SUPER_ADMIN deve utilizar a pré-visualização e confirmação de eliminação.' }, { status: 409 });
  const body = await req.json().catch(() => null);
  const id = typeof body?.id === 'string' ? body.id : '';
  if (!id) return NextResponse.json({ error: 'Época obrigatória' }, { status: 400 });
  const season = await prisma.sportsSeason.findUnique({ where: { id }, select: { clubId: true, isActive: true } });
  if (!season || (!scope.global && season.clubId !== scope.clubId)) return NextResponse.json({ error: 'Época não encontrada' }, { status: 404 });
  if (season.isActive) return NextResponse.json({ error: 'Desativa a época antes de a eliminar' }, { status: 409 });
  const used = await prisma.team.count({ where: { OR: [{ sportsSeasonId: id }, { clubId: season.clubId, season: (await prisma.sportsSeason.findUniqueOrThrow({ where: { id }, select: { label: true } })).label }] } });
  if (used) return NextResponse.json({ error: 'Época com equipas ou histórico associado; não pode ser eliminada' }, { status: 409 });
  await prisma.sportsSeason.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
