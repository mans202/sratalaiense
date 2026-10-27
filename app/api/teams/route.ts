import { NextResponse } from 'next/server';
import { currentUser } from '../../../lib/session';
import { prisma } from '../../../lib/db';
import { currentClubScope, multiClubEnabled } from '../../../lib/tenant-context';

export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  if (multiClubEnabled()) {
    const scope = await currentClubScope(user.id);
    if (!scope) return NextResponse.json({ error: 'Clube não autorizado' }, { status: 403 });
    if (!['ADMIN', 'COORDINATOR', 'ADMINISTRATIVE', 'COACH'].includes(scope.role))
      return NextResponse.json({ error: 'Sem permissão' }, { status: 403 });
    const teams = await prisma.team.findMany({
      where: { clubId: scope.clubId, ...(scope.role === 'COACH' ? { coaches: { some: { userId: user.id } } } : {}) },
      select: { id: true, name: true }, orderBy: { name: 'asc' },
    });
    return NextResponse.json({ teams });
  }
  if (!['ADMIN', 'COORDINATOR', 'ADMINISTRATIVE', 'COACH'].includes(user.role))
    return NextResponse.json({ error: 'Sem permissão' }, { status: 403 });
  const teams = await prisma.team.findMany({
    where: user.role === 'COACH' ? { coaches: { some: { userId: user.id } } } : {},
    select: { id: true, name: true }, orderBy: { name: 'asc' },
  });
  return NextResponse.json({ teams });
}
