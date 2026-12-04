import { redirect } from 'next/navigation';
import { currentUser } from '../../../lib/session';
import { canAccessSportsAdministration } from '../../../lib/sports-admin-access';

export const dynamic = 'force-dynamic';

export default async function SportsAdminLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (!canAccessSportsAdministration(user.role)) redirect('/area-reservada');
  return <>{children}</>;
}
