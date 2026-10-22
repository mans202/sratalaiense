import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '../../../../lib/db';
import { sendPasswordSetup } from '../../../../lib/password-reset';
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!email || email.length > 254) return NextResponse.json({ error: 'Pedido inválido' }, { status: 400 });
  try {
    const user = await prisma.user.findUnique({ where: { email } });
    if (user) {
      const recent = await prisma.passwordResetToken.count({ where: { userId: user.id, createdAt: { gte: new Date(Date.now() - 15 * 60_000) } } });
      if (recent < 2) await sendPasswordSetup(user.id, email);
    }
  } catch { /* Resposta genérica para não revelar contas. */ }
  return NextResponse.json({ message: 'Se o endereço estiver registado, receberá instruções por email.' });
}
