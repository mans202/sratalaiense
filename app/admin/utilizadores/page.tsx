'use client';
import {useCallback,useEffect,useRef,useState,type FormEvent} from 'react';
import './users-admin.css';
type Role='SUPER_ADMIN'|'CLUB_MANAGER'|'ADMIN'|'COORDINATOR' | 'ADMINISTRATIVE'|'COACH'|'GUARDIAN';
type User={id:string;email:string;name:string|null;role:Role;isActive:boolean;clubMemberships?:{clubId:string;club:{id:string;name:string}}[]};
const labels:Record<Role,string>={SUPER_ADMIN:'Administrador global',CLUB_MANAGER:'Gestor de clube',ADMIN:'Administrador',COORDINATOR:'Coordenador',ADMINISTRATIVE:'Administrativo',COACH:'Treinador',GUARDIAN:'Encarregado de educação'};
function creationRoleOptions(actor:Role){return Object.entries(labels).filter(([value])=>actor==='SUPER_ADMIN'?true:actor==='ADMIN'||actor==='CLUB_MANAGER'?!['SUPER_ADMIN','CLUB_MANAGER'].includes(value):!['SUPER_ADMIN','CLUB_MANAGER','ADMIN'].includes(value));}
function editingRoleOptions(actor:Role){return Object.entries(labels).filter(([value])=>actor==='SUPER_ADMIN'?true:!['SUPER_ADMIN','CLUB_MANAGER'].includes(value)&&(actor==='ADMIN'||actor==='CLUB_MANAGER'||value!=='ADMIN'));}

export default function UsersPage(){
 const [clubs,setClubs]=useState<{id:string;name:string}[]>([]),[clubId,setClubId]=useState('');
 const [users,setUsers]=useState<User[]>([]);
 const [viewerRole,setViewerRole]=useState<Role>('GUARDIAN'),[viewerId,setViewerId]=useState('');
 const [editing,setEditing]=useState<User|null>(null),[editName,setEditName]=useState(''),[editEmail,setEditEmail]=useState(''),[editRole,setEditRole]=useState<Role>('GUARDIAN'),[editClubId,setEditClubId]=useState('');
 const [email,setEmail]=useState(''),[name,setName]=useState(''),[role,setRole]=useState<Role>('COACH');
 const [message,setMessage]=useState(''),[error,setError]=useState(false),[allowed,setAllowed]=useState(false),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false);
 const [query,setQuery]=useState(''),[filter,setFilter]=useState('ALL'),[statusFilter,setStatusFilter]=useState('ALL');
 const [page,setPage]=useState(1),[pageSize,setPageSize]=useState(25);
 const [pagination,setPagination]=useState({page:1,pageSize:25,total:0,totalPages:1,hasPrevious:false,hasNext:false});
 const [stats,setStats]=useState({total:0,coaches:0,coordinators:0,guardians:0});
 const requestId=useRef(0);
 const load=useCallback(async()=>{
  const request=++requestId.current;
  try{
   const params=new URLSearchParams({page:String(page),pageSize:String(pageSize)});
   if(query.trim())params.set('q',query.trim());
   if(filter!=='ALL')params.set('role',filter);
   if(statusFilter!=='ALL')params.set('status',statusFilter.toLowerCase());
   const res=await fetch('/api/admin/users?'+params.toString(),{cache:'no-store'});
   if(request!==requestId.current)return;
   if(!res.ok){setAllowed(false);setError(true);setMessage('Acesso reservado à gestão do clube e administração.');return;}
   const data=await res.json();
   if(request!==requestId.current)return;
   setUsers(data.users||[]);
   if(data.pagination){setPagination(data.pagination);if(data.pagination.page!==page)setPage(data.pagination.page);}
   setStats(data.stats||{total:0,coaches:0,coordinators:0,guardians:0});
   setClubs(data.clubs||[]);
   setClubId(old=>old||(data.clubs?.length===1?data.clubs[0].id:''));
   setViewerRole(data.viewerRole);setViewerId(data.viewerId);setAllowed(true);setError(false);
  }catch{if(request===requestId.current){setError(true);setMessage('Não foi possível carregar os utilizadores.')}}
  finally{if(request===requestId.current)setLoading(false)}
 },[page,pageSize,query,filter,statusFilter]);
 useEffect(()=>{const timer=setTimeout(()=>void load(),200);return ()=>clearTimeout(timer)},[load]);
 async function toggle(u:User){if(!window.confirm((u.isActive?'Desativar':'Reativar')+' o acesso de '+(u.name||u.email)+'?'))return;setBusy(true);setMessage('');try{const res=await fetch('/api/admin/users/'+encodeURIComponent(u.id),{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({isActive:!u.isActive})});const data=await res.json();if(!res.ok)throw Error(data.error||'Erro ao alterar acesso');setMessage('Acesso atualizado.');setError(false);await load();}catch(e){setError(true);setMessage(e instanceof Error?e.message:'Erro');}finally{setBusy(false)}}
 function beginEdit(u:User){setEditing(u);setEditName(u.name||'');setEditEmail(u.email);setEditRole(u.role);setEditClubId(u.clubMemberships?.[0]?.clubId||'');setMessage('');}
 const protectedAccount=(u:User)=>u.email.trim().toLowerCase()==='mans202+sra@gmail.com';
 const mayEdit=(u:User)=>!protectedAccount(u)||u.id===viewerId||viewerRole==='SUPER_ADMIN';
 async function saveEdit(e:FormEvent){e.preventDefault();if(!editing||busy)return;setBusy(true);setMessage('');try{const res=await fetch('/api/admin/users/'+encodeURIComponent(editing.id),{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:editName,email:editEmail,...(editRole!==editing.role?{role:editRole}:{}),...(viewerRole==='SUPER_ADMIN'&&editClubId?{clubId:editClubId}:{})})});const data=await res.json();if(!res.ok)throw Error(data.error||'Erro ao atualizar utilizador');setEditing(null);setError(false);setMessage('Utilizador atualizado.');await load();}catch(e){setError(true);setMessage(e instanceof Error?e.message:'Erro ao atualizar');}finally{setBusy(false)}}

 async function submit(e:FormEvent){e.preventDefault();if(busy)return;setBusy(true);setMessage('');setError(false);try{const res=await fetch('/api/admin/users',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,name,role,clubId})});const data=await res.json();if(!res.ok)throw Error(data.error||'Erro ao criar conta.');setEmail('');setName('');setMessage('Utilizador criado. Convite enviado por email.');if(page===1)await load();else setPage(1);}catch(e){setError(true);setMessage(e instanceof Error?e.message:'Erro ao criar utilizador.')}finally{setBusy(false)}}
 return <main className="users-admin"><header className="users-header"><div><p className="users-eyebrow">ADMINISTRAÇÃO</p><h1>Gestão de utilizadores</h1><p className="users-subtitle">Gere os acessos à plataforma e convida novos membros para o clube.</p></div></header>
 {message&&<p className={'users-alert '+(error?'users-alert-error':'users-alert-success')} role="status">{message}</p>}
 {loading?<div className="users-panel">A carregar utilizadores…</div>:allowed&&<>
 <div className="users-stats"><article><span>Total de utilizadores</span><strong>{stats.total}</strong></article><article><span>Treinadores</span><strong>{stats.coaches}</strong></article><article><span>Coordenadores</span><strong>{stats.coordinators}</strong></article><article><span>Encarregados de educação</span><strong>{stats.guardians}</strong></article></div>
 <div className="users-grid"><section className="users-panel users-list"><div className="users-panel-heading"><div><h2>Utilizadores registados</h2><p>Consulta os membros e respetivos perfis de acesso.</p></div><span className="users-count">{pagination.total} resultados</span></div>
 <div className="users-filters"><label><span>Pesquisar utilizador</span><input type="search" placeholder="Nome ou email…" value={query} onChange={e=>{setQuery(e.target.value);setPage(1)}}/></label><label><span>Perfil</span><select value={filter} onChange={e=>{setFilter(e.target.value);setPage(1)}}><option value="ALL">Todos os perfis</option>{Object.entries(labels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label><label><span>Estado</span><select value={statusFilter} onChange={e=>{setStatusFilter(e.target.value);setPage(1)}}><option value="ALL">Todos os estados</option><option value="ACTIVE">Ativos</option><option value="INACTIVE">Inativos</option></select></label></div>
 <div className="users-table-scroll"><table><thead><tr><th>Utilizador</th><th>Perfil</th><th>Estado</th><th>Ação</th></tr></thead><tbody>{users.map(u=><tr key={u.id}><td><div className="users-person"><span className="users-avatar" aria-hidden="true">{(u.name||u.email).slice(0,1).toUpperCase()}</span><div><strong>{u.name||'Sem nome'}</strong><small>{u.email}</small></div></div></td><td><span className={'users-role users-role-'+u.role.toLowerCase()}>{labels[u.role]||u.role}</span></td><td><span className={'users-role '+(u.isActive?'users-role-coach':'users-role-admin')}>{u.isActive?'Ativo':'Inativo'}</span></td><td><div className="users-actions">{(mayEdit(u)&&(viewerRole==='SUPER_ADMIN'||viewerRole==='CLUB_MANAGER'||u.role!=='ADMIN'))&&<><button type="button" className="users-toggle" disabled={busy} onClick={()=>beginEdit(u)}>Editar</button>{u.id!==viewerId&&<button type="button" className="users-toggle" disabled={busy||protectedAccount(u)} onClick={()=>void toggle(u)}>{u.isActive?'Desativar':'Reativar'}</button>}</>}</div></td></tr>)}</tbody></table>{users.length===0&&<p className="users-empty">Não foram encontrados utilizadores para os filtros selecionados.</p>}</div>
 <div className="users-pagination"><label>Por página<select value={pageSize} onChange={e=>{setPageSize(Number(e.target.value));setPage(1)}}><option value={10}>10</option><option value={25}>25</option><option value={50}>50</option><option value={100}>100</option></select></label><span>{pagination.total===0?0:(pagination.page-1)*pagination.pageSize+1}–{Math.min(pagination.page*pagination.pageSize,pagination.total)} de {pagination.total}</span><button type="button" disabled={!pagination.hasPrevious} onClick={()=>setPage(p=>Math.max(1,p-1))}>Anterior</button><button type="button" disabled={!pagination.hasNext} onClick={()=>setPage(p=>p+1)}>Seguinte</button></div></section>
 <section className="users-panel users-create">{editing&&<div className="users-edit"><h2>Editar utilizador</h2><form onSubmit={saveEdit}><label>Nome completo<input required maxLength={120} value={editName} onChange={e=>setEditName(e.target.value)}/></label><label>Email<input required type="email" value={editEmail} onChange={e=>setEditEmail(e.target.value)}/></label>{viewerRole==='SUPER_ADMIN'&&<><div className="users-associated-clubs"><strong>Clubes associados atualmente</strong>{editing.clubMemberships?.length?<ul>{editing.clubMemberships.map(m=><li key={m.clubId}>{m.club.name}</li>)}</ul>:<p>Sem clube associado</p>}</div><label>Alterar clube principal<select required value={editClubId} onChange={e=>setEditClubId(e.target.value)}><option value="">Selecionar clube</option>{clubs.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label></>}<label>Perfil<select value={editRole} onChange={e=>setEditRole(e.target.value as Role)} disabled={editing.id===viewerId}>{editingRoleOptions(viewerRole).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label><button disabled={busy} type="submit">Guardar alterações</button><button type="button" className="users-toggle" onClick={()=>setEditing(null)}>Cancelar</button></form></div>}<div className="users-panel-heading"><div><h2>Novo utilizador</h2><p>Cria uma conta e envia o convite de acesso.</p></div></div><form onSubmit={submit}><label>Nome completo<input required maxLength={120} autoComplete="name" placeholder="Nome do utilizador" value={name} onChange={e=>setName(e.target.value)}/></label><label>Endereço de email<input required type="email" autoComplete="email" placeholder="exemplo@email.pt" value={email} onChange={e=>setEmail(e.target.value)}/></label><label>Clube associado<select required value={clubId} onChange={e=>setClubId(e.target.value)}><option value="">Selecionar clube</option>{clubs.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Perfil de acesso<select value={role} onChange={e=>setRole(e.target.value as Role)}>{creationRoleOptions(viewerRole).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label><p className="users-hint">O utilizador receberá um convite no endereço indicado.</p><button disabled={busy} type="submit">{busy?'A enviar convite…':'Criar utilizador e enviar convite'}</button></form></section></div></>}
 </main>;
}
