import Link from 'next/link';
import { sessionContext } from '../lib/session';
import { prisma } from '../lib/db';

export default async function GlobalNavigation() {
  const session = await sessionContext();
  const user = session?.user;
  const users = user?.role === 'ADMIN' && !session?.impersonator
    ? await prisma.user.findMany({ where: { role: { not: 'ADMIN' } }, select: { id: true, name: true, email: true, role: true }, orderBy: { email: 'asc' } })
    : [];
  return <><nav className="global-nav" aria-label="Navegação principal">
    <Link href="/">Início</Link>
    {user ? <>
      <Link href="/area-reservada">Área reservada</Link>
      {['ADMIN','COACH'].includes(user.role) && <Link href="/dashboard">Dashboard</Link>}
      {user.role === 'ADMIN' && <><Link href="/admin/utilizadores">Utilizadores</Link><Link href="/admin/desporto">Gestão desportiva</Link></>}
      {['ADMIN','COACH'].includes(user.role) && <><Link href="/avaliacoes">Avaliações</Link><Link href="/historico-atletas">Histórico dos atletas</Link></>}
      <span className="nav-profile">{user.name || user.email} · {user.role}</span>
      <form action="/api/auth/logout" method="post"><button type="submit">Sair</button></form>
    </> : <Link href="/login">Entrar</Link>}
  </nav>
  {session?.impersonator && <aside className="impersonation-banner" role="status"><strong>Modo de impersonação:</strong> {user?.name || user?.email} ({user?.role}). <form action="/api/auth/stop-impersonation" method="post"><button type="submit">Voltar ao administrador</button></form></aside>}
  {user?.role === 'ADMIN' && !session?.impersonator && users.length > 0 && <form className="impersonation-picker" action="/api/auth/impersonate" method="post"><label htmlFor="impersonate-user">Testar como outro perfil:</label><select id="impersonate-user" name="userId" required defaultValue=""><option value="" disabled>Selecionar utilizador</option>{users.map(u=><option key={u.id} value={u.id}>{u.name || u.email} — {u.role}</option>)}</select><button type="submit">Impersonar</button></form>}
  </>;
}
