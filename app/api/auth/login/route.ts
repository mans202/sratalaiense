import { NextRequest, NextResponse } from 'next/server';
import { compare } from 'bcryptjs';
import { createHash } from 'node:crypto';
import { prisma } from '../../../../lib/db';
import { createSession } from '../../../../lib/session';
import { parseLoginCredentials } from '../../../../lib/login-validation';
import { verifyTurnstile } from '../../../../lib/turnstile';

function safeErrorCode(error: unknown): { errorName: string; errorCode?: string } {
  if (!error || typeof error !== 'object') return { errorName: 'UnknownError' };
  const value = error as { name?: unknown; code?: unknown };
  return {
    errorName: typeof value.name === 'string' ? value.name : 'Error',
    ...(typeof value.code === 'string' ? { errorCode: value.code } : {}),
  };
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const credentials = parseLoginCredentials(body);
  if (!credentials) return NextResponse.json({ error: 'Credenciais inválidas.' }, { status: 400 });

  const verified = await verifyTurnstile(body?.captchaToken, 'login');
  if (!verified) return NextResponse.json({ error: 'Verificação de segurança inválida.' }, { status: 403 });

  const { email, password } = credentials;
  const ip = (request.headers.get('x-forwarded-for') || 'unknown').split(',')[0].trim();
  const key = createHash('sha256').update(email + ':' + ip).digest('hex');
  let stage = 'login-throttle-read';

  try {
    const throttle = await prisma.loginThrottle.findUnique({ where: { key } });
    if (throttle?.lockedUntil && throttle.lockedUntil > new Date()) {
      return NextResponse.json({ error: 'Demasiadas tentativas. Tente mais tarde.' }, { status: 429 });
    }

    stage = 'user-read';
    const user = await prisma.user.findUnique({ where: { email } });
    stage = 'password-verify';
    const valid = user?.passwordHash ? await compare(password, user.passwordHash) : false;

    if (!valid || !user || !user.isActive) {
      stage = 'login-throttle-write';
      const attempts = (throttle?.attempts || 0) + 1;
      await prisma.loginThrottle.upsert({
        where: { key },
        create: { key, attempts: 1 },
        update: {
          attempts: attempts >= 5 ? 0 : attempts,
          lockedUntil: attempts >= 5 ? new Date(Date.now() + 15 * 60_000) : null,
        },
      });
      return NextResponse.json({ error: 'Email ou palavra-passe incorretos.' }, { status: 401 });
    }

    stage = 'login-throttle-clear';
    await prisma.loginThrottle.deleteMany({ where: { key } });
    stage = 'session-create';
    await createSession(user.id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    // Keep diagnostics useful without logging credentials, email, IP, tokens or database URLs.
    console.error('[auth.login] failed', { stage, ...safeErrorCode(error) });
    return NextResponse.json({ error: 'Serviço temporariamente indisponível.' }, { status: 503 });
  }
}
