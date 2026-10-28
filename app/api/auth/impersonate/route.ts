import { financeOriginAllowed } from '../../../../lib/finance-origin';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '../../../../lib/db';
import { createImpersonationSession, sessionContext } from '../../../../lib/session';

export async function POST(req: NextRequest) {
  const origin = req.headers.get('origin');
  if (!origin || !financeOriginAllowed(req)) return NextResponse.json({ error: 'Origem inválida' }, { status: 403 });
  const session = await sessionContext();
  if (!session || session.impersonator || session.user.role !== 'SUPER_ADMIN') return NextResponse.json({ error: 'Acesso negado' }, { status: 403 });
  const form = await req.formData().catch(() => null);
  const targetId = form?.get('userId');
  if (typeof targetId !== 'string' || !targetId || targetId === session.user.id) return NextResponse.json({ error: 'Utilizador inválido' }, { status: 400 });
  const target = await prisma.user.findUnique({ where: { id: targetId }, select: { id: true, role: true, isActive: true } });
  if (!target || !target.isActive || target.role === 'SUPER_ADMIN') return NextResponse.json({ error: 'Só é possível assumir perfis não administradores' }, { status: 400 });
  await createImpersonationSession(session.user.id, target.id);
  return NextResponse.redirect(new URL('/area-reservada', req.url), { status: 303 });
}
