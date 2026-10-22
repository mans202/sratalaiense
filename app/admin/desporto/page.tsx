'use client';
import {useEffect,useState,type FormEvent} from 'react';
type Team={id:string;name:string;season:string;_count:{members:number;coaches:number}};
type Athlete={id:string;name:string;memberships:{teamId:string;team:{name:string;season:string}}[]};
type Coach={id:string;name:string|null;email:string};
type Link={teamId:string;athleteId?:string;userId?:string};
export default function SportsAdmin(){
 const [teams,setTeams]=useState<Team[]>([]),[athletes,setAthletes]=useState<Athlete[]>([]),[coaches,setCoaches]=useState<Coach[]>([]);
 const [memberships,setMemberships]=useState<Link[]>([]),[assignments,setAssignments]=useState<Link[]>([]);
 const [name,setName]=useState(''),[season,setSeason]=useState('2026/2027'),[athleteName,setAthleteName]=useState('');
 const [teamId,setTeamId]=useState(''),[athleteId,setAthleteId]=useState(''),[coachId,setCoachId]=useState('');
 const [message,setMessage]=useState(''),[allowed,setAllowed]=useState(false);
 const [filterSeason,setFilterSeason]=useState(''),[filterTeam,setFilterTeam]=useState(''),[search,setSearch]=useState(''),[busy,setBusy]=useState(false);
 const visibleTeams=teams.filter(t=>!filterSeason||t.season===filterSeason);
 const visibleAthletes=athletes.filter(a=>(!filterTeam||a.memberships.some(m=>m.teamId===filterTeam))&&a.name.toLocaleLowerCase('pt-PT').includes(search.toLocaleLowerCase('pt-PT')));
 const seasons=[...new Set(teams.map(t=>t.season))].sort().reverse();
 async function load(){
  try{
   const res=await Promise.all(['/api/admin/teams','/api/admin/athletes','/api/admin/assignments'].map(x=>fetch(x,{cache:'no-store'})));
   if(res.some(x=>!x.ok)){setMessage('Acesso não autorizado ou base de dados por configurar.');return;}
   const [t,a,l]=await Promise.all(res.map(x=>x.json()));
   setTeams(t.teams);setAthletes(a.athletes);setCoaches(l.users);setMemberships(l.memberships);setAssignments(l.coaches);setAllowed(true);
  }catch{setMessage('Não foi possível carregar os dados.');}
 }
 useEffect(()=>{void load()},[]);
 async function send(path:string,method:string,data:unknown){
  if(busy)return false;
  setBusy(true);setMessage('');
  try{
   const res=await fetch(path,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
   const body=await res.json();
   if(!res.ok){setMessage(body.error||'Operação falhou');return false;}
   setMessage('Operação concluída.');await load();return true;
  }catch{setMessage('Serviço indisponível.');return false;}
  finally{setBusy(false);}
 }
 async function addTeam(e:FormEvent){e.preventDefault();if(await send('/api/admin/teams','POST',{name,season}))setName('');}
 async function addAthlete(e:FormEvent){e.preventDefault();if(await send('/api/admin/athletes','POST',{name:athleteName}))setAthleteName('');}
 async function rename(kind:'team'|'athlete',id:string,current:string,oldSeason?:string){
  const next=window.prompt('Novo nome',current);if(!next||next===current)return;
  await send(kind==='team'?'/api/admin/teams':'/api/admin/athletes','PATCH',kind==='team'?{id,name:next,season:oldSeason}:{id,name:next});
 }
 return <section className="hero"><div className="eyebrow">ADMINISTRAÇÃO</div><h1>Gestão desportiva</h1><p>Equipas, épocas, atletas e treinadores.</p>
 {allowed&&<><h2 id="equipas">Equipas e escalões</h2><form onSubmit={addTeam} style={{display:'grid',gap:12,maxWidth:460}}>
 <label>Nome / escalão<input required maxLength={100} value={name} onChange={e=>setName(e.target.value)}/></label>
 <label>Época<input required placeholder="2026/2027" pattern="20[0-9]{2}/20[0-9]{2}" value={season} onChange={e=>setSeason(e.target.value)}/></label>
 <button type="submit">Criar equipa</button></form>
 <label>Filtrar por época <select value={filterSeason} onChange={e=>setFilterSeason(e.target.value)}><option value="">Todas as épocas</option>{seasons.map(s=><option key={s} value={s}>{s}</option>)}</select></label>
 <ul>{visibleTeams.map(t=><li key={t.id}>{t.name} — {t.season} · {t._count.members} atletas · {t._count.coaches} treinadores <button type="button" onClick={()=>void rename('team',t.id,t.name,t.season)}>Editar</button></li>)}</ul>
 <h2 id="atletas">Atletas</h2><form onSubmit={addAthlete} style={{display:'grid',gap:12,maxWidth:460}}>
 <label>Nome do atleta<input required minLength={2} maxLength={120} value={athleteName} onChange={e=>setAthleteName(e.target.value)}/></label><button type="submit">Registar atleta</button></form>
 <div style={{display:'flex',gap:12,flexWrap:'wrap'}}><label>Pesquisar atleta <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Pesquisar por nome"/></label><label>Filtrar por equipa <select value={filterTeam} onChange={e=>setFilterTeam(e.target.value)}><option value="">Todas as equipas</option>{teams.map(t=><option key={t.id} value={t.id}>{t.name} ({t.season})</option>)}</select></label></div>
 <ul>{visibleAthletes.map(a=><li key={a.id}>{a.name} {a.memberships.length>0?'— '+a.memberships.map(m=>m.team.name).join(', '):'— Sem equipa'} <button type="button" onClick={()=>void rename('athlete',a.id,a.name)}>Editar</button></li>)}</ul>
 <h2 id="associacoes">Associações</h2><div style={{display:'grid',gap:12,maxWidth:460}}>
 <label>Equipa<select value={teamId} onChange={e=>setTeamId(e.target.value)}><option value="">Selecionar equipa</option>{teams.map(t=><option key={t.id} value={t.id}>{t.name} ({t.season})</option>)}</select></label>
 <label>Atleta<select value={athleteId} onChange={e=>setAthleteId(e.target.value)}><option value="">Selecionar atleta</option>{athletes.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
 <button type="button" disabled={!teamId||!athleteId} onClick={()=>void send('/api/admin/assignments','POST',{kind:'athlete',teamId,targetId:athleteId})}>Associar atleta</button>
 <label>Treinador<select value={coachId} onChange={e=>setCoachId(e.target.value)}><option value="">Selecionar treinador</option>{coaches.map(c=><option key={c.id} value={c.id}>{c.name||c.email}</option>)}</select></label>
 <button type="button" disabled={!teamId||!coachId} onClick={()=>void send('/api/admin/assignments','POST',{kind:'coach',teamId,targetId:coachId})}>Associar treinador</button></div>
 <h2>Associações atuais</h2><ul>{memberships.map(m=><li key={'a'+m.teamId+m.athleteId}>{athletes.find(a=>a.id===m.athleteId)?.name} — {teams.find(t=>t.id===m.teamId)?.name} <button type="button" disabled={busy} onClick={()=>{if(window.confirm('Remover esta associação de atleta?'))void send('/api/admin/assignments','DELETE',{kind:'athlete',teamId:m.teamId,targetId:m.athleteId})}}>Remover</button></li>)}
 {assignments.map(m=><li key={'c'+m.teamId+m.userId}>{coaches.find(c=>c.id===m.userId)?.name||coaches.find(c=>c.id===m.userId)?.email} — {teams.find(t=>t.id===m.teamId)?.name} <button type="button" disabled={busy} onClick={()=>{if(window.confirm('Remover esta associação de treinador?'))void send('/api/admin/assignments','DELETE',{kind:'coach',teamId:m.teamId,targetId:m.userId})}}>Remover</button></li>)}</ul></>}
 <p role="status" aria-live="polite">{busy?'A guardar...':message}</p></section>;
}