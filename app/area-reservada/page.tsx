import Link from 'next/link';
import {redirect} from 'next/navigation';
import {currentUser} from '../../lib/session';
import './private-area.css';
export const dynamic='force-dynamic';
const roleLabels:Record<string,string>={SUPER_ADMIN:'Administrador global',CLUB_MANAGER:'Gestor de clube',ADMIN:'Administrador',COORDINATOR:'Coordenador',ADMINISTRATIVE:'Administrativo',COACH:'Treinador',GUARDIAN:'Encarregado de educação'};
export default async function PrivateArea(){
 const user=await currentUser();
 if(!user)redirect('/login');
 const admin=['SUPER_ADMIN','CLUB_MANAGER','ADMIN'].includes(user.role),coach=user.role==='COACH',sport=admin||coach||(user.role==='COORDINATOR' || user.role === 'ADMINISTRATIVE');
 const cards=[
  ...(user.role==='GUARDIAN'?[{href:'/meus-atletas',icon:'♙',title:'Os meus atletas',description:'Consulta presenças, jogos, avaliações publicadas e evolução de cada atleta associado.',action:'Consultar perfis'},{href:'/notificacoes',icon:'◉',title:'Notificações',description:'Acompanha avisos do clube e atualizações sobre os teus atletas.',action:'Ver notificações'},{href:'/meus-atletas/documentos',icon:'▧',title:'Inscrições e documentos',description:'Consulta pedidos documentais e envia os ficheiros necessários.',action:'Consultar documentos'},{href:'/financeiro',icon:'€',title:'Os meus pagamentos',description:'Consultar mensalidades dos atletas associados e enviar comprovativos.',action:'Consultar pagamentos'}]:[]),
  ...(sport?[{href:'/treinos',icon:'◫',title:'Calendário desportivo',description:'Treinos, jogos, presenças e volume de treino por escalão.',action:'Abrir calendário'}]:[]),
  ...(sport?[{href:'/jogos',icon:'⚽',title:'Jogos e resultados',description:'Consultar jogos, convocatórias e resultados da época.',action:'Consultar jogos'}]:[]),
  ...(sport?[{href:'/dashboard',icon:'▦',title:'Dashboard desportivo',description:'Indicadores, equipas e acompanhamento da época.',action:'Ver dashboard'},{href:'/avaliacoes',icon:'▤',title:'Avaliações técnicas',description:'Criar, editar e consultar avaliações dos atletas.',action:'Gerir avaliações'},{href:'/historico-atletas',icon:'◷',title:'Histórico dos atletas',description:'Evolução técnica e percurso desportivo por época.',action:'Consultar histórico'}]:[]),
  ...(['SUPER_ADMIN','CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE'].includes(user.role)?[{href:'/financeiro',icon:'€',title:'Gestão financeira',description:'Consultar cobranças, mensalidades e pagamentos.',action:'Abrir financeiro'}]:[]),
  ...(admin?[{href:'/admin/desporto',icon:'♧',title:'Atletas e equipas',description:'Gerir escalões, jogadores, treinadores e associações.',action:'Gestão desportiva'},{href:'/admin/utilizadores',icon:'♙',title:'Utilizadores e acessos',description:'Administrar contas e permissões da plataforma.',action:'Gerir utilizadores'}]:[])
 ];
 return <section className="private-home"><div className="eyebrow">ÁREA RESERVADA</div><div className="private-welcome"><div><h1>Olá, {user.name||user.email}</h1><p>Bem-vindo à plataforma New Game. Escolhe a área que pretendes consultar.</p></div><span className="private-role">{roleLabels[user.role]||user.role}</span></div>
 <div className="private-section-heading"><div><h2>Acesso rápido</h2><p>As tuas ferramentas e áreas de trabalho</p></div><span>{cards.length} áreas disponíveis</span></div>
 {cards.length?<div className="private-card-grid">{cards.map(card=><Link href={card.href} key={card.href} className="private-feature"><span className="private-feature-icon" aria-hidden="true">{card.icon}</span><h3>{card.title}</h3><p>{card.description}</p><span className="private-feature-action">{card.action} <span aria-hidden="true">→</span></span></Link>)}</div>:<div className="private-empty"><h2>Área pessoal</h2><p>A tua conta está ativa. As ferramentas disponíveis dependem do perfil e das permissões atribuídas.</p></div>}
 <div className="private-footer"><span>Conta: <strong>{user.email}</strong></span><form action="/api/auth/logout" method="post"><button type="submit">Terminar sessão</button></form></div>
 </section>;
}
