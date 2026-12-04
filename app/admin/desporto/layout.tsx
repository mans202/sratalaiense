import { redirect } from 'next/navigation';
import { currentUser } from '../../../lib/session';

export const dynamic = 'force-dynamic';

const SPORTS_ADMIN_ROLES = ['SUPER_ADMIN', 'CLUB_MANAGER', 'ADMIN', 'COORDINATOR', 'ADMINISTRATIVE', 'COACH'];

export default async function SportsAdminLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (!SPORTS_ADMIN_ROLES.includes(user.role)) redirect('/area-reservada');
  return <>{children}</>;
}
