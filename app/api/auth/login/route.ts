import { NextRequest, NextResponse } from 'next/server';
import { compare } from 'bcryptjs';
import { createHash } from 'node:crypto';
import { prisma } from '../../../../lib/db';
import { createSession } from '../../../../lib/session';
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body?.password === 'string' ? body.password : '';
  if (!email || email.length > 254 || !password || password.length > 1024)
    return NextResponse.json({ error: 'Credenciais inválidas.' }, { status: 400 });
  const ip = (request.headers.get('x-forwarded-for') || 'unknown').split(',')[0].trim();
  const key = createHash('sha256').update(email + ':' + ip).digest('hex');
  try {
    const throttle = await prisma.loginThrottle.findUnique({ where: { key } });
    if (throttle?.lockedUntil && throttle.lockedUntil > new Date())
      return NextResponse.json({ error: 'Demasiadas tentativas. Tente mais tarde.' }, { status: 429 });
    const user = await prisma.user.findUnique({ where: { email } });
    const valid = user?.passwordHash ? await compare(password, user.passwordHash) : false;
    if (!valid || !user || !user.isActive) {
      const attempts = (throttle?.attempts || 0) + 1;
      await prisma.loginThrottle.upsert({ where: { key }, create: { key, attempts: 1 }, update: { attempts: attempts >= 5 ? 0 : attempts, lockedUntil: attempts >= 5 ? new Date(Date.now() + 15 * 60_000) : null } });
      return NextResponse.json({ error: 'Email ou palavra-passe incorretos.' }, { status: 401 });
    }
    await prisma.loginThrottle.deleteMany({ where: { key } });
    await createSession(user.id);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'Serviço temporariamente indisponível.' }, { status: 503 });
  }
}
