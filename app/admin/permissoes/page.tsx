import { redirect } from 'next/navigation';
import { sessionContext } from '../../../lib/session';
import { currentClubScope } from '../../../lib/tenant-context';
import { prisma } from '../../../lib/db';
import ClubPermissionsEditor from './permissions-editor';

export const dynamic = 'force-dynamic';

export default async function ClubPermissionsPage() {
  const session = await sessionContext();
  if (!session || session.impersonator) redirect('/login');
  const isGlobal = session.user.role === 'SUPER_ADMIN';
  const scope = isGlobal ? null : await currentClubScope(session.user.id);
  if (!isGlobal && scope?.role !== 'CLUB_MANAGER') redirect('/area-reservada');
  const clubs = isGlobal
    ? await prisma.club.findMany({ where: { isActive: true }, select: { id: true, name: true }, orderBy: { name: 'asc' } })
    : scope
      ? await prisma.club.findMany({ where: { id: scope.clubId, isActive: true }, select: { id: true, name: true } })
      : [];
  return <ClubPermissionsEditor clubs={clubs} />;
}
