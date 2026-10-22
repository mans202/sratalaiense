import { redirect } from 'next/navigation';
import { currentUser } from '../../lib/session';
export const dynamic = 'force-dynamic';
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (user.role !== 'ADMIN') redirect('/area-reservada');
  return <>{children}</>;
}
