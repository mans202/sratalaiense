import { redirect } from 'next/navigation';
import { currentUser } from '../../../lib/session';
export const dynamic = 'force-dynamic';
export default async function RestrictedAdminLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (!['SUPER_ADMIN','CLUB_MANAGER','ADMIN', 'COORDINATOR', 'ADMINISTRATIVE'].includes(user.role)) redirect('/area-reservada');
  return <>{children}</>;
}
