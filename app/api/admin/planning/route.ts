import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '../../../../lib/db';
import { financeOriginAllowed } from '../../../../lib/finance-origin';
import { sessionContext } from '../../../../lib/session';
import { currentClubScope } from '../../../../lib/tenant-context';
import { canPerformClubAction } from '../../../../lib/club-permissions';
import { canAccessSportsAdministration } from '../../../../lib/sports-admin-access';
import { validatePlanningCycle, type PlanningCycleKind } from '../../../../lib/sports-planning';
import { writeSportsAudit } from '../../../../lib/sports-audit';

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });
async function scope() {
  const session = await sessionContext();
  if (!session || session.impersonator || !session.user.isActive || !canAccessSportsAdministration(session.user.role)) return null;
  if (session.user.role === 'SUPER_ADMIN') return { global: true, clubId: null as string | null, role: 'SUPER_ADMIN', userId: session.user.id };
  const membership = await currentClubScope(session.user.id);
  if (!membership) return null;
  return { global: false, clubId: membership.clubId as string | null, role: membership.role as string, userId: session.user.id };
}
async function teamAccess(ctx: NonNullable<Awaited<ReturnType<typeof scope>>>, teamId: string, write: boolean) {
  const team = await prisma.team.findFirst({ where: { id: teamId, ...(ctx.global ? {} : { clubId: ctx.clubId! }) }, select: { id: true, clubId: true } });
  if (!team || !team.clubId) return null;
  if (ctx.role === 'COACH') {
    const assigned = await prisma.coachAssignment.findFirst({ where: { teamId, userId: ctx.userId }, select: { teamId: true } });
    if (!assigned) return null;
  }
  if (ctx.role === 'GUARDIAN') {
    const linked = await prisma.teamMembership.findFirst({ where: { teamId, athlete: { guardians: { some: { userId: ctx.userId } } } }, select: { teamId: true } });
    if (!linked) return null;
  }
  return team;
}
function parseDate(value: unknown) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return new Date(NaN);
  const date = new Date(value + 'T00:00:00.000Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? date : new Date(NaN);
}
export async function GET(req: NextRequest) {
  const ctx = await scope();
  if (!ctx) return fail('Acesso negado', 403);
  const teamId = req.nextUrl.searchParams.get('teamId') || '';
  if (!teamId || !(await teamAccess(ctx, teamId, false))) return fail('Equipa não autorizada', 403);
  if (!ctx.global && !await canPerformClubAction({userId:ctx.userId,clubId:ctx.clubId,role:ctx.role,area:'PLANNING',action:'VIEW',teamId})) return fail('Sem permissão para consultar planeamento',403);
  const cycles = await prisma.planningCycle.findMany({ where: { teamId, ...(ctx.global ? {} : { clubId: ctx.clubId! }) }, include: { trainings: { select: { id: true, startsAt: true, durationMinutes: true, status: true }, orderBy: { startsAt: 'asc' }, take: 50 }, _count: { select: { trainings: true } } }, orderBy: [{ startsAt: 'asc' }, { kind: 'asc' }] });
  const canWrite = ctx.global || await canPerformClubAction({userId:ctx.userId,clubId:ctx.clubId,role:ctx.role,area:'PLANNING',action:'CREATE',teamId}) || await canPerformClubAction({userId:ctx.userId,clubId:ctx.clubId,role:ctx.role,area:'PLANNING',action:'UPDATE',teamId});
  const canDelete = ctx.global || await canPerformClubAction({userId:ctx.userId,clubId:ctx.clubId,role:ctx.role,area:'PLANNING',action:'DELETE',teamId});
  return NextResponse.json({ cycles: cycles.map(({ _count, ...cycle }) => ({ ...cycle, trainingCount: _count.trainings })), canWrite, canDelete });
}
export async function POST(req: NextRequest) {
  if (!financeOriginAllowed(req)) return fail('Origem não autorizada', 403);
  if (req.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return fail('JSON obrigatório', 415);
  const ctx = await scope();
  if (!ctx) return fail('Acesso negado', 403);
  const body = await req.json().catch(() => null);
  const teamId = typeof body?.teamId === 'string' ? body.teamId : '';
  const team = await teamAccess(ctx, teamId, true);
  if (!team) return fail('Equipa não autorizada', 403);
  if (!ctx.global && !await canPerformClubAction({userId:ctx.userId,clubId:ctx.clubId,role:ctx.role,area:'PLANNING',action:'CREATE',teamId})) return fail('Sem permissão para criar planeamento',403);
  const parentId = typeof body?.parentId === 'string' ? body.parentId : null;
  const parent = parentId ? await prisma.planningCycle.findFirst({ where: { id: parentId, teamId, clubId: team.clubId! } }) : null;
  if (parentId && !parent) return fail('Ciclo superior inválido', 400);
  const kind = typeof body?.kind === 'string' ? body.kind : '';
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  const startsAt = parseDate(body?.startsAt), endsAt = parseDate(body?.endsAt);
  const error = validatePlanningCycle({ kind, name, startsAt, endsAt, parent });
  if (error) return fail(error, 400);
  const objectives = typeof body?.objectives === 'string' ? body.objectives.trim() : '';
  if (objectives.length > 3000) return fail('Objetivos demasiado longos', 400);
  const cycle = await prisma.$transaction(async tx => {
    const created = await tx.planningCycle.create({ data: { teamId, clubId: team.clubId!, kind: kind as PlanningCycleKind, name, startsAt, endsAt, parentId, objectives: objectives || null } });
    await writeSportsAudit(tx, { clubId: team.clubId, actorId: ctx.userId, entityType: 'PLANNING_CYCLE', entityId: created.id, action: 'CREATED', after: { teamId, kind: created.kind, name: created.name, startsAt: created.startsAt, endsAt: created.endsAt, parentId: created.parentId } });
    return created;
  });
  return NextResponse.json({ cycle }, { status: 201 });
}
export async function PATCH(req: NextRequest) {
  if (!financeOriginAllowed(req)) return fail('Origem não autorizada', 403);
  if (req.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return fail('JSON obrigatório', 415);
  const ctx = await scope();
  if (!ctx) return fail('Acesso negado', 403);
  const body = await req.json().catch(() => null);
  const id = typeof body?.id === 'string' ? body.id : '';
  const old = id ? await prisma.planningCycle.findUnique({ where: { id } }) : null;
  if (!old || !(await teamAccess(ctx, old.teamId, true))) return fail('Ciclo não encontrado', 404);
  if (!ctx.global && !await canPerformClubAction({userId:ctx.userId,clubId:ctx.clubId,role:ctx.role,area:'PLANNING',action:'UPDATE',teamId:old.teamId})) return fail('Sem permissão para editar planeamento',403);
  const parent = old.parentId ? await prisma.planningCycle.findUnique({ where: { id: old.parentId } }) : null;
  const name = typeof body?.name === 'string' ? body.name.trim() : old.name;
  const startsAt = body?.startsAt === undefined ? old.startsAt : parseDate(body.startsAt);
  const endsAt = body?.endsAt === undefined ? old.endsAt : parseDate(body.endsAt);
  const error = validatePlanningCycle({ kind: old.kind, name, startsAt, endsAt, parent });
  if (error) return fail(error, 400);
  const objectives = typeof body?.objectives === 'string' ? body.objectives.trim() : old.objectives;
  if (objectives && objectives.length > 3000) return fail('Objetivos demasiado longos', 400);
  const children = await prisma.planningCycle.count({ where: { parentId: id, OR: [{ startsAt: { lt: startsAt } }, { endsAt: { gt: endsAt } }] } });
  if (children) return fail('As novas datas excluem ciclos subordinados', 409);
  const cycle = await prisma.$transaction(async tx => {
    const updated = await tx.planningCycle.update({ where: { id }, data: { name, startsAt, endsAt, objectives: objectives || null } });
    await writeSportsAudit(tx, { clubId: old.clubId, actorId: ctx.userId, entityType: 'PLANNING_CYCLE', entityId: id, action: 'UPDATED', before: { kind: old.kind, name: old.name, startsAt: old.startsAt, endsAt: old.endsAt, parentId: old.parentId }, after: { kind: updated.kind, name: updated.name, startsAt: updated.startsAt, endsAt: updated.endsAt, parentId: updated.parentId }, metadata: { changedFields: Object.keys(body) } });
    return updated;
  });
  return NextResponse.json({ cycle });
}
export async function DELETE(req: NextRequest) {
  if (!financeOriginAllowed(req)) return fail('Origem não autorizada', 403);
  if (req.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return fail('JSON obrigatório', 415);
  const ctx = await scope();
  if (!ctx) return fail('Acesso negado', 403);
  const body = await req.json().catch(() => null);
  const id = typeof body?.id === 'string' ? body.id : '';
  const old = id ? await prisma.planningCycle.findUnique({ where: { id } }) : null;
  if (!old || !(await teamAccess(ctx, old.teamId, true))) return fail('Ciclo não encontrado', 404);
  if (!ctx.global && !await canPerformClubAction({userId:ctx.userId,clubId:ctx.clubId,role:ctx.role,area:'PLANNING',action:'DELETE',teamId:old.teamId})) return fail('Sem permissão para eliminar planeamento',403);

  try {
    const outcome = await prisma.$transaction(async tx => {
      const cycle = await tx.planningCycle.findFirst({
        where: { id, teamId: old.teamId, clubId: old.clubId },
        select: { id: true, clubId: true, teamId: true, kind: true, name: true, startsAt: true, endsAt: true, parentId: true },
      });
      if (!cycle) return { status: 'NOT_FOUND' as const };
      const [children, trainings] = await Promise.all([
        tx.planningCycle.count({ where: { parentId: id } }),
        tx.trainingSession.count({ where: { planningCycleId: id } }),
      ]);
      const dependencies = { children, trainings };
      if (children || trainings) return { status: 'IN_USE' as const, dependencies };
      await tx.planningCycle.delete({ where: { id } });
      await writeSportsAudit(tx, {
        clubId: cycle.clubId,
        actorId: ctx.userId,
        entityType: 'PLANNING_CYCLE',
        entityId: id,
        action: 'DELETED',
        before: cycle,
        metadata: { dependencies },
      });
      return { status: 'DELETED' as const };
    }, { isolationLevel: 'Serializable' });

    if (outcome.status === 'NOT_FOUND') return fail('Ciclo não encontrado', 404);
    if (outcome.status === 'IN_USE') return NextResponse.json({ error: 'O ciclo tem subciclos ou treinos associados', dependencies: outcome.dependencies }, { status: 409 });
    return NextResponse.json({ ok: true });
  } catch {
    return fail('O ciclo foi alterado em simultâneo ou existem registos associados. Atualiza a página e tenta novamente.', 409);
  }
}
