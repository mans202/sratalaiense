'use client';
import {useEffect,useState,type FormEvent} from 'react';
type Athlete={id:string;name:string};
type Evaluation={id:string;status:string;createdAt:string;author:{name:string|null};scores:{criterion:string;score:number}[]};
const criteria=['Passe','Receção','Condução','Remate','Posicionamento'];
export default function EvaluationsPage(){
 const [athletes,setAthletes]=useState<Athlete[]>([]),[athleteId,setAthleteId]=useState(''),[evaluations,setEvaluations]=useState<Evaluation[]>([]);
 const [scores,setScores]=useState<Record<string,number>>(Object.fromEntries(criteria.map(x=>[x,3])));
 const [message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{void (async()=>{try{const r=await fetch('/api/evaluation-athletes',{cache:'no-store'});if(!r.ok){setMessage('Acesso não autorizado.');return;}setAthletes((await r.json()).athletes)}catch{setMessage('Erro de ligação.')}})()},[]);
 async function load(id:string){if(!id){setEvaluations([]);return;}try{const r=await fetch('/api/evaluations?athleteId='+encodeURIComponent(id),{cache:'no-store'});if(!r.ok){setMessage('Não foi possível consultar as avaliações.');return;}setEvaluations((await r.json()).evaluations)}catch{setMessage('Erro de ligação.')}}
 async function submit(e:FormEvent){e.preventDefault();if(!athleteId||busy)return;setBusy(true);setMessage('');try{const r=await fetch('/api/evaluations',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({athleteId,scores:criteria.map(criterion=>({criterion,score:scores[criterion]}))})});if(!r.ok){setMessage((await r.json()).error||'Erro ao guardar.');return;}setMessage('Avaliação guardada como rascunho.');await load(athleteId)}catch{setMessage('Erro de ligação.')}finally{setBusy(false)}}
 async function publish(id:string){if(busy||!window.confirm('Publicar esta avaliação?'))return;setBusy(true);try{const r=await fetch('/api/evaluations',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,status:'PUBLISHED'})});if(!r.ok){setMessage((await r.json()).error||'Não foi possível publicar.');return;}setMessage('Avaliação publicada.');await load(athleteId)}catch{setMessage('Erro de ligação.')}finally{setBusy(false)}}
 return <section className="hero"><div className="eyebrow">ACOMPANHAMENTO DESPORTIVO</div><h1>Avaliações técnicas</h1><p>Classificações de 1 a 5. As avaliações começam em rascunho.</p>
 <label>Atleta <select value={athleteId} onChange={e=>{setAthleteId(e.target.value);setMessage('');void load(e.target.value)}}><option value="">Selecionar atleta</option>{athletes.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
 {athleteId&&<><h2>Nova avaliação</h2><form onSubmit={submit} style={{display:'grid',gap:12,maxWidth:480}}>{criteria.map(c=><label key={c}>{c} <select value={scores[c]} onChange={e=>setScores(old=>({...old,[c]:Number(e.target.value)}))}>{[1,2,3,4,5].map(n=><option key={n} value={n}>{n}</option>)}</select></label>)}<button disabled={busy} type="submit">{busy?'A guardar...':'Guardar rascunho'}</button></form>
 <h2>Histórico de avaliações</h2>{evaluations.length===0?<p>Sem avaliações registadas.</p>:<div className="cards">{evaluations.map(v=><article className="card" key={v.id}><strong>{new Date(v.createdAt).toLocaleDateString('pt-PT')}</strong><p>{v.status==='PUBLISHED'?'Publicada':'Rascunho'} · {v.author.name||'Treinador'}</p><ul>{v.scores.map(s=><li key={s.criterion}>{s.criterion}: {s.score}/5</li>)}</ul>{v.status==='DRAFT'&&<button disabled={busy} type="button" onClick={()=>void publish(v.id)}>Publicar</button>}</article>)}</div>}</>}
 <p role="status" aria-live="polite">{message}</p></section>;
}
