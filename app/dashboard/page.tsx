'use client';
import {useEffect,useState} from 'react';
type Dashboard={evaluationScope:'ATHLETES_IN_SELECTED_TEAMS';selectedSeason:string;availableSeasons:string[];scope:'GLOBAL'|'ASSIGNED_TEAMS';counts:{teams:number;athletes:number;coaches:number;evaluations:number;published:number;drafts:number};average:number|null;seasons:{season:string;teams:number;athletes:number}[];recent:{id:string;athleteId:string;status:string;date:string}[]};
export default function DashboardPage(){
 const [season,setSeason]=useState('');
 const [data,setData]=useState<Dashboard|null>(null),[message,setMessage]=useState(''),[loading,setLoading]=useState(true);
 useEffect(()=>{const controller=new AbortController();setLoading(true);setMessage('');void (async()=>{try{const r=await fetch('/api/dashboard'+(season?'?season='+encodeURIComponent(season):''),{cache:'no-store',signal:controller.signal});const body=await r.json();if(!r.ok){setMessage(body.error||'Acesso não autorizado.');return;}setData(body)}catch(error){if(!controller.signal.aborted)setMessage('Não foi possível carregar os indicadores.')}finally{if(!controller.signal.aborted)setLoading(false)}})();return ()=>controller.abort()},[season]);
 return <section className="hero"><div className="eyebrow">GESTÃO DESPORTIVA</div><h1>Dashboard desportivo</h1><p>{data?.scope==='GLOBAL'?'Indicadores globais do clube.':'Indicadores das equipas a que tens acesso.'}</p>
 {data&&<label>Época desportiva <select value={season} onChange={e=>setSeason(e.target.value)}><option value="">Todas as épocas</option>{data.availableSeasons.map(s=><option key={s} value={s}>{s}</option>)}</select></label>}
 {loading&&<p>A carregar indicadores...</p>}{message&&<p role="status">{message}</p>}
 {data&&!loading&&<><div className="cards">{[
  ['Equipas',data.counts.teams],['Atletas',data.counts.athletes],['Treinadores',data.counts.coaches],
  ['Avaliações',data.counts.evaluations],['Publicadas',data.counts.published],['Rascunhos visíveis',data.counts.drafts],
 ].map(([label,value])=><article className="card" key={label}><strong>{label}</strong><p className="progress-stat">{value}</p></article>)}
 <article className="card"><strong>Média técnica publicada</strong><p className="progress-stat">{data.average===null?'—':data.average.toLocaleString('pt-PT',{minimumFractionDigits:1,maximumFractionDigits:1})+' / 5'}</p></article></div>
 <h2>Épocas desportivas</h2>{data.seasons.length?<div className="cards">{data.seasons.map(s=><article className="card" key={s.season}><strong>{s.season}</strong><p>{s.teams} equipa(s) · {s.athletes} atleta(s)</p></article>)}</div>:<p>Ainda não existem equipas neste âmbito.</p>}
 <h2>Avaliações recentes</h2><p className="muted">As avaliações apresentadas pertencem aos atletas inscritos nas equipas selecionadas. Podem incluir registos de outras épocas, uma vez que as avaliações ainda não estão associadas a uma época específica.</p>{data.recent.length?<ul>{data.recent.map(e=><li key={e.id}>{new Date(e.date).toLocaleDateString('pt-PT')} — {e.status==='PUBLISHED'?'Publicada':'Rascunho'} — <a href={'/historico-atletas?athleteId='+encodeURIComponent(e.athleteId)}>Consultar histórico</a></li>)}</ul>:<p>Sem avaliações disponíveis.</p>}
 </>}
 </section>;
}
