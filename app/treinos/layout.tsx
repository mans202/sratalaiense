import Link from 'next/link';
import { redirect } from 'next/navigation';
import { currentUser } from '../../lib/session';

export default async function TrainingsLayout({children}:{children:React.ReactNode}) {
 const user=await currentUser();
 if(!user)redirect('/login?next=%2Ftreinos');
 if(!['SUPER_ADMIN','CLUB_MANAGER','ADMIN','COORDINATOR', 'ADMINISTRATIVE','COACH'].includes(user.role))return <section className='training-page' aria-labelledby='restricted-title' style={{maxWidth:900,margin:'auto',padding:32}}><h1 id='restricted-title'>Acesso reservado</h1><p>O seu perfil não tem permissão para consultar ou gerir treinos.</p><Link href='/area-reservada'>Voltar à área reservada</Link></section>;
 return <>{children}</>;
}
