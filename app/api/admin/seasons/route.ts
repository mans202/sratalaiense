import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '../../../../lib/db';
import { sessionContext } from '../../../../lib/session';
import { currentClubScope } from '../../../../lib/tenant-context';
import { financeOriginAllowed } from '../../../../lib/finance-origin';
import { isValidSportsSeason } from '../../../../lib/sports-season';
import { canPerformClubAction, type Action } from '../../../../lib/club-permissions';
import { canAccessSportsAdministration } from '../../../../lib/sports-admin-access';
import { writeSportsAudit } from '../../../../lib/sports-audit';

async function scopeForSeasons(action: Action = 'VIEW') {
  const session = await sessionContext();
  if (!session || session.impersonator || !session.user.isActive || !canAccessSportsAdministration(session.user.role)) return null;
  if (session.user.role === 'SUPER_ADMIN') return { global: true, clubId: null as string | null, canWrite: true, userId: session.user.id };
  const club = await currentClubScope(session.user.id);
  if (!club) return null;
  if (!await canPerformClubAction({userId:session.user.id,clubId:club.clubId,role:club.role,area:'TEAMS',action})) return null;
  const canWrite = action === 'VIEW'
    ? await canPerformClubAction({userId:session.user.id,clubId:club.clubId,role:club.role,area:'TEAMS',action:'MANAGE'})
    : true;
  return { global: false, clubId: club.clubId as string | null, canWrite, userId: session.user.id };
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
  const body = await req.json().catch(() => null);
  const id = typeof body?.id === 'string' ? body.id : '';
  if (!id) return NextResponse.json({ error: 'Época obrigatória' }, { status: 400 });

  try {
    const outcome = await prisma.$transaction(async tx => {
      const season = await tx.sportsSeason.findFirst({
        where: { id, ...(scope.global ? {} : { clubId: scope.clubId! }) },
        select: { id: true, clubId: true, label: true, isActive: true },
      });
      if (!season) return { status: 'NOT_FOUND' as const };
      if (season.isActive) return { status: 'ACTIVE' as const };
      const [linkedTeams, legacyTeams] = await Promise.all([
        tx.team.count({ where: { sportsSeasonId: id } }),
        tx.team.count({ where: { clubId: season.clubId, season: season.label } }),
      ]);
      const dependencies = { linkedTeams, legacyTeams };
      if (linkedTeams || legacyTeams) return { status: 'IN_USE' as const, dependencies };
      await tx.sportsSeason.delete({ where: { id } });
      await writeSportsAudit(tx, {
        clubId: season.clubId,
        actorId: scope.userId,
        entityType: 'SPORTS_SEASON',
        entityId: id,
        action: 'DELETED',
        before: season,
        metadata: { dependencies },
      });
      return { status: 'DELETED' as const };
    }, { isolationLevel: 'Serializable' });

    if (outcome.status === 'NOT_FOUND') return NextResponse.json({ error: 'Época não encontrada' }, { status: 404 });
    if (outcome.status === 'ACTIVE') return NextResponse.json({ error: 'Desativa a época antes de a eliminar' }, { status: 409 });
    if (outcome.status === 'IN_USE') return NextResponse.json({ error: 'Época com equipas ou histórico associado; não pode ser eliminada', dependencies: outcome.dependencies }, { status: 409 });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'A época foi alterada em simultâneo ou existem registos associados. Atualiza a página e tenta novamente.' }, { status: 409 });
  }
}
