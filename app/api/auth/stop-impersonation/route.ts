import { financeOriginAllowed } from '../../../../lib/finance-origin';
import { NextRequest, NextResponse } from 'next/server';
import { createSession, sessionContext } from '../../../../lib/session';
export async function POST(req: NextRequest) {
  if (!req.headers.get('origin') || !financeOriginAllowed(req)) return NextResponse.json({ error: 'Origem inválida' }, { status: 403 });
  const session = await sessionContext();
  if (!session?.impersonator) return NextResponse.json({ error: 'Não existe impersonação ativa' }, { status: 403 });
  await createSession(session.impersonator.id);
  return NextResponse.redirect(new URL('/area-reservada', req.url), { status: 303 });
}
