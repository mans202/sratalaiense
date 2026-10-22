import { NextRequest, NextResponse } from 'next/server';
import { compare } from 'bcryptjs';
import { prisma } from '../../../../lib/db';
import { createSession } from '../../../../lib/session';

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body?.password === 'string' ? body.password : '';
  if (!email || email.length > 254 || !password || password.length > 1024) {
    return NextResponse.json({ error: 'Credenciais inválidas.' }, { status: 400 });
  }
  try {
    const user = await prisma.user.findUnique({ where: { email } });
    const valid = user?.passwordHash ? await compare(password, user.passwordHash) : false;
    if (!valid || !user) return NextResponse.json({ error: 'Email ou palavra-passe incorretos.' }, { status: 401 });
    await createSession(user.id);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'Serviço temporariamente indisponível.' }, { status: 503 });
  }
}
