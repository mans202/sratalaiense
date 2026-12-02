import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '../../../lib/db';
import { currentUser, sessionContext } from '../../../lib/session';
import { currentClubScope } from '../../../lib/tenant-context';
import { canPerformClubAction } from '../../../lib/club-permissions';
import { financeOriginAllowed } from '../../../lib/finance-origin';

async function scopeForVenues() {
  const user = await currentUser(), session = await sessionContext();
  if (!user || !session || session.user.id !== user.id || !user.isActive) return null;
  if (user.role === 'SUPER_ADMIN' && !session.impersonator) return { global: true, clubId: null as string | null, role: user.role, userId: user.id };
  const club = await currentClubScope(user.id);
  return club ? { global: false, clubId: club.clubId, role: club.role, userId: user.id } : null;
}
function parseVenue(body: any, previous?: { isDefault: boolean; opponentClubId: string | null }) {
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const address = typeof body.address === 'string' ? body.address.trim() : '';
  const notes = typeof body.notes === 'string' ? body.notes.trim() : '';
  if (!name || name.length > 160 || address.length > 300 || notes.length > 3000) throw new Error('Nome, morada ou notas inválidas.');
  const latitude = body.latitude === '' || body.latitude == null ? null : Number(body.latitude);
  const longitude = body.longitude === '' || body.longitude == null ? null : Number(body.longitude);
  if ((latitude === null) !== (longitude === null)) throw new Error('Indica latitude e longitude em conjunto.');
  if (latitude !== null && (!Number.isFinite(latitude) || latitude < -90 || latitude > 90)) throw new Error('Latitude inválida.');
  if (longitude !== null && (!Number.isFinite(longitude) || longitude < -180 || longitude > 180)) throw new Error('Longitude inválida.');
  const opponentClubId = body.opponentClubId === undefined ? (previous?.opponentClubId ?? null) : (typeof body.opponentClubId === 'string' && body.opponentClubId.trim() ? body.opponentClubId.trim() : null);
  const isDefault = typeof body.isDefault === 'boolean' ? body.isDefault : (previous?.isDefault ?? false);
  if (isDefault && !opponentClubId) throw new Error('Só podes definir um recinto predefinido para um clube adversário.');
  return { name, address: address || null, notes: notes || null, latitude, longitude, opponentClubId, isDefault };
}
function writeError(req: NextRequest) {
  if (!financeOriginAllowed(req)) return NextResponse.json({ error: 'Origem não autorizada' }, { status: 403 });
  if (req.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return NextResponse.json({ error: 'JSON obrigatório' }, { status: 415 });
  return null;
}
async function validateOpponentClub(opponentClubId: string | null, clubId: string) {
  if (!opponentClubId) return;
  const opponent = await prisma.opponentClub.findFirst({ where: { id: opponentClubId, clubId, isActive: true }, select: { id: true } });
  if (!opponent) throw new Error('O clube adversário não pertence ao teu clube ou está inativo.');
}
export async function GET() {
  const scope = await scopeForVenues();
  if (!scope || !['SUPER_ADMIN','CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE','COACH'].includes(scope.role)) return NextResponse.json({ error: 'Acesso negado' }, { status: 403 });
  if (!scope.global && !await canPerformClubAction({ userId: scope.userId, clubId: scope.clubId!, role: scope.role, area: 'MATCHES', action: 'VIEW' })) return NextResponse.json({ error: 'Acesso negado' }, { status: 403 });
  const venues = await prisma.venue.findMany({
    where: scope.global ? {} : { clubId: scope.clubId! },
    include: { opponentClub: { select: { id: true, name: true } }, _count: { select: { matches: true } } },
    orderBy: [{ opponentClubId: 'asc' }, { isDefault: 'desc' }, { name: 'asc' }],
  });
  return NextResponse.json({ venues });
}
export async function POST(req: NextRequest) {
  const invalid = writeError(req); if (invalid) return invalid;
  const scope = await scopeForVenues();
  if (!scope || !(scope.global || await canPerformClubAction({ userId: scope.userId, clubId: scope.clubId!, role: scope.role, area: 'MATCHES', action: 'CREATE' }))) return NextResponse.json({ error: 'Acesso negado' }, { status: 403 });
  try {
    const body = await req.json(), data = parseVenue(body);
    const clubId = scope.global ? (typeof body.clubId === 'string' ? body.clubId : '') : scope.clubId!;
    if (!clubId || !await prisma.club.findFirst({ where: { id: clubId, isActive: true }, select: { id: true } })) return NextResponse.json({ error: 'Clube inválido' }, { status: 400 });
    await validateOpponentClub(data.opponentClubId, clubId);
    const venue = await prisma.$transaction(async tx => {
      if (data.isDefault && data.opponentClubId) await tx.venue.updateMany({ where: { clubId, opponentClubId: data.opponentClubId, isDefault: true }, data: { isDefault: false } });
      return tx.venue.create({ data: { ...data, clubId } });
    });
    return NextResponse.json({ venue }, { status: 201 });
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : 'Dados inválidos' }, { status: 400 }); }
}
export async function PATCH(req: NextRequest) {
  const invalid = writeError(req); if (invalid) return invalid;
  const scope = await scopeForVenues();
  if (!scope || !(scope.global || await canPerformClubAction({ userId: scope.userId, clubId: scope.clubId!, role: scope.role, area: 'MATCHES', action: 'UPDATE' }))) return NextResponse.json({ error: 'Acesso negado' }, { status: 403 });
  try {
    const body = await req.json(), id = typeof body.id === 'string' ? body.id : '';
    const old = await prisma.venue.findFirst({ where: { id, ...(scope.global ? {} : { clubId: scope.clubId! }) } });
    if (!old) return NextResponse.json({ error: 'Local não encontrado' }, { status: 404 });
    const data = parseVenue(body, old);
    await validateOpponentClub(data.opponentClubId, old.clubId);
    const venue = await prisma.$transaction(async tx => {
      if (data.isDefault && data.opponentClubId) await tx.venue.updateMany({ where: { id: { not: id }, clubId: old.clubId, opponentClubId: data.opponentClubId, isDefault: true }, data: { isDefault: false } });
      return tx.venue.update({ where: { id }, data });
    });
    return NextResponse.json({ venue });
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : 'Dados inválidos' }, { status: 400 }); }
}
export async function DELETE(req: NextRequest) {
  const invalid = writeError(req); if (invalid) return invalid;
  const scope = await scopeForVenues();
  if (!scope || !(scope.global || await canPerformClubAction({ userId: scope.userId, clubId: scope.clubId!, role: scope.role, area: 'MATCHES', action: 'DELETE' }))) return NextResponse.json({ error: 'Acesso negado' }, { status: 403 });
  try {
    const body = await req.json(), id = typeof body.id === 'string' ? body.id : '';
    const venue = await prisma.venue.findFirst({ where: { id, ...(scope.global ? {} : { clubId: scope.clubId! }) }, include: { _count: { select: { matches: true } } } });
    if (!venue) return NextResponse.json({ error: 'Local não encontrado' }, { status: 404 });
    if (venue._count.matches) return NextResponse.json({ error: 'O local está associado a jogos; edita-o em vez de o eliminar.' }, { status: 409 });
    await prisma.venue.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : 'Não foi possível eliminar' }, { status: 400 }); }
}
