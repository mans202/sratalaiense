import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '../../../../lib/db';
import { sessionContext } from '../../../../lib/session';
import { currentClubScope } from '../../../../lib/tenant-context';
import { canPerformClubAction } from '../../../../lib/club-permissions';
import { financeOriginAllowed } from '../../../../lib/finance-origin';

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });
const staffRoles = ['CLUB_MANAGER', 'ADMIN', 'COORDINATOR', 'ADMINISTRATIVE'] as const;

async function access() {
  const session = await sessionContext();
  if (!session || session.impersonator) return null;
  if (session.user.role === 'SUPER_ADMIN') return { global: true, clubId: null, userId: session.user.id, role: 'SUPER_ADMIN' };
  const scope = await currentClubScope(session.user.id);
  if (!scope || !staffRoles.includes(scope.role as typeof staffRoles[number])) return null;
  if (!await canPerformClubAction({ userId: session.user.id, clubId: scope.clubId, role: scope.role, area: 'ATHLETES', action: 'MANAGE' })) return null;
  return { global: false, clubId: scope.clubId, userId: session.user.id, role: scope.role };
}

export async function GET() {
  try {
    const viewer = await access();
    if (!viewer) return fail('Acesso negado.', 403);
    const [deliveries, athletes, clubs] = await Promise.all([
      prisma.equipmentDelivery.findMany({
        where: viewer.global ? {} : { clubId: viewer.clubId! },
        select: {
          id: true, clubId: true, itemName: true, quantity: true, season: true,
          deliveredAt: true, returnedAt: true, notes: true, createdAt: true,
          athlete: { select: { id: true, name: true } },
          club: { select: { name: true } },
          recordedBy: { select: { name: true, email: true } },
        },
        orderBy: [{ deliveredAt: 'desc' }, { createdAt: 'desc' }],
        take: 300,
      }),
      prisma.athlete.findMany({
        where: viewer.global ? { isActive: true } : { clubId: viewer.clubId!, isActive: true },
        select: { id: true, clubId: true, name: true },
        orderBy: { name: 'asc' },
        take: 500,
      }),
      viewer.global ? prisma.club.findMany({ where: { isActive: true }, select: { id: true, name: true }, orderBy: { name: 'asc' } }) : Promise.resolve([]),
    ]);
    return NextResponse.json({ deliveries, athletes, clubs, global: viewer.global }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('[equipment] list_failed', { type: error instanceof Error ? error.name : 'UnknownError' });
    return fail('Não foi possível carregar o registo de equipamento.', 503);
  }
}

export async function POST(request: NextRequest) {
  try {
    const viewer = await access();
    if (!viewer) return fail('Acesso negado.', 403);
    if (!financeOriginAllowed(request)) return fail('Origem não autorizada.', 403);
    const body = await request.json().catch(() => null);
    const clubId = viewer.clubId ?? (typeof body?.clubId === 'string' ? body.clubId.trim() : '');
    const athleteId = typeof body?.athleteId === 'string' ? body.athleteId.trim() : '';
    const itemName = typeof body?.itemName === 'string' ? body.itemName.trim() : '';
    const quantity = Number(body?.quantity);
    const season = body?.season === '' || body?.season == null ? null : body.season;
    const notes = body?.notes === '' || body?.notes == null ? null : body.notes;
    if (!clubId || !athleteId || itemName.length < 2 || itemName.length > 120 ||
        !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 1000 ||
        (season !== null && (typeof season !== 'string' || season.trim().length > 30)) ||
        (notes !== null && (typeof notes !== 'string' || notes.trim().length > 500)))
      return fail('Dados do equipamento inválidos.', 400);
    if (viewer.clubId && clubId !== viewer.clubId) return fail('Clube não autorizado.', 403);
    const dateText = typeof body?.deliveredAt === 'string' ? body.deliveredAt : '';
    if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(dateText)) return fail('Data de entrega inválida.', 400);
    const deliveredAt = new Date(dateText + 'T12:00:00.000Z');
    if (Number.isNaN(deliveredAt.getTime()) || deliveredAt.toISOString().slice(0, 10) !== dateText)
      return fail('Data de entrega inválida.', 400);
    const returnedText = typeof body?.returnedAt === 'string' && body.returnedAt ? body.returnedAt : '';
    let returnedAt: Date | null = null;
    if (returnedText) {
      if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(returnedText)) return fail('Data de devolução inválida.', 400);
      returnedAt = new Date(returnedText + 'T12:00:00.000Z');
      if (Number.isNaN(returnedAt.getTime()) || returnedAt.toISOString().slice(0, 10) !== returnedText || returnedAt < deliveredAt)
        return fail('Data de devolução inválida.', 400);
    }
    const [club, athlete] = await Promise.all([
      prisma.club.findFirst({ where: { id: clubId, isActive: true }, select: { id: true } }),
      prisma.athlete.findFirst({ where: { id: athleteId, clubId, isActive: true }, select: { id: true } }),
    ]);
    if (!club) return fail('Clube não encontrado.', 404);
    if (!athlete) return fail('Atleta não encontrado neste clube.', 404);
    const delivery = await prisma.equipmentDelivery.create({
      data: {
        clubId, athleteId, recordedById: viewer.userId, itemName, quantity,
        season: typeof season === 'string' ? season.trim() || null : null,
        deliveredAt, returnedAt, notes: typeof notes === 'string' ? notes.trim() || null : null,
      },
      select: { id: true, clubId: true, athleteId: true, itemName: true, quantity: true, deliveredAt: true, returnedAt: true },
    });
    return NextResponse.json({ delivery }, { status: 201 });
  } catch (error) {
    console.error('[equipment] create_failed', { type: error instanceof Error ? error.name : 'UnknownError' });
    return fail('Não foi possível registar a entrega.', 503);
  }
}
