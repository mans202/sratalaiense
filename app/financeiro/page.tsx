'use client';
import {useEffect,useState} from 'react';
type Charge={id:string;description:string;amountCents:number;paidCents:number;dueAt:string;status:string};
const euro=(c:number)=>(c/100).toLocaleString('pt-PT',{style:'currency',currency:'EUR'});
export default function FinancePage(){
 const [athleteId,setAthleteId]=useState('');
 const [charges,setCharges]=useState<Charge[]>([]);
 const [error,setError]=useState('');
 const [loading,setLoading]=useState(false);
 const [description,setDescription]=useState('');
 const [amount,setAmount]=useState('');
 const [dueAt,setDueAt]=useState('');
 const [saving,setSaving]=useState(false);
 const [role,setRole]=useState('');
 useEffect(()=>{fetch('/api/auth/me').then(r=>r.ok?r.json():null).then(d=>setRole(d?.user?.role||'')).catch(()=>setRole(''));},[]);
 async function load(){
  if(!athleteId.trim()){setError('Introduza o identificador do atleta.');return;}
  setLoading(true);setError('');
  try{const response=await fetch('/api/finance?athleteId='+encodeURIComponent(athleteId.trim()));const body=await response.json();if(!response.ok)throw Error(body.error||'Não foi possível consultar as cobranças.');setCharges(body.charges||[]);}
  catch(e){setError(e instanceof Error?e.message:'Erro de comunicação.');setCharges([]);}finally{setLoading(false);}
 }
 async function create(e:React.FormEvent){
  e.preventDefault();setSaving(true);setError('');
  const amountCents=Math.round(Number(amount.replace(',','.'))*100);
  if(!Number.isSafeInteger(amountCents)||amountCents<=0){setError('Introduza um valor válido.');setSaving(false);return;}
  try{const response=await fetch('/api/finance',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({athleteId,description,amountCents,dueAt})});const body=await response.json();if(!response.ok)throw Error(body.error||'Não foi possível criar a cobrança.');setDescription('');setAmount('');setDueAt('');await load();}
  catch(e){setError(e instanceof Error?e.message:'Erro de comunicação.');}finally{setSaving(false);}
 }
 return <main style={{maxWidth:1000,margin:'2rem auto',padding:'1rem'}}>
  <h1>Financeiro</h1><p>Consulte cobranças, pagamentos e saldos por atleta.</p>
  <section aria-label="Pesquisar atleta" style={{display:'flex',gap:12,flexWrap:'wrap',marginBottom:24}}>
   <label htmlFor="finance-athlete">Identificador do atleta</label>
   <input id="finance-athlete" value={athleteId} onChange={e=>setAthleteId(e.target.value)} style={{minHeight:44,flex:'1 1 220px'}}/>
   <button onClick={load} disabled={loading} style={{minHeight:44}}>{loading?'A carregar…':'Consultar'}</button>
  </section>
  {error&&<p role="alert" style={{color:'#b42318'}}>{error}</p>}
  {['ADMIN','COORDINATOR'].includes(role)&&<form onSubmit={create} aria-label="Criar cobrança" style={{display:'grid',gap:12,marginBottom:32}}>
   <h2>Nova cobrança</h2>
   <label>Descrição <input required maxLength={180} value={description} onChange={e=>setDescription(e.target.value)}/></label>
   <label>Valor (€) <input required inputMode="decimal" value={amount} onChange={e=>setAmount(e.target.value)}/></label>
   <label>Data de vencimento <input required type="date" value={dueAt} onChange={e=>setDueAt(e.target.value)}/></label>
   <button type="submit" disabled={saving||!athleteId.trim()} style={{minHeight:44}}>{saving?'A guardar…':'Criar cobrança'}</button>
  </form>}
  <h2>Conta-corrente</h2>
  {charges.length===0&&!loading?<p>Sem cobranças para apresentar.</p>:<div style={{overflowX:'auto'}}><table style={{width:'100%',borderCollapse:'collapse'}}>
   <thead><tr><th scope="col">Descrição</th><th scope="col">Vencimento</th><th scope="col">Total</th><th scope="col">Pago</th><th scope="col">Em dívida</th><th scope="col">Estado</th></tr></thead>
   <tbody>{charges.map(c=><tr key={c.id}><td>{c.description}</td><td>{new Date(c.dueAt).toLocaleDateString('pt-PT')}</td><td>{euro(c.amountCents)}</td><td>{euro(c.paidCents)}</td><td>{euro(c.amountCents-c.paidCents)}</td><td>{c.status}</td></tr>)}</tbody>
  </table></div>}
 </main>;
}
