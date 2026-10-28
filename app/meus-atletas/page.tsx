import Link from 'next/link';
import {redirect} from 'next/navigation';
import {currentUser,sessionContext} from '../../lib/session';
import {prisma} from '../../lib/db';
import {currentClubScope} from '../../lib/tenant-context';
import '../treinos/training.css';
export const dynamic='force-dynamic';
export default async function GuardianAthletes(){
 const user=await currentUser();if(!user)redirect('/login');
 const session=await sessionContext();
 const globalAdmin=user.role==='SUPER_ADMIN'&&!session?.impersonator;
 const scope=globalAdmin?null:await currentClubScope(user.id);
 if(!globalAdmin&&!scope)return <main className="training-page"><h1>Clube não autorizado</h1></main>;
 const role=scope?.role??user.role;
 if(!['GUARDIAN','SUPER_ADMIN','CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE'].includes(role))return <main className="training-page"><h1>Acesso reservado</h1></main>;
 const athletes=await prisma.athlete.findMany({where:{...(scope?{clubId:scope.clubId}:{}),...(role==='GUARDIAN'?{guardians:{some:{userId:user.id}}}:{})},select:{id:true,name:true,photoDataUrl:true,jerseyNumber:true,memberships:{select:{team:{select:{name:true,season:true}}}}},orderBy:{name:'asc'},take:200});
 return <main className="training-page"><header className="training-heading family-athletes-hero"><div><span className="training-eyebrow">{user.role==='GUARDIAN'?'ÁREA DA FAMÍLIA':'GESTÃO DESPORTIVA'}</span><h1>{user.role==='GUARDIAN'?'Os meus atletas':'Perfis desportivos'}</h1><p>Presenças, volume de treino, jogos e avaliações publicadas.</p></div></header><div className="training-summary-grid">{athletes.map(a=><Link key={a.id} href={'/atleta/'+a.id+'/treinos'} className="training-athlete-card"><div className="training-athlete-card-top">{a.photoDataUrl?<img className="training-athlete-card-photo" src={a.photoDataUrl} alt={"Fotografia de "+a.name}/>:<span className="training-athlete-card-photo training-athlete-card-initial" aria-label="Sem fotografia">{a.name.trim().charAt(0).toUpperCase()}</span>}<div className="training-athlete-card-info"><strong>{a.name}</strong><span>{a.memberships.map(m=>m.team.name+' · '+m.team.season).join(' · ')||'Sem escalão atribuído'}</span></div></div><small>Consultar perfil desportivo →</small></Link>)}</div>{!athletes.length&&<section className="training-panel"><h2>Ainda não existem atletas associados à tua conta</h2><p>Solicita à coordenação que confirme a ligação entre o encarregado de educação e o atleta.</p></section>}</main>;
}
