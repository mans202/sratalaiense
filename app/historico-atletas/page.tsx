'use client';
import {useEffect,useState} from 'react';
type Athlete={id:string;name:string};
type History={athlete:{id:string;name:string};seasons:{id:string;name:string;season:string}[];evaluations:{id:string;status:string;createdAt:string;scores:{criterion:string;score:number}[]}[];evolution:{criterion:string;history:{date:string;score:number}[]}[]};
export default function AthleteHistoryPage(){
 const [athletes,setAthletes]=useState<Athlete[]>([]),[id,setId]=useState(''),[data,setData]=useState<History|null>(null),[message,setMessage]=useState(''),[loading,setLoading]=useState(false);
 useEffect(()=>{void (async()=>{try{const r=await fetch('/api/evaluation-athletes',{cache:'no-store'});if(!r.ok){setMessage('Acesso não autorizado.');return;}setAthletes((await r.json()).athletes)}catch{setMessage('Não foi possível carregar atletas.')}})()},[]);
 async function load(athleteId:string){setId(athleteId);setData(null);setMessage('');if(!athleteId)return;setLoading(true);try{const r=await fetch('/api/athlete-history?athleteId='+encodeURIComponent(athleteId),{cache:'no-store'});const body=await r.json();if(!r.ok){setMessage(body.error||'Erro ao carregar histórico.');return;}setData(body)}catch{setMessage('Serviço indisponível.')}finally{setLoading(false)}}
 return <section className="hero"><div className="eyebrow">EVOLUÇÃO DESPORTIVA</div><h1>Histórico dos atletas</h1><p>Equipas por época e evolução das avaliações técnicas publicadas.</p>
 <label>Selecionar atleta <select value={id} onChange={e=>void load(e.target.value)}><option value="">Selecionar atleta</option>{athletes.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
 {loading&&<p>A carregar...</p>}{message&&<p role="status">{message}</p>}
 {data&&<><h2>{data.athlete.name}</h2><h3>Percurso por época</h3>{data.seasons.length?<ul>{data.seasons.map(t=><li key={t.id}>{t.season} — {t.name}</li>)}</ul>:<p>Sem equipas associadas.</p>}
 <h3>Evolução por competência</h3>{data.evolution.length?<div className="cards">{data.evolution.map(item=><article className="card" key={item.criterion}><strong>{item.criterion}</strong><p>{item.history.length} avaliação(ões) publicada(s)</p><ol>{item.history.map((h,i)=><li key={i}>{new Date(h.date).toLocaleDateString('pt-PT')}: {h.score}/5</li>)}</ol>{item.history.length>1&&<p>Variação: {item.history[item.history.length-1].score-item.history[0].score>0?'+':''}{item.history[item.history.length-1].score-item.history[0].score} pontos</p>}</article>)}</div>:<p>Sem avaliações publicadas.</p>}
 <h3>Registos de avaliação</h3><ul>{data.evaluations.map(e=><li key={e.id}>{new Date(e.createdAt).toLocaleDateString('pt-PT')} — {e.status==='PUBLISHED'?'Publicada':'Rascunho'} — {e.scores.map(s=>s.criterion+': '+s.score).join(' · ')}</li>)}</ul></>}
 </section>;
}
