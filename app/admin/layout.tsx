import Link from 'next/link';
import { redirect } from 'next/navigation';
import { currentUser } from '../../lib/session';

export const dynamic = 'force-dynamic';

const items = [
  { href: '/area-reservada', label: 'Início' },
  { href: '/admin/utilizadores', label: 'Utilizadores' },
  { href: '/avaliacoes', label: 'Avaliações técnicas' },
  { href: '/admin/desporto#equipas', label: 'Equipas e épocas' },
  { href: '/admin/desporto#atletas', label: 'Atletas' },
  { href: '/admin/desporto#associacoes', label: 'Treinadores e associações' },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (user.role !== 'ADMIN') redirect('/area-reservada');

  return (
    <div className="admin-shell">
      <nav className="admin-menu" aria-label="Menu de administração">
        <div className="admin-menu-heading">Administração</div>
        {items.map(item => <Link key={item.href} href={item.href}>{item.label}</Link>)}
      </nav>
      <div className="admin-content">{children}</div>
    </div>
  );
}
