'use client';
import {evaluationGroups} from '../../lib/evaluation-criteria';
type PrintableEvaluation={id:string;status:string;createdAt:string;team:{id:string;name:string;season:string}|null;author:{name:string|null};observation:string|null;strengths:string|null;improvements:string|null;position:string|null;technicalDirector:string|null;birthDate:string|null;scores:{criterion:string;score:number}[]};
export default function EvaluationReport({evaluation,athleteName,onClose}:{evaluation:PrintableEvaluation;athleteName:string;onClose:()=>void}){
 const scoreMap=new Map(evaluation.scores.map(s=>[s.criterion,s.score]));
 const avg=evaluation.scores.length?evaluation.scores.reduce((sum,s)=>sum+s.score,0)/evaluation.scores.length:null;
 return <div className="evaluation-report-overlay" role="dialog" aria-modal="true" aria-label="Ficha de avaliação do jogador">
  <div className="evaluation-report-actions"><button type="button" onClick={onClose}>Fechar ficha</button><button type="button" onClick={()=>window.print()}>Imprimir / Guardar PDF</button></div>
  <article className="evaluation-report" id="evaluation-print">
   <header className="report-header"><img src="/logo-sra.svg" alt="Emblema da Sociedade Recreativa Atalaiense" width="76" height="76"/><div><p className="eyebrow">ESCOLA DE FUTEBOL · SOCIEDADE RECREATIVA ATALAIENSE</p><h1>Ficha de avaliação do jogador</h1><p>{evaluation.status==='PUBLISHED'?'Avaliação publicada':'Rascunho — não publicado'} · {new Date(evaluation.createdAt).toLocaleDateString('pt-PT')}</p></div></header>
   <div className="report-summary"><p><strong>Jogador</strong><span>{athleteName}</span></p><p><strong>Data de nascimento</strong><span>{evaluation.birthDate?new Date(evaluation.birthDate).toLocaleDateString('pt-PT'):'Não indicada'}</span></p><p><strong>Equipa / época</strong><span>{evaluation.team?evaluation.team.name+' · '+evaluation.team.season:'Não atribuída (avaliação anterior)'}</span></p><p><strong>Posição</strong><span>{evaluation.position||'Não indicada'}</span></p><p><strong>Classificação média</strong><span>{avg===null?'—':avg.toLocaleString('pt-PT',{minimumFractionDigits:1,maximumFractionDigits:1})+' / 5'}</span></p></div>
   {evaluationGroups.map(group=><section className="report-group" key={group.title}><h2>{group.title}</h2><table><thead><tr><th scope="col">Critério</th><th scope="col">Nota</th></tr></thead><tbody>{group.criteria.map(criterion=><tr key={criterion}><td>{criterion}</td><td>{scoreMap.get(criterion)??'—'} / 5</td></tr>)}</tbody></table></section>)}
   {evaluation.scores.some(s=>!evaluationGroups.some(g=>g.criteria.some(c=>c===s.criterion)))&&<section className="report-group"><h2>Critérios de avaliações anteriores</h2><table><tbody>{evaluation.scores.filter(s=>!evaluationGroups.some(g=>g.criteria.some(c=>c===s.criterion))).map(s=><tr key={s.criterion}><td>{s.criterion}</td><td>{s.score} / 5</td></tr>)}</tbody></table></section>}
   <section className="report-notes"><h2>Parecer técnico</h2><h3>Observação geral</h3><p>{evaluation.observation||'Não indicada'}</p><h3>Pontos fortes</h3><p>{evaluation.strengths||'Não indicados'}</p><h3>Pontos a melhorar</h3><p>{evaluation.improvements||'Não indicados'}</p><h3>Diretor técnico / responsável</h3><p>{evaluation.technicalDirector||evaluation.author.name||'Não indicado'}</p></section>
   <footer className="report-footer">Documento de acompanhamento desportivo · Acesso reservado · SR Atalaiense</footer>
  </article>
 </div>;
}
