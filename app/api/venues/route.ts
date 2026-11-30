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
function parseVenue(body: any) {
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const address = typeof body.address === 'string' ? body.address.trim() : '';
  const notes = typeof body.notes === 'string' ? body.notes.trim() : '';
  if (!name || name.length > 160 || address.length > 300 || notes.length > 3000) throw new Error('Nome, morada ou notas inválidas.');
  const latitude = body.latitude === '' || body.latitude == null ? null : Number(body.latitude);
  const longitude = body.longitude === '' || body.longitude == null ? null : Number(body.longitude);
  if ((latitude === null) !== (longitude === null)) throw new Error('Indica latitude e longitude em conjunto.');
  if (latitude !== null && (!Number.isFinite(latitude) || latitude < -90 || latitude > 90)) throw new Error('Latitude inválida.');
  if (longitude !== null && (!Number.isFinite(longitude) || longitude < -180 || longitude > 180)) throw new Error('Longitude inválida.');
  return { name, address: address || null, notes: notes || null, latitude, longitude };
}
function writeError(req: NextRequest) {
  if (!financeOriginAllowed(req)) return NextResponse.json({ error: 'Origem não autorizada' }, { status: 403 });
  if (req.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return NextResponse.json({ error: 'JSON obrigatório' }, { status: 415 });
  return null;
}
export async function GET() {
  const scope = await scopeForVenues();
  if (!scope || !['SUPER_ADMIN','CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE','COACH'].includes(scope.role)) return NextResponse.json({ error: 'Acesso negado' }, { status: 403 });
  if (!scope.global && !await canPerformClubAction({ userId: scope.userId, clubId: scope.clubId, role: scope.role, area: 'MATCHES', action: 'VIEW' })) return NextResponse.json({ error: 'Acesso negado' }, { status: 403 });
  return NextResponse.json({ venues: await prisma.venue.findMany({ where: scope.global ? {} : { clubId: scope.clubId! }, include: { _count: { select: { matches: true } } }, orderBy: { name: 'asc' } }) });
}
export async function POST(req: NextRequest) {
  const invalid = writeError(req); if (invalid) return invalid;
  const scope = await scopeForVenues();
  if (!scope || !(scope.global || await canPerformClubAction({ userId: scope.userId, clubId: scope.clubId, role: scope.role, area: 'MATCHES', action: 'CREATE' }))) return NextResponse.json({ error: 'Acesso negado' }, { status: 403 });
  try {
    const body = await req.json(), data = parseVenue(body);
    const clubId = scope.global ? (typeof body.clubId === 'string' ? body.clubId : '') : scope.clubId!;
    if (!clubId || !await prisma.club.findFirst({ where: { id: clubId, isActive: true }, select: { id: true } })) return NextResponse.json({ error: 'Clube inválido' }, { status: 400 });
    const venue = await prisma.venue.create({ data: { ...data, clubId } });
    return NextResponse.json({ venue }, { status: 201 });
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : 'Dados inválidos' }, { status: 400 }); }
}
export async function PATCH(req: NextRequest) {
  const invalid = writeError(req); if (invalid) return invalid;
  const scope = await scopeForVenues();
  if (!scope || !(scope.global || await canPerformClubAction({ userId: scope.userId, clubId: scope.clubId, role: scope.role, area: 'MATCHES', action: 'UPDATE' }))) return NextResponse.json({ error: 'Acesso negado' }, { status: 403 });
  try {
    const body = await req.json(), id = typeof body.id === 'string' ? body.id : '';
    const old = await prisma.venue.findFirst({ where: { id, ...(scope.global ? {} : { clubId: scope.clubId! }) }, select: { id: true } });
    if (!old) return NextResponse.json({ error: 'Local não encontrado' }, { status: 404 });
    const venue = await prisma.venue.update({ where: { id }, data: parseVenue(body) });
    return NextResponse.json({ venue });
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : 'Dados inválidos' }, { status: 400 }); }
}
export async function DELETE(req: NextRequest) {
  const invalid = writeError(req); if (invalid) return invalid;
  const scope = await scopeForVenues();
  if (!scope || !(scope.global || await canPerformClubAction({ userId: scope.userId, clubId: scope.clubId, role: scope.role, area: 'MATCHES', action: 'DELETE' }))) return NextResponse.json({ error: 'Acesso negado' }, { status: 403 });
  try {
    const body = await req.json(), id = typeof body.id === 'string' ? body.id : '';
    const venue = await prisma.venue.findFirst({ where: { id, ...(scope.global ? {} : { clubId: scope.clubId! }) }, include: { _count: { select: { matches: true } } } });
    if (!venue) return NextResponse.json({ error: 'Local não encontrado' }, { status: 404 });
    if (venue._count.matches) return NextResponse.json({ error: 'O local está associado a jogos; edita-o em vez de o eliminar.' }, { status: 409 });
    await prisma.venue.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : 'Não foi possível eliminar' }, { status: 400 }); }
}
