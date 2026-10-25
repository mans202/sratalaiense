import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '../../../../lib/db';
import { currentUser } from '../../../../lib/session';
import { sendPasswordSetup } from '../../../../lib/password-reset';
import { canAssignRole } from '../../../../lib/user-admin-policy';
const roles = ['ADMIN','COORDINATOR','ADMINISTRATIVE','COACH','GUARDIAN'] as const;
export async function GET() {
  const user = await currentUser();
  if (!user || !['ADMIN','COORDINATOR','ADMINISTRATIVE'].includes(user.role)) return NextResponse.json({ error: 'Acesso negado' }, { status: 403 });
  const users = await prisma.user.findMany({ select: { id: true, email: true, name: true, role: true, isActive: true, createdAt: true }, orderBy: { createdAt: 'desc' } });
  return NextResponse.json({ users, viewerRole: user.role, viewerId: user.id });
}
export async function POST(request: NextRequest) {
  const admin = await currentUser();
  if (!admin || !['ADMIN','COORDINATOR', 'ADMINISTRATIVE'].includes(admin.role)) return NextResponse.json({ error: 'Acesso negado' }, { status: 403 });
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  const role = body?.role;
  if (!email.includes('@') || email.length > 254 || name.length > 120 || !roles.includes(role) || !canAssignRole(admin.role, role))
    return NextResponse.json({ error: 'Dados inválidos' }, { status: 400 });
  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) return NextResponse.json({ error: 'Utilizador já existe' }, { status: 409 });
  const user = await prisma.user.create({ data: { email, name, role } });
  try { await sendPasswordSetup(user.id, email); }
  catch { await prisma.user.delete({ where: { id: user.id } }); return NextResponse.json({ error: 'Não foi possível enviar o convite' }, { status: 503 }); }
  return NextResponse.json({ id: user.id }, { status: 201 });
}
