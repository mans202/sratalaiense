import { cookies } from 'next/headers';
import { SignJWT, jwtVerify } from 'jose';
import { prisma } from './db';
import { membershipRoleMatchesUser } from './tenant-policy';

const cookieName = 'sra_session';
function secret() {
  const value = process.env.AUTH_SECRET;
  if (!value || value.length < 32) throw new Error('AUTH_SECRET must be at least 32 characters');
  return new TextEncoder().encode(value);
}
async function setSession(subject: string, adminId?: string) {
  const token = await new SignJWT(adminId ? { impersonatorId: adminId } : {})
    .setProtectedHeader({ alg: 'HS256' }).setSubject(subject)
    .setIssuedAt().setExpirationTime('8h').sign(secret());
  (await cookies()).set(cookieName, token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 28800 });
}
export async function createSession(userId: string) { await setSession(userId); }
export async function createImpersonationSession(adminId: string, targetId: string) {
  await setSession(targetId, adminId);
}
export async function clearSession() { (await cookies()).delete(cookieName); }
export async function sessionContext() {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ['HS256'] });
    if (!payload.sub) return null;
    const user = await prisma.user.findUnique({ where: { id: payload.sub }, select: { id: true, name: true, email: true, role: true, isActive: true } });
    if (!user || !user.isActive) return null;
    if (user.role !== 'SUPER_ADMIN') {
      const memberships = await prisma.clubMembership.findMany({ where: { userId: user.id, isActive: true, club: { isActive: true } }, include: { club: { select: { isActive: true } } } });
      // Inactive memberships are historical records, not active tenant associations.
      if (memberships.length !== 1 || !membershipRoleMatchesUser(user.role, memberships[0].role)) return null;
    }
    const impersonatorId = typeof payload.impersonatorId === 'string' ? payload.impersonatorId : null;
    if (!impersonatorId) return { user, impersonator: null };
    if (impersonatorId === user.id || user.role === 'SUPER_ADMIN') return null;
    const impersonator = await prisma.user.findUnique({ where: { id: impersonatorId }, select: { id: true, name: true, email: true, role: true, isActive: true } });
    if (!impersonator || !impersonator.isActive || impersonator.role !== 'SUPER_ADMIN') return null;
    return { user, impersonator };
  } catch { return null; }
}
export async function currentUser() { return (await sessionContext())?.user ?? null; }
