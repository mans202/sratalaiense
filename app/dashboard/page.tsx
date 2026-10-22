'use client';
import {useEffect,useState} from 'react';
type Dashboard={scope:'GLOBAL'|'ASSIGNED_TEAMS';counts:{teams:number;athletes:number;coaches:number;evaluations:number;published:number;drafts:number};average:number|null;seasons:{season:string;teams:number;athletes:number}[];recent:{id:string;athleteId:string;status:string;date:string}[]};
export default function DashboardPage(){
 const [data,setData]=useState<Dashboard|null>(null),[message,setMessage]=useState(''),[loading,setLoading]=useState(true);
 useEffect(()=>{void (async()=>{try{const r=await fetch('/api/dashboard',{cache:'no-store'});const body=await r.json();if(!r.ok){setMessage(body.error||'Acesso não autorizado.');return;}setData(body)}catch{setMessage('Não foi possível carregar os indicadores.')}finally{setLoading(false)}})()},[]);
 return <section className="hero"><div className="eyebrow">GESTÃO DESPORTIVA</div><h1>Dashboard desportivo</h1><p>{data?.scope==='GLOBAL'?'Indicadores globais do clube.':'Indicadores das equipas a que tens acesso.'}</p>
 {loading&&<p>A carregar indicadores...</p>}{message&&<p role="status">{message}</p>}
 {data&&<><div className="cards">{[
  ['Equipas',data.counts.teams],['Atletas',data.counts.athletes],['Treinadores',data.counts.coaches],
  ['Avaliações',data.counts.evaluations],['Publicadas',data.counts.published],['Rascunhos visíveis',data.counts.drafts],
 ].map(([label,value])=><article className="card" key={label}><strong>{label}</strong><p className="progress-stat">{value}</p></article>)}
 <article className="card"><strong>Média técnica publicada</strong><p className="progress-stat">{data.average===null?'—':data.average.toLocaleString('pt-PT',{minimumFractionDigits:1,maximumFractionDigits:1})+' / 5'}</p></article></div>
 <h2>Épocas desportivas</h2>{data.seasons.length?<div className="cards">{data.seasons.map(s=><article className="card" key={s.season}><strong>{s.season}</strong><p>{s.teams} equipa(s) · {s.athletes} atleta(s)</p></article>)}</div>:<p>Ainda não existem equipas neste âmbito.</p>}
 <h2>Avaliações recentes</h2>{data.recent.length?<ul>{data.recent.map(e=><li key={e.id}>{new Date(e.date).toLocaleDateString('pt-PT')} — {e.status==='PUBLISHED'?'Publicada':'Rascunho'} — <a href={'/historico-atletas?athleteId='+encodeURIComponent(e.athleteId)}>Consultar histórico</a></li>)}</ul>:<p>Sem avaliações disponíveis.</p>}
 </>}
 </section>;
}
