import { NextResponse } from 'next/server';
import { prisma } from '../../../../lib/db';
import { currentUser } from '../../../../lib/session';
import { canManageFinance } from '../../../../lib/finance-policy';

export async function GET() {
  try {
    const user = await currentUser();
    if (!user) return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
    if (user.role !== 'GUARDIAN' && !canManageFinance(user.role))
      return NextResponse.json({ error: 'Acesso negado.' }, { status: 403 });
    const athletes = await prisma.athlete.findMany({
      where: user.role === 'GUARDIAN' ? { guardians: { some: { userId: user.id } } } : {},
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
      take: 500,
    });
    return NextResponse.json({ athletes });
  } catch (error) {
    console.error('[finance] athletes_failed', { type: error instanceof Error ? error.name : 'UnknownError' });
    return NextResponse.json({ error: 'Serviço financeiro indisponível.' }, { status: 503 });
  }
}
