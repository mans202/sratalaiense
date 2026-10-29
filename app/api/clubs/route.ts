import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '../../../lib/db';
import { sessionContext } from '../../../lib/session';
import { financeOriginAllowed } from '../../../lib/finance-origin';
import { canAccessClub } from '../../../lib/club-authorization-v034';

const clubInput = z.object({
  name: z.string().trim().min(2).max(160),
  slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(80),
  isActive: z.boolean().optional(),
  primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  secondaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  logoUrl: z.string().url().refine(v => v.startsWith('https://')).nullable().optional(),
  address: z.string().trim().max(250).nullable().optional(),
  email: z.union([z.email().max(160), z.literal('')]).nullable().optional(),
  phone: z.string().trim().max(50).nullable().optional(),
  website: z.union([z.url().max(250).refine(v => /^https:\/\//.test(v)), z.literal('')]).nullable().optional(),
});
const memberInput = z.object({
  clubId: z.string().min(1),
  userId: z.string().min(1),
  role: z.enum(['CLUB_MANAGER', 'ADMIN', 'COORDINATOR', 'ADMINISTRATIVE', 'COACH', 'GUARDIAN']),
  isActive: z.boolean().optional(),
});
async function authorized(clubId?: string, action: 'manage' | 'manage_members' = 'manage') {
  const session = await sessionContext();
  if (!session || session.impersonator || !session.user.isActive) return false;
  if (session.user.role === 'SUPER_ADMIN') return true;
  if (!clubId) return false;
  const memberships = await prisma.clubMembership.findMany({ where: { userId: session.user.id }, select: { clubId: true, role: true, isActive: true } });
  return canAccessClub({ id: session.user.id, role: session.user.role, isActive: session.user.isActive, memberships }, clubId, action);
}
const denied = () => NextResponse.json({ error: 'Acesso reservado ao administrador global.' }, { status: 403 });
const bad = () => NextResponse.json({ error: 'Dados inválidos.' }, { status: 400 });
export async function GET() {
  const session = await sessionContext();
  if (!session || session.impersonator || !session.user.isActive) return denied();
  const global = session.user.role === 'SUPER_ADMIN';
  const allowedClubIds = global ? [] : (await prisma.clubMembership.findMany({ where: { userId: session.user.id, isActive: true, club: { isActive: true } }, select: { clubId: true } })).map(m => m.clubId);
  const managedClubIds = global ? [] : (await prisma.clubMembership.findMany({ where: { userId: session.user.id, role: 'CLUB_MANAGER', isActive: true, club: { isActive: true } }, select: { clubId: true } })).map(m => m.clubId);
  const clubs = await prisma.club.findMany({
    where: global ? {} : { id: { in: allowedClubIds } },
    orderBy: { name: 'asc' },
    include: { memberships: { where: global ? {} : { OR: [{ userId: session.user.id }, { clubId: { in: managedClubIds } }] }, select: { userId: true, role: true, isActive: true, user: { select: { name: true, email: true } } } } },
  });
  return NextResponse.json({ clubs });
}
export async function POST(req: NextRequest) {
  if (!(await authorized())) return denied();
  if (!financeOriginAllowed(req)) return denied();
  const parsed = clubInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad();
  try {
    const club = await prisma.club.create({ data: parsed.data });
    return NextResponse.json({ club }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Não foi possível criar o clube; confirma que o identificador é único.' }, { status: 409 });
  }
}
export async function PATCH(req: NextRequest) {
  if (!financeOriginAllowed(req)) return denied();
  const body = await req.json().catch(() => null);
  const parsed = z.object({ id: z.string().min(1), ...clubInput.partial().shape }).safeParse(body);
  if (!parsed.success) return bad();
  const { id, ...data } = parsed.data;
  if (!(await authorized(id))) return denied();
  if (Object.keys(data).length === 0) return bad();
  if ((data.slug !== undefined || data.isActive !== undefined) && !(await authorized())) return denied();
  try {
    if (data.isActive === false) {
      const activeCount = await prisma.club.count({ where: { isActive: true } });
      const existing = await prisma.club.findUnique({ where: { id }, select: { isActive: true } });
      if (existing?.isActive && activeCount <= 1) return NextResponse.json({ error: 'Não é possível desativar o último clube ativo.' }, { status: 409 });
    }
    const club = await prisma.club.update({ where: { id }, data });
    return NextResponse.json({ club });
  } catch {
    return NextResponse.json({ error: 'Clube inexistente ou identificador duplicado.' }, { status: 409 });
  }
}
export async function PUT(req: NextRequest) {
  if (!financeOriginAllowed(req)) return denied();
  const parsed = memberInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad();
  const { clubId, userId, role, isActive } = parsed.data;
  if (!(await authorized(clubId, 'manage_members'))) return denied();
  if (role === 'ADMIN' && !(await authorized())) return denied();
  const [club, user] = await Promise.all([
    prisma.club.findUnique({ where: { id: clubId }, select: { id: true, isActive: true } }),
    prisma.user.findUnique({ where: { id: userId }, select: { id: true, isActive: true, role: true } }),
  ]);
  if (!club || !club.isActive || !user || !user.isActive) return NextResponse.json({ error: 'Clube ou utilizador inválido.' }, { status: 404 });
  // Serialize membership changes for a club so two concurrent demotions cannot
  // independently pass the last-admin check. The lock is scoped to this transaction.
  return prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE`;
    const account = await tx.user.findUnique({ where: { id: userId }, select: { role: true } });
    if (account?.role !== 'SUPER_ADMIN' && await tx.clubMembership.count({ where: { userId, clubId: { not: clubId } } }) > 0)
      return NextResponse.json({ error: 'O utilizador já está associado a outro clube. Cada utilizador só pode pertencer a um clube.' }, { status: 409 });
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${clubId}))::text`;
    const previous = await tx.clubMembership.findUnique({ where: { clubId_userId: { clubId, userId } } });
    if (previous?.role === 'CLUB_MANAGER' && previous.isActive && (role !== 'CLUB_MANAGER' || isActive === false)) {
      const managers = await tx.clubMembership.count({ where: { clubId, role: 'CLUB_MANAGER', isActive: true } });
      if (managers <= 1) return NextResponse.json({ error: 'Não é possível remover o último gestor do clube.' }, { status: 409 });
    }
    if (previous?.role === 'ADMIN' && previous.isActive && (role !== 'ADMIN' || isActive === false)) {
      const admins = await tx.clubMembership.count({ where: { clubId, role: 'ADMIN', isActive: true } });
      if (admins <= 1) return NextResponse.json({ error: 'Não é possível remover o último administrador do clube.' }, { status: 409 });
    }
    const member = await tx.clubMembership.upsert({
      where: { clubId_userId: { clubId, userId } },
      create: { clubId, userId, role, isActive: isActive ?? true },
      update: { role, ...(isActive === undefined ? {} : { isActive }) },
    });
    if (account?.role !== 'SUPER_ADMIN') await tx.user.update({where:{id:userId},data:{role}});
    return NextResponse.json({ member });
  });
}
