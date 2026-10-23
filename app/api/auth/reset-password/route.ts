import { NextRequest, NextResponse } from 'next/server';
import { hash } from 'bcryptjs';
import { prisma } from '../../../../lib/db';
import { hashToken } from '../../../../lib/password-reset';
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const token = typeof body?.token === 'string' ? body.token : '';
  const password = typeof body?.password === 'string' ? body.password : '';
  if (!/^[a-f0-9]{64}$/.test(token) || password.length < 12 || password.length > 128)
    return NextResponse.json({ error: 'Link ou palavra-passe inválidos. Use pelo menos 12 caracteres.' }, { status: 400 });
  const tokenHash = hashToken(token);
  const record = await prisma.passwordResetToken.findUnique({ where: { tokenHash } });
  if (!record || record.usedAt || record.expiresAt <= new Date() || !(await prisma.user.findUnique({where:{id:record.userId},select:{isActive:true}}))?.isActive)
    return NextResponse.json({ error: 'Link inválido ou expirado.' }, { status: 400 });
  const passwordHash = await hash(password, 12);
  const updated = await prisma.passwordResetToken.updateMany({ where: { id: record.id, usedAt: null, expiresAt: { gt: new Date() } }, data: { usedAt: new Date() } });
  if (updated.count !== 1) return NextResponse.json({ error: 'Link já utilizado.' }, { status: 400 });
  await prisma.user.update({ where: { id: record.userId }, data: { passwordHash } });
  await prisma.passwordResetToken.deleteMany({ where: { userId: record.userId, id: { not: record.id } } });
  return NextResponse.json({ ok: true });
}
