import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { prisma } from '../../../../lib/db';
import { sessionContext } from '../../../../lib/session';
import { financeOriginAllowed } from '../../../../lib/finance-origin';

type Kind = 'exercise' | 'technical-calendar-event' | 'opponent-club' | 'sports-season' | 'planning-cycle';
type Snapshot = { kind: Kind; id: string; label: string; clubId: string | null; dependencies: { label: string; count: number; action: 'preserve' | 'block' }[]; blocked: string[] };
const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });
const kinds: Kind[] = ['exercise', 'technical-calendar-event', 'opponent-club', 'sports-season', 'planning-cycle'];

async function actor() {
  const session = await sessionContext();
  if (!session || session.impersonator || !session.user.isActive || session.user.role !== 'SUPER_ADMIN') return null;
  return session.user;
}
async function inspect(kind: Kind, id: string, client: any = prisma): Promise<Snapshot | null> {
  if (kind === 'exercise') {
    const x = await client.exercise.findUnique({ where: { id }, select: { id: true, name: true, clubId: true } });
    return x ? { kind, id, label: x.name, clubId: x.clubId, dependencies: [], blocked: [] } : null;
  }
  if (kind === 'technical-calendar-event') {
    const x = await client.technicalCalendarEvent.findUnique({ where: { id }, select: { id: true, title: true, clubId: true } });
    return x ? { kind, id, label: x.title, clubId: x.clubId, dependencies: [], blocked: [] } : null;
  }
  if (kind === 'opponent-club') {
    const x = await client.opponentClub.findUnique({ where: { id }, select: { id: true, name: true, clubId: true, _count: { select: { matches: true } } } });
    return x ? { kind, id, label: x.name, clubId: x.clubId, dependencies: [{ label: 'Jogos associados (preservados; apenas a ligação ao adversário será removida)', count: x._count.matches, action: 'preserve' }], blocked: [] } : null;
  }
  if (kind === 'planning-cycle') {
    const x = await client.planningCycle.findUnique({ where: { id }, select: { id: true, name: true, clubId: true } });
    if (!x) return null;
    const [children, trainings] = await Promise.all([
      client.planningCycle.count({ where: { parentId: id } }),
      client.trainingSession.count({ where: { planningCycleId: id } }),
    ]);
    const dependencies = [
      { label: 'Subciclos associados', count: children, action: 'block' as const },
      { label: 'Sessões de treino associadas', count: trainings, action: 'block' as const },
    ];
    return { kind, id, label: x.name, clubId: x.clubId, dependencies, blocked: [
      ...(children ? ['Existem subciclos associados.'] : []),
      ...(trainings ? ['Existem sessões de treino associadas.'] : []),
    ] };
  }
  const x = await client.sportsSeason.findUnique({ where: { id }, select: { id: true, label: true, clubId: true, isActive: true } });
  if (!x) return null;
  const teams = await client.team.count({ where: { OR: [{ sportsSeasonId: id }, { clubId: x.clubId, season: x.label }] } });
  return { kind, id, label: x.label, clubId: x.clubId, dependencies: [{ label: 'Equipas e histórico associado (preservados; impedem a eliminação)', count: teams, action: 'block' }], blocked: [...(x.isActive ? ['A época está ativa. Desativa-a antes de eliminar.'] : []), ...(teams ? ['Existem equipas ou histórico associados. Reassocia ou resolve esses elementos primeiro.'] : [])] };
}
function fingerprint(s: Snapshot) {
  return JSON.stringify({ kind: s.kind, id: s.id, label: s.label, clubId: s.clubId, dependencies: s.dependencies, blocked: s.blocked });
}
function signPreview(s: Snapshot) {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error('AUTH_SECRET inválido');
  const payload = Buffer.from(JSON.stringify({ snapshot: fingerprint(s), expiresAt: Date.now() + 5 * 60 * 1000 })).toString('base64url');
  const signature = createHmac('sha256', secret).update(payload).digest('base64url');
  return payload + '.' + signature;
}
function validPreview(token: unknown, current: Snapshot) {
  if (typeof token !== 'string' || token.length > 4096) return false;
  const [payload, signature, extra] = token.split('.');
  const secret = process.env.AUTH_SECRET;
  if (!payload || !signature || extra !== undefined || !secret || secret.length < 32) return false;
  const expected = createHmac('sha256', secret).update(payload).digest();
  let supplied: Buffer;
  try { supplied = Buffer.from(signature, 'base64url'); } catch { return false; }
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return false;
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return Number.isFinite(decoded.expiresAt) && decoded.expiresAt > Date.now() && decoded.snapshot === fingerprint(current);
  } catch { return false; }
}
async function remove(s: Snapshot, client: any) {
  if (s.kind === 'exercise') await client.exercise.delete({ where: { id: s.id } });
  else if (s.kind === 'technical-calendar-event') await client.technicalCalendarEvent.delete({ where: { id: s.id } });
  else if (s.kind === 'opponent-club') await client.opponentClub.delete({ where: { id: s.id } }); // Match relation is SetNull; match records survive.
  else if (s.kind === 'sports-season') await client.sportsSeason.delete({ where: { id: s.id } });
  else if (s.kind === 'planning-cycle') await client.planningCycle.delete({ where: { id: s.id } });
}
export async function POST(req: NextRequest) {
  const user = await actor();
  if (!user) return fail('Apenas o SUPER_ADMIN pode utilizar a eliminação segura.', 403);
  if (!financeOriginAllowed(req)) return fail('Origem não autorizada.', 403);
  if (req.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return fail('JSON obrigatório.', 415);
  const body = await req.json().catch(() => null);
  const kind = body?.kind as Kind;
  const id = typeof body?.id === 'string' ? body.id.trim() : '';
  const mode = body?.mode;
  if (!kinds.includes(kind) || !id || id.length > 128 || !['preview', 'confirm'].includes(mode)) return fail('Pedido inválido.');
  if (mode === 'preview') {
    const snapshot = await inspect(kind, id);
    if (!snapshot) return fail('Registo não encontrado.', 404);
    return NextResponse.json({ snapshot, confirmationToken: signPreview(snapshot), expiresInSeconds: 300, requiresExplicitConfirmation: true });
  }
  if (body?.confirmation !== 'ELIMINAR' || typeof body?.confirmationToken !== 'string') return fail('Confirmação explícita obrigatória.');
  try {
    const result = await prisma.$transaction(async tx => {
      const current = await inspect(kind, id, tx);
      if (!current) throw new Error('NOT_FOUND');
      if (!validPreview(body.confirmationToken, current)) throw new Error('CHANGED');
      if (current.blocked.length) throw new Error('BLOCKED:' + current.blocked.join(' '));
      await remove(current, tx);
      await tx.safeDeletionAudit.create({ data: { actorId: user.id, targetKind: current.kind, targetId: current.id, targetLabel: current.label, clubId: current.clubId, dependencies: current.dependencies } });
      return current;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return NextResponse.json({ ok: true, deleted: { kind: result.kind, id: result.id, label: result.label }, preserved: result.dependencies.filter(x => x.count && x.action === 'preserve') });
  } catch (error) {
    if (error instanceof Error && error.message === 'NOT_FOUND') return fail('O registo já não existe.', 404);
    if (error instanceof Error && error.message === 'CHANGED') return fail('As dependências ou os dados foram alterados desde a pré-visualização. Atualiza a análise antes de confirmar.', 409);
    if (error instanceof Error && error.message.startsWith('BLOCKED:')) return fail(error.message.slice(8), 409);
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') return fail('Existem relações adicionais que impedem a eliminação. Nenhum dado foi apagado.', 409);
    return fail('Não foi possível eliminar o registo. Nenhum dado foi apagado.', 500);
  }
}
