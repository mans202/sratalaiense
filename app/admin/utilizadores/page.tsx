'use client';
import { useEffect, useState, type FormEvent } from 'react';
type User = { id:string; email:string; name:string|null; role:string };
export default function UsersPage() {
  const [users,setUsers] = useState<User[]>([]);
  const [email,setEmail] = useState('');
  const [name,setName] = useState('');
  const [role,setRole] = useState('COACH');
  const [message,setMessage] = useState('');
  const [allowed,setAllowed] = useState(false);
  async function load() {
    const res = await fetch('/api/admin/users', {cache:'no-store'});
    if (res.ok) { setAllowed(true); setUsers((await res.json()).users); }
    else setMessage('Acesso reservado ao administrador.');
  }
  useEffect(()=>{void load()},[]);
  async function submit(e:FormEvent) {
    e.preventDefault(); setMessage('');
    const res = await fetch('/api/admin/users',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,name,role})});
    if (res.ok) { setEmail('');setName('');setMessage('Convite enviado por email.');await load(); }
    else setMessage((await res.json()).error || 'Erro ao criar conta');
  }
  return <section className="hero"><h1>Gestão de utilizadores</h1>{allowed && <><form onSubmit={submit} style={{display:'grid',gap:12,maxWidth:460}}>
    <label>Nome<input required value={name} onChange={e=>setName(e.target.value)} /></label>
    <label>Email<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} /></label>
    <label>Perfil<select value={role} onChange={e=>setRole(e.target.value)}><option value="COACH">Treinador</option><option value="COORDINATOR">Coordenador</option><option value="GUARDIAN">Encarregado de educação</option><option value="ADMIN">Administrador</option></select></label>
    <button type="submit">Criar utilizador e enviar convite</button>
  </form><h2>Utilizadores</h2><ul>{users.map(u=><li key={u.id}>{u.name || u.email} — {u.email} ({u.role})</li>)}</ul></>}<p role="status">{message}</p></section>;
}
