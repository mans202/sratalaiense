import Link from 'next/link';
import {redirect} from 'next/navigation';
import {currentUser,sessionContext} from '../../lib/session';
import {prisma} from '../../lib/db';
import {currentClubScope} from '../../lib/tenant-context';
import '../treinos/training.css';
import './family-match-stats.css';
import './family-evaluations.css';
import { summarizeAthleteMatchStats } from '../../lib/match-summary';
import { familyEvaluationFilter } from '../../lib/family-evaluation-policy';
export const dynamic='force-dynamic';
export default async function GuardianAthletes(){
 const user=await currentUser();if(!user)redirect('/login');
 const session=await sessionContext();
 const globalAdmin=user.role==='SUPER_ADMIN'&&!session?.impersonator;
 const scope=globalAdmin?null:await currentClubScope(user.id);
 if(!globalAdmin&&!scope)return <main className="training-page"><h1>Clube não autorizado</h1></main>;
 const role=scope?.role??user.role;
 if(!['GUARDIAN','SUPER_ADMIN','CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE'].includes(role))return <main className="training-page"><h1>Acesso reservado</h1></main>;
 const athletes=await prisma.athlete.findMany({where:{...(scope?{clubId:scope.clubId}:{}),...(role==='GUARDIAN'?{guardians:{some:{userId:user.id}}}:{})},select:{id:true,name:true,photoDataUrl:true,jerseyNumber:true,memberships:{select:{team:{select:{id:true,name:true,season:true,clubId:true}}}},matchStats:{where:{played:true,match:{status:'COMPLETED',...(scope?{clubId:scope.clubId}:{})}},select:{minutes:true,goals:true,assists:true,rating:true}},evaluations:{where:familyEvaluationFilter(scope?.clubId??null),select:{id:true,createdAt:true,periodYear:true,periodQuarter:true,observation:true,strengths:true,improvements:true},orderBy:{createdAt:'desc'},take:4}},orderBy:{name:'asc'},take:200});
 const clubIds=[...new Set(athletes.flatMap(a=>a.memberships.map(m=>m.team.clubId).filter((id):id is string=>!!id)))];
 const clubs=clubIds.length?await prisma.club.findMany({where:{id:{in:clubIds}},select:{id:true,name:true}}):[];
 const clubNames=new Map(clubs.map(club=>[club.id,club.name]));
 return <main className="training-page"><header className="training-heading family-athletes-hero"><div><span className="training-eyebrow">{user.role==='GUARDIAN'?'ÁREA DA FAMÍLIA':'GESTÃO DESPORTIVA'}</span><h1>{user.role==='GUARDIAN'?'Os meus atletas':'Perfis desportivos'}</h1><p>Presenças, volume de treino, jogos e avaliações publicadas.</p></div></header><div className="training-summary-grid family-athletes-grid">{athletes.map(a=>{const stats=summarizeAthleteMatchStats(a.matchStats);return <Link key={a.id} href={'/atleta/'+a.id+'/treinos'} className="training-athlete-card"><div className="training-athlete-card-top">{a.photoDataUrl?<img className="training-athlete-card-photo" src={a.photoDataUrl} alt={"Fotografia de "+a.name}/>:<span className="training-athlete-card-photo training-athlete-card-initial" aria-label="Sem fotografia">{a.name.trim().charAt(0).toUpperCase()}</span>}<div className="training-athlete-card-info"><strong>{a.name}</strong><span>{a.memberships.map(m=>m.team.name+' · '+m.team.season+' · '+((m.team.clubId?clubNames.get(m.team.clubId):undefined)||'Clube por associar')).join(' · ')||'Sem escalão atribuído'}</span></div></div><dl className="family-match-stats" aria-label={"Estatísticas de jogo de "+a.name}><div><dt>Presenças</dt><dd>{stats.games}</dd></div><div><dt>Minutos</dt><dd>{stats.minutes}</dd></div><div><dt>Golos</dt><dd>{stats.goals}</dd></div><div><dt>Assistências</dt><dd>{stats.assists}</dd></div><div><dt>Nota média</dt><dd>{stats.averageRating===null?'—':stats.averageRating.toLocaleString('pt-PT',{minimumFractionDigits:1,maximumFractionDigits:1})}</dd></div></dl>{a.evaluations.map(evaluation=><section key={evaluation.id} className="family-latest-evaluation" aria-label={"Avaliação publicada de "+a.name}><h2>Avaliação publicada · {evaluation.periodQuarter?`${evaluation.periodQuarter}.º trimestre de ${evaluation.periodYear}`:evaluation.createdAt.toLocaleDateString('pt-PT',{timeZone:'Europe/Lisbon'})}</h2>{evaluation.observation&&<p>{evaluation.observation}</p>}{evaluation.strengths&&<p><strong>Pontos fortes:</strong> {evaluation.strengths}</p>}{evaluation.improvements&&<p><strong>A desenvolver:</strong> {evaluation.improvements}</p>}</section>)}<small>Consultar perfil desportivo →</small></Link>})}</div>{!athletes.length&&<section className="training-panel"><h2>Ainda não existem atletas associados à tua conta</h2><p>Solicita à coordenação que confirme a ligação entre o encarregado de educação e o atleta.</p></section>}</main>;
}
