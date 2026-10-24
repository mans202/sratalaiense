import { NextResponse } from 'next/server';
import { currentUser } from '../../../../lib/session';
export async function GET() {
  try {
    const user = await currentUser();
    return user ? NextResponse.json({ user }) : NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  } catch {
    return NextResponse.json({ error: 'Serviço temporariamente indisponível.' }, { status: 503 });
  }
}
