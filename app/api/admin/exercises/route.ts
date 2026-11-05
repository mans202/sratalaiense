import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '../../../../lib/db';
import { financeOriginAllowed } from '../../../../lib/finance-origin';
import { sessionContext } from '../../../../lib/session';
import { currentClubScope } from '../../../../lib/tenant-context';
import { canPerformClubAction } from '../../../../lib/club-permissions';

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });
async function context() {
  const session = await sessionContext();
  if (!session || session.impersonator || !session.user.isActive || session.user.role === 'GUARDIAN') return null;
  if (session.user.role === 'SUPER_ADMIN') return { userId: session.user.id, role: session.user.role, clubId: null, global: true };
  const member = await currentClubScope(session.user.id);
  return member ? { userId: session.user.id, role: member.role, clubId: member.clubId, global: false } : null;
}
export async function GET() {
  const ctx = await context();
  if (!ctx) return fail('Acesso negado', 403);
  if (!ctx.global && !await canPerformClubAction({ userId: ctx.userId, clubId: ctx.clubId, role: ctx.role, area: 'PLANNING', action: 'VIEW' })) return fail('Sem permissão para consultar exercícios', 403);
  const exercises = await prisma.exercise.findMany({ where: ctx.global ? {} : { clubId: ctx.clubId! }, orderBy: [{ isRecommended: 'desc' }, { category: 'asc' }, { name: 'asc' }] });
  const canWrite = ctx.global || await canPerformClubAction({ userId: ctx.userId, clubId: ctx.clubId, role: ctx.role, area: 'PLANNING', action: 'CREATE' });
  const canRecommend = ctx.global || await canPerformClubAction({ userId: ctx.userId, clubId: ctx.clubId, role: ctx.role, area: 'TECHNICAL_COORDINATION', action: 'UPDATE' });
  return NextResponse.json({ exercises, canWrite, canRecommend });
}
export async function POST(req: NextRequest) {
  if (!financeOriginAllowed(req)) return fail('Origem não autorizada', 403);
  if (req.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return fail('JSON obrigatório', 415);
  const ctx = await context();
  if (!ctx || !ctx.clubId || !await canPerformClubAction({ userId: ctx.userId, clubId: ctx.clubId, role: ctx.role, area: 'PLANNING', action: 'CREATE' })) return fail('Sem permissão para criar exercícios', 403);
  const body = await req.json().catch(() => null);
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  const category = typeof body?.category === 'string' ? body.category.trim() : '';
  const description = typeof body?.description === 'string' ? body.description.trim() : '';
  const equipment = typeof body?.equipment === 'string' ? body.equipment.trim() : '';
  const coachingPoints = typeof body?.coachingPoints === 'string' ? body.coachingPoints.trim() : '';
  const details = body?.details && typeof body.details === 'object' && !Array.isArray(body.details) ? body.details : null;
  if (details && JSON.stringify(details).length > 30000) return fail('Dados do exercício demasiado longos');
  const durationMinutes = body?.durationMinutes === '' || body?.durationMinutes == null ? null : Number(body.durationMinutes);
  if (!name || name.length > 160 || !category || category.length > 80 || [description,equipment,coachingPoints].some(x => x.length > 5000)) return fail('Dados do exercício inválidos');
  if (durationMinutes !== null && (!Number.isInteger(durationMinutes) || durationMinutes < 1 || durationMinutes > 360)) return fail('Duração inválida');
  const exercise = await prisma.exercise.create({ data: { clubId: ctx.clubId, name, category, description: description || null, equipment: equipment || null, coachingPoints: coachingPoints || null, durationMinutes, details } });
  return NextResponse.json({ exercise }, { status: 201 });
}
export async function PATCH(req: NextRequest) {
  if (!financeOriginAllowed(req)) return fail('Origem não autorizada', 403);
  if (req.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return fail('JSON obrigatório', 415);
  const ctx = await context();
  if (!ctx) return fail('Acesso negado', 403);
  if (!ctx.global && !await canPerformClubAction({ userId: ctx.userId, clubId: ctx.clubId, role: ctx.role, area: 'TECHNICAL_COORDINATION', action: 'UPDATE' })) return fail('Sem permissão para recomendar exercícios', 403);
  const body = await req.json().catch(() => null);
  const id = typeof body?.id === 'string' ? body.id : '';
  const exercise = await prisma.exercise.findFirst({ where: { id, ...(ctx.global ? {} : { clubId: ctx.clubId! }) } });
  if (!exercise) return fail('Exercício não encontrado', 404);
  if (typeof body?.isRecommended !== 'boolean') return fail('Estado da recomendação inválido');
  const recommendationNote = typeof body?.recommendationNote === 'string' ? body.recommendationNote.trim() : '';
  if (recommendationNote.length > 2000) return fail('Nota demasiado longa');
  const updated = await prisma.exercise.update({ where: { id }, data: { isRecommended: body.isRecommended, recommendationNote: recommendationNote || null } });
  return NextResponse.json({ exercise: updated });
}
