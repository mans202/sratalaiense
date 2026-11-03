import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '../../../../lib/db';
import { financeOriginAllowed } from '../../../../lib/finance-origin';
import { sessionContext } from '../../../../lib/session';
import { currentClubScope } from '../../../../lib/tenant-context';
import { canPerformClubAction } from '../../../../lib/club-permissions';

const fields = ['offensiveOrganization','defensiveOrganization','attackingTransitions','defensiveTransitions','attackingSetPieces','defensiveSetPieces'] as const;
const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });
async function context(action: 'VIEW' | 'UPDATE' = 'VIEW') {
  const session = await sessionContext();
  if (!session || session.impersonator || !session.user.isActive || session.user.role === 'GUARDIAN') return null;
  if (session.user.role === 'SUPER_ADMIN') return { userId: session.user.id, role: session.user.role, clubId: null, global: true };
  const member = await currentClubScope(session.user.id);
  if (!member || !await canPerformClubAction({ userId: session.user.id, clubId: member.clubId, role: member.role, area: 'TECHNICAL_COORDINATION', action })) return null;
  return { userId: session.user.id, role: member.role, clubId: member.clubId, global: false };
}
export async function GET() {
  const ctx = await context();
  if (!ctx) return fail('Acesso negado', 403);
  const methodology = ctx.global
    ? await prisma.clubTrainingMethodology.findMany({ include: { club: { select: { id: true, name: true } } } })
    : await prisma.clubTrainingMethodology.findUnique({ where: { clubId: ctx.clubId! } });
  return NextResponse.json({ methodology });
}
export async function PATCH(req: NextRequest) {
  if (!financeOriginAllowed(req)) return fail('Origem não autorizada', 403);
  if (req.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return fail('JSON obrigatório', 415);
  const ctx = await context('UPDATE');
  if (!ctx?.clubId) return fail('Sem permissão para editar metodologia', 403);
  const body = await req.json().catch(() => null);
  const data: { offensiveOrganization?: string | null; defensiveOrganization?: string | null; attackingTransitions?: string | null; defensiveTransitions?: string | null; attackingSetPieces?: string | null; defensiveSetPieces?: string | null } = {};
  for (const field of fields) {
    const value = body?.[field];
    if (value !== undefined && typeof value !== 'string') return fail('Campo metodológico inválido');
    if (typeof value === 'string' && value.length > 5000) return fail('Cada campo tem limite de 5000 caracteres');
    data[field] = typeof value === 'string' && value.trim() ? value.trim() : null;
  }
  const methodology = await prisma.clubTrainingMethodology.upsert({
    where: { clubId: ctx.clubId },
    create: { clubId: ctx.clubId, ...data },
    update: data,
  });
  return NextResponse.json({ methodology });
}
