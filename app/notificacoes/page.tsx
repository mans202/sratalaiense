'use client';
import {useEffect,useState} from 'react';
type Item={id:string;readAt:string|null;announcement:{title:string;body:string;createdAt:string;team:{name:string}|null}};
export default function NotificationsPage(){
 const [items,setItems]=useState<Item[]>([]),[error,setError]=useState(''),[loading,setLoading]=useState(true),[busy,setBusy]=useState('');
 async function refresh(){setLoading(true);setError('');try{const r=await fetch('/api/notifications',{cache:'no-store'});if(!r.ok){setError(r.status===401?'Inicia sessão para consultar notificações.':'Não foi possível carregar as notificações.');return}const data=await r.json();setItems(data.notifications)}catch{setError('Erro de ligação. Tenta novamente.')}finally{setLoading(false)}}
 useEffect(()=>{void refresh()},[]);
 async function read(id:string){setBusy(id);try{const r=await fetch('/api/notifications',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({id})});if(!r.ok)throw new Error();setItems(old=>old.map(x=>x.id===id?{...x,readAt:new Date().toISOString()}:x))}catch{setError('Não foi possível marcar como lida.')}finally{setBusy('')}}
 return <div className="page-container"><h1>Notificações</h1><p className="muted">Avisos da escola de futebol e das tuas equipas.</p>{loading?<p role="status">A carregar notificações…</p>:error?<p role="alert">{error}</p>:items.length===0?<p>Ainda não tens notificações.</p>:<div className="cards">{items.map(item=><article key={item.id} className="card"><h2>{item.announcement.title}</h2><p className="muted">{item.announcement.team?.name||'Aviso geral'} · {new Date(item.announcement.createdAt).toLocaleDateString('pt-PT')}</p><p style={{whiteSpace:'pre-wrap'}}>{item.announcement.body}</p><p>{item.readAt?'Lida':'Por ler'}</p>{!item.readAt&&<button type="button" disabled={busy===item.id} onClick={()=>void read(item.id)}>Marcar como lida</button>}</article>)}</div>}</div>;
}
