import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '../../../../lib/db';
import { sessionContext } from '../../../../lib/session';
import { financeOriginAllowed } from '../../../../lib/finance-origin';
import { canAccessClub } from '../../../../lib/club-authorization-v034';

const schema = z.object({
  clubId: z.string().min(1),
  primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  secondaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  logoUrl: z.string().url().refine(value => value.startsWith('https://')).nullable().optional(),
});
export async function PATCH(req: NextRequest) {
  const session = await sessionContext();
  if (!session || session.impersonator || !financeOriginAllowed(req)) return NextResponse.json({ error: 'Acesso negado.' }, { status: 403 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Dados inválidos.' }, { status: 400 });
  const { clubId, ...brand } = parsed.data;
  const target = await prisma.club.findUnique({ where: { id: clubId }, select: { isActive: true } });
  if (!target || (!target.isActive && session.user.role !== 'SUPER_ADMIN')) return NextResponse.json({ error: 'Clube indisponível.' }, { status: 404 });
  const memberships = await prisma.clubMembership.findMany({ where: { userId: session.user.id, isActive: true, club: { isActive: true } }, select: { clubId: true, role: true, isActive: true } });
  if (!canAccessClub({ id: session.user.id, role: session.user.role, isActive: session.user.isActive, memberships }, clubId, 'manage_brand')) {
    return NextResponse.json({ error: 'Sem permissão para personalizar este clube.' }, { status: 403 });
  }
  const club = await prisma.club.update({ where: { id: clubId }, data: brand, select: { id: true, logoUrl: true, primaryColor: true, secondaryColor: true } }).catch(() => null);
  if (!club) return NextResponse.json({ error: 'Clube não encontrado.' }, { status: 404 });
  return NextResponse.json({ club });
}
