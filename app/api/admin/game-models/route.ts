import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '../../../../lib/db';
import { currentClubScope } from '../../../../lib/tenant-context';
import { canPerformClubAction } from '../../../../lib/club-permissions';
import { canAccessSportsAdministration } from '../../../../lib/sports-admin-access';
import { sessionContext } from '../../../../lib/session';
import { financeOriginAllowed } from '../../../../lib/finance-origin';
import { validateTacticalGameModel } from '../../../../lib/tactical-game-model';
import type { Prisma } from '@prisma/client';

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });
async function actor(action: 'VIEW' | 'UPDATE' = 'VIEW') {
  const session = await sessionContext();
  if (!session || session.impersonator || !session.user.isActive || !canAccessSportsAdministration(session.user.role)) return null;
  if (session.user.role === 'SUPER_ADMIN') return { userId: session.user.id, role: session.user.role, clubId: null as string | null, global: true, canEdit: true };
  const member = await currentClubScope(session.user.id);
  if (!member || !await canPerformClubAction({
    userId: session.user.id, clubId: member.clubId, role: member.role,
    area: 'TECHNICAL_COORDINATION', action,
  })) return null;
  const canEdit = action === 'UPDATE' || await canPerformClubAction({
    userId: session.user.id, clubId: member.clubId, role: member.role,
    area: 'TECHNICAL_COORDINATION', action: 'UPDATE',
  });
  return { userId: session.user.id, role: member.role, clubId: member.clubId, global: false, canEdit };
}
function validPrinciples(value: unknown): value is Prisma.InputJsonValue {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
export async function GET(req: NextRequest) {
  const ctx = await actor('VIEW');
  if (!ctx) return fail('Acesso negado', 403);
  const requestedClub = req.nextUrl.searchParams.get('clubId');
  const requestedTeam = req.nextUrl.searchParams.get('teamId');
  const where = ctx.global
    ? { ...(requestedClub ? { clubId: requestedClub } : {}), ...(requestedTeam ? { OR: [{ teamId: requestedTeam }, { teamId: null }] } : {}) }
    : { clubId: ctx.clubId!, ...(requestedTeam ? { OR: [{ teamId: requestedTeam }, { teamId: null }] } : {}) };
  const models = await prisma.tacticalGameModel.findMany({
    where: { ...where, isActive: true },
    include: { team: { select: { id: true, name: true, season: true, gameFormat: true } }, ...(ctx.global ? { club: { select: { id: true, name: true } } } : {}) },
    orderBy: [{ updatedAt: 'desc' }, { name: 'asc' }],
  });
  return NextResponse.json({ models, isGlobal: ctx.global, canEdit: ctx.canEdit });
}
export async function POST(req: NextRequest) {
  if (!financeOriginAllowed(req)) return fail('Origem não autorizada', 403);
  if (req.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return fail('JSON obrigatório', 415);
  const ctx = await actor('UPDATE');
  if (!ctx) return fail('Sem permissão para criar modelos de jogo', 403);
  const body = await req.json().catch(() => null);
  const error = validateTacticalGameModel(body);
  if (error) return fail(error);
  const clubId = ctx.global && typeof body.clubId === 'string' ? body.clubId : ctx.clubId;
  if (!clubId) return fail('Seleciona o clube a que pertence o modelo');
  const club = await prisma.club.findFirst({ where: { id: clubId, isActive: true }, select: { id: true } });
  if (!club || (!ctx.global && clubId !== ctx.clubId)) return fail('Clube inválido ou não autorizado', 403);
  if (!validPrinciples(body.principles)) return fail('Princípios inválidos');
  if (typeof body.teamId !== 'string' || !body.teamId) return fail('Seleciona a equipa a que pertence o modelo.');
  const team = await prisma.team.findFirst({ where: { id: body.teamId, clubId }, select: { id: true } });
  if (!team) return fail('A equipa selecionada não pertence ao clube do modelo.', 403);
  const model = await prisma.tacticalGameModel.create({
    data: {
      clubId, teamId: team.id, name: body.name.trim(),
      season: typeof body.season === 'string' && body.season.trim() ? body.season.trim() : null,
      description: typeof body.description === 'string' && body.description.trim() ? body.description.trim() : null,
      principles: body.principles,
    },
  });
  return NextResponse.json({ model }, { status: 201 });
}
export async function PATCH(req: NextRequest) {
  if (!financeOriginAllowed(req)) return fail('Origem não autorizada', 403);
  if (req.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return fail('JSON obrigatório', 415);
  const ctx = await actor('UPDATE');
  if (!ctx) return fail('Sem permissão para editar modelos de jogo', 403);
  const body = await req.json().catch(() => null);
  if (!body || typeof body.id !== 'string' || !body.id) return fail('Modelo inválido');
  const existing = await prisma.tacticalGameModel.findUnique({ where: { id: body.id }, select: { id: true, clubId: true, teamId: true } });
  if (!existing || (!ctx.global && existing.clubId !== ctx.clubId)) return fail('Modelo não encontrado', 404);
  if (body.isActive === false) {
    const model = await prisma.tacticalGameModel.update({ where: { id: existing.id }, data: { isActive: false } });
    return NextResponse.json({ model });
  }
  const error = validateTacticalGameModel(body);
  if (error) return fail(error);
  if (!validPrinciples(body.principles)) return fail('Princípios inválidos');
  const teamId = typeof body.teamId === 'string' && body.teamId ? body.teamId : existing.teamId;
  if (!teamId) return fail('Seleciona a equipa a que pertence o modelo.');
  const team = await prisma.team.findFirst({ where: { id: teamId, clubId: existing.clubId }, select: { id: true } });
  if (!team) return fail('A equipa selecionada não pertence ao clube do modelo.', 403);
  const model = await prisma.tacticalGameModel.update({
    where: { id: existing.id },
    data: {
      teamId: team.id,
      name: body.name.trim(),
      season: typeof body.season === 'string' && body.season.trim() ? body.season.trim() : null,
      description: typeof body.description === 'string' && body.description.trim() ? body.description.trim() : null,
      principles: body.principles,
    },
  });
  return NextResponse.json({ model });
}
