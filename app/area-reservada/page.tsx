import { redirect } from 'next/navigation';
import { currentUser } from '../../lib/session';
export const dynamic = 'force-dynamic';
export default async function PrivateArea() {
  const user = await currentUser();
  if (!user) redirect('/login');
  return <section className="hero"><div className="eyebrow">ÁREA RESERVADA</div><h1>Olá, {user.name || user.email}</h1><p>Perfil: {user.role}</p>{user.role === 'ADMIN' && <p><a href="/admin/utilizadores">Gerir utilizadores</a> · <a href="/admin/desporto">Gestão desportiva</a></p>}{['ADMIN','COACH'].includes(user.role) && <p><a href="/avaliacoes">Avaliações técnicas</a></p>}<p>A gestão de equipas e atletas está disponível para administradores. As avaliações serão disponibilizadas numa próxima versão.</p><form action="/api/auth/logout" method="post"><button type="submit">Terminar sessão</button></form></section>;
}
