import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '../../../../lib/db';
import { financeOriginAllowed } from '../../../../lib/finance-origin';
import { sessionContext } from '../../../../lib/session';
import { currentClubScope } from '../../../../lib/tenant-context';
import { canPerformClubAction } from '../../../../lib/club-permissions';

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

async function context() {
  const session = await sessionContext();
  if (!session || session.impersonator || !session.user.isActive) return null;
  if (session.user.role === 'SUPER_ADMIN') return { userId: session.user.id, role: session.user.role, clubId: null, global: true };
  const membership = await currentClubScope(session.user.id);
  if (!membership) return null;
  return { userId: session.user.id, role: membership.role, clubId: membership.clubId, global: false };
}

function monthDate(value: unknown) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}$/.test(value)) return null;
  const date = new Date(value + '-01T00:00:00.000Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 7) === value ? date : null;
}

async function teamFor(ctx: NonNullable<Awaited<ReturnType<typeof context>>>, teamId: string) {
  const team = await prisma.team.findFirst({
    where: { id: teamId, ...(ctx.global ? {} : { clubId: ctx.clubId! }) },
    select: { id: true, clubId: true },
  });
  if (!team?.clubId) return null;
  if (ctx.role === 'COACH' && !await prisma.coachAssignment.findUnique({
    where: { teamId_userId: { teamId, userId: ctx.userId } }, select: { teamId: true },
  })) return null;
  if (ctx.role === 'GUARDIAN') return null;
  return team;
}

async function permitted(ctx: NonNullable<Awaited<ReturnType<typeof context>>>, teamId: string, action: 'VIEW' | 'CREATE' | 'UPDATE') {
  if (ctx.global) return true;
  return canPerformClubAction({ userId: ctx.userId, clubId: ctx.clubId, role: ctx.role, area: 'PLANNING', action, teamId });
}

export async function GET(req: NextRequest) {
  const ctx = await context();
  if (!ctx) return fail('Acesso negado', 403);
  const teamId = req.nextUrl.searchParams.get('teamId') || '';
  const month = monthDate(req.nextUrl.searchParams.get('month'));
  if (!teamId || !month) return fail('Equipa e mês válidos são obrigatórios');
  const team = await teamFor(ctx, teamId);
  if (!team) return fail('Equipa não autorizada', 403);
  if (!await permitted(ctx, teamId, 'VIEW')) return fail('Sem permissão para consultar planeamento', 403);

  const coordination = ctx.global || (['CLUB_MANAGER', 'ADMIN', 'COORDINATOR'].includes(ctx.role) && await canPerformClubAction({
    userId: ctx.userId, clubId: ctx.clubId, role: ctx.role, area: 'TECHNICAL_COORDINATION', action: 'VIEW', teamId,
  }));
  const requestedCoachId = req.nextUrl.searchParams.get('coachId');
  const coachId = ctx.role === 'COACH' ? ctx.userId : (coordination ? requestedCoachId : ctx.userId);
  const plans = await prisma.coachMonthlyPlan.findMany({
    where: { teamId, clubId: team.clubId!, month, ...(coachId ? { coachId } : {}) },
    include: { coach: { select: { id: true, name: true } } },
    orderBy: { coach: { name: 'asc' } },
  });
  return NextResponse.json({ plans, canEdit: ctx.role === 'COACH' && await permitted(ctx, teamId, 'UPDATE'), coordination });
}

async function save(req: NextRequest) {
  if (!financeOriginAllowed(req)) return fail('Origem não autorizada', 403);
  if (req.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return fail('JSON obrigatório', 415);
  const ctx = await context();
  if (!ctx || ctx.role !== 'COACH') return fail('Apenas o treinador responsável pode editar o seu plano mensal', 403);
  const body = await req.json().catch(() => null);
  const teamId = typeof body?.teamId === 'string' ? body.teamId : '';
  const month = monthDate(body?.month);
  const objectives = typeof body?.objectives === 'string' ? body.objectives.trim() : '';
  const notes = typeof body?.notes === 'string' ? body.notes.trim() : '';
  if (!teamId || !month) return fail('Equipa e mês válidos são obrigatórios');
  if (objectives.length > 5000 || notes.length > 5000) return fail('O texto não pode exceder 5000 caracteres');
  const team = await teamFor(ctx, teamId);
  if (!team) return fail('Equipa não autorizada', 403);
  const action = body?.id ? 'UPDATE' : 'CREATE';
  if (!await permitted(ctx, teamId, action)) return fail('Sem permissão para editar planeamento', 403);
  const plan = await prisma.coachMonthlyPlan.upsert({
    where: { teamId_coachId_month: { teamId, coachId: ctx.userId, month } },
    create: { teamId, coachId: ctx.userId, clubId: team.clubId!, month, objectives: objectives || null, notes: notes || null },
    update: { objectives: objectives || null, notes: notes || null },
  });
  return NextResponse.json({ plan });
}

export async function POST(req: NextRequest) { return save(req); }
export async function PATCH(req: NextRequest) { return save(req); }
