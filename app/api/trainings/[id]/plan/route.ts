import { NextRequest, NextResponse } from 'next/server';
import { sessionContext } from '../../../../../lib/session';
import { currentClubScope } from '../../../../../lib/tenant-context';
import { canPerformClubAction } from '../../../../../lib/club-permissions';
import { prisma } from '../../../../../lib/db';
import { trainingPlanSchema } from '../../../../../lib/training-plan';
import { financeOriginAllowed } from '../../../../../lib/finance-origin';

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

async function access(trainingId: string, write: boolean) {
  const session = await sessionContext();
  if (!session || session.impersonator || !session.user.isActive || session.user.role === 'GUARDIAN') return null;
  const global = session.user.role === 'SUPER_ADMIN';
  const membership = global ? null : await currentClubScope(session.user.id);
  if (!global && !membership) return null;
  const role = global ? 'SUPER_ADMIN' : membership!.role;
  const sessionRow = await prisma.trainingSession.findFirst({
    where: { id: trainingId, ...(global ? {} : { clubId: membership!.clubId }) },
    select: { id: true, teamId: true, clubId: true, startsAt: true, durationMinutes: true, location: true, objectives: true, equipment: true, exercisePlan: true, team: { select: { name: true, season: true } } },
  });
  if (!sessionRow) return null;
  if (role === 'COACH' && !await prisma.coachAssignment.findFirst({ where: { teamId: sessionRow.teamId, userId: session.user.id }, select: { teamId: true } })) return null;
  const allowed = global || await canPerformClubAction({
    userId: session.user.id, clubId: membership!.clubId, role, area: 'PLANNING', action: write ? 'UPDATE' : 'VIEW', teamId: sessionRow.teamId,
  });
  if (!allowed) return null;
  const athletes = await prisma.teamMembership.findMany({
    where: { teamId: sessionRow.teamId, athlete: { isActive: true, ...(global ? {} : { clubId: membership!.clubId }) } },
    select: { athlete: { select: { id: true, name: true, jerseyNumber: true } } },
    orderBy: { athlete: { name: 'asc' } },
  });
  return { sessionRow, athletes: athletes.map((x) => x.athlete), canWrite: global || await canPerformClubAction({
    userId: session.user.id, clubId: membership!.clubId, role, area: 'PLANNING', action: 'UPDATE', teamId: sessionRow.teamId,
  }) };
}
export async function GET(_req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const result = await access(id, false);
  if (!result) return fail('Treino não encontrado ou sem acesso ao planeamento.', 403);
  return NextResponse.json(result);
}
export async function PUT(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!financeOriginAllowed(req)) return fail('Origem não autorizada.', 403);
  if (req.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return fail('JSON obrigatório.', 415);
  const { id } = await context.params;
  const result = await access(id, true);
  if (!result || !result.canWrite) return fail('Sem permissão para editar o plano de treino.', 403);
  const body = await req.json().catch(() => null);
  const parsed = trainingPlanSchema.safeParse(body?.plan);
  if (!parsed.success) return fail('O plano tem campos inválidos ou excede os limites permitidos.', 400);
  const requestedIds = [...new Set(parsed.data.availableAthleteIds)];
  const validMemberships = requestedIds.length ? await prisma.teamMembership.count({ where: { teamId: result.sessionRow.teamId, athleteId: { in: requestedIds }, athlete: { ...(result.sessionRow.clubId ? { clubId: result.sessionRow.clubId } : {}) } } }) : 0;
  if (validMemberships !== requestedIds.length) return fail('A lista de disponíveis contém atletas fora do plantel.', 400);
  const session = await prisma.trainingSession.update({
    where: { id },
    data: { exercisePlan: parsed.data },
    select: { id: true, exercisePlan: true, updatedAt: true },
  });
  return NextResponse.json({ session });
}
