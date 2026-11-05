'use client';
import { useEffect, useState } from 'react';
type Member = { userId: string; role: string; isActive: boolean; user: { name: string | null; email: string } };
type Club = { id: string; name: string; slug: string; isActive: boolean; address?: string | null; email?: string | null; phone?: string | null; website?: string | null; logoUrl?: string | null; primaryColor?: string; secondaryColor?: string; memberships: Member[] };
export default function ClubManagement() {
  const [clubs, setClubs] = useState<Club[]>([]);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<string | null>(null);
  const [profile, setProfile] = useState({ name: '', slug: '', address: '', email: '', phone: '', website: '' });
  const [memberClub, setMemberClub] = useState<string | null>(null);
  const [memberUser, setMemberUser] = useState('');
  const [memberRole, setMemberRole] = useState('COACH');
  const [users, setUsers] = useState<{id:string;email:string;name:string|null}[]>([]);
  const [search, setSearch] = useState('');
  const [brandClub, setBrandClub] = useState<string | null>(null);
  const [brand, setBrand] = useState({ primaryColor: '#165DAD', secondaryColor: '#F5B301' });
  async function saveBrand(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    try { const res = await fetch('/api/clubs/branding', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ clubId: brandClub, ...brand }) });
      if (!res.ok) throw new Error((await res.json()).error || 'Falha ao guardar identidade visual.');
      setBrandClub(null); await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : 'Erro inesperado'); } finally { setBusy(false); }
  }
  async function refresh() {
    setLoading(true);
    const res = await fetch('/api/clubs', { cache: 'no-store' });
    if (!res.ok) throw new Error(res.status === 403 ? 'Acesso reservado ao administrador global.' : 'Erro ao consultar clubes.');
    setClubs((await res.json()).clubs); setLoading(false);
  }
  useEffect(() => { refresh().catch(e => setError(e.message)).finally(() => setLoading(false)); fetch('/api/admin/users').then(r => r.ok ? r.json() : null).then(data => setUsers(data?.users || [])).catch(() => {}); }, []);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      const res = await fetch('/api/clubs', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, slug }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Não foi possível criar o clube.');
      setName(''); setSlug(''); await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : 'Erro inesperado'); }
    finally { setBusy(false); }
  }
  async function saveProfile(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      const res = await fetch('/api/clubs', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: editing, ...profile }) });
      if (!res.ok) throw new Error((await res.json()).error || 'Não foi possível editar o clube.');
      setEditing(null); await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : 'Erro inesperado'); } finally { setBusy(false); }
  }
  async function assignMember(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      const res = await fetch('/api/clubs', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ clubId: memberClub, userId: memberUser.trim(), role: memberRole }) });
      if (!res.ok) throw new Error((await res.json()).error || 'Não foi possível associar utilizador.');
      setMemberClub(null); setMemberUser(''); await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : 'Erro inesperado'); } finally { setBusy(false); }
  }
  async function uploadLogo(clubId: string, file: File) {
    setBusy(true); setError('');
    try { const form = new FormData(); form.set('clubId', clubId); form.set('file', file);
      const res = await fetch('/api/clubs/logo', { method: 'POST', body: form });
      if (!res.ok) throw new Error((await res.json()).error || 'Falha no upload.');
      await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : 'Erro no upload'); } finally { setBusy(false); }
  }
  async function changeMember(clubId: string, userId: string, role: string, isActive: boolean) {
    setBusy(true); setError('');
    try { const res = await fetch('/api/clubs', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ clubId, userId, role, isActive }) });
      if (!res.ok) throw new Error((await res.json()).error || 'Falha na atualização.'); await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : 'Erro inesperado'); } finally { setBusy(false); }
  }
  async function toggle(club: Club) {
    if (club.isActive && !window.confirm('Desativar este clube? Os dados serão preservados.')) return;
    setBusy(true); setError('');
    try {
      const res = await fetch('/api/clubs', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: club.id, isActive: !club.isActive }) });
      if (!res.ok) throw new Error((await res.json()).error || 'Não foi possível atualizar.');
      await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : 'Erro inesperado'); }
    finally { setBusy(false); }
  }
  return <section className="club-management" aria-labelledby="club-management-title">
    <h1 id="club-management-title">Administração · Clubes</h1>
    <p>Gere os clubes da plataforma. A desativação preserva o histórico.</p>
    {error && <p role="alert" style={{ color: '#b42318' }}>{error}</p>}
    <form onSubmit={submit} className="club-management-form">
      <h2>Criar clube</h2>
      <label>Nome do clube<input required minLength={2} maxLength={160} value={name} onChange={e => setName(e.target.value)} /></label>
      <label>Identificador (slug)<input required maxLength={80} pattern="[a-z0-9]+(-[a-z0-9]+)*" value={slug} onChange={e => setSlug(e.target.value.toLowerCase())} /></label>
      <button type="submit" disabled={busy}>Criar clube</button>
    </form>
    <h2>Clubes registados</h2>
    {loading ? <p>A carregar clubes…</p> : clubs.length === 0 ? <p>Não existem clubes registados.</p> :
      <><label>Pesquisar clubes<input value={search} onChange={e => setSearch(e.target.value)} placeholder="Nome ou identificador" /></label><ul className="club-management-list">
        {clubs.filter(club => (club.name + ' ' + club.slug).toLocaleLowerCase('pt-PT').includes(search.toLocaleLowerCase('pt-PT'))).map(club => <li key={club.id} className="card club-management-item">
          <h3>{club.name}</h3>{club.logoUrl && <img src={club.logoUrl} alt={'Logótipo de ' + club.name} width={72} height={72} style={{ objectFit: 'contain' }} />}
          <label>Carregar logótipo (PNG, JPG ou WebP, máximo 512 KB)<input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={e => { const f = e.target.files?.[0]; if (f) void uploadLogo(club.id, f); }} /></label><p>{club.slug} · {club.isActive ? 'Ativo' : 'Inativo'} · {club.memberships.length} membros</p>
          <button type="button" disabled={busy} onClick={() => { setBrandClub(club.id); setBrand({ primaryColor: club.primaryColor || '#165DAD', secondaryColor: club.secondaryColor || '#F5B301' }); }}>Cores do clube</button>{' '}
          {brandClub === club.id && <form onSubmit={saveBrand} className="club-management-form"><h4>Identidade visual</h4><label>Cor principal<input type="color" value={brand.primaryColor} onChange={e => setBrand(v => ({ ...v, primaryColor: e.target.value }))} /></label><label>Cor secundária<input type="color" value={brand.secondaryColor} onChange={e => setBrand(v => ({ ...v, secondaryColor: e.target.value }))} /></label><button disabled={busy}>Guardar cores</button><button type="button" onClick={() => setBrandClub(null)}>Cancelar</button></form>}
          <button type="button" disabled={busy} onClick={() => { setEditing(club.id); setProfile({ name: club.name, slug: club.slug, address: club.address || '', email: club.email || '', phone: club.phone || '', website: club.website || '' }); }}>Editar</button>{' '}
          <button type="button" disabled={busy} onClick={() => { setMemberClub(club.id); setMemberUser(''); }}>Associar utilizador</button>{' '}
          <button type="button" className={club.isActive ? 'club-management-danger' : 'club-management-activate'} disabled={busy} onClick={() => toggle(club)}>{club.isActive ? 'Desativar' : 'Ativar'}</button>
          {editing === club.id && <form onSubmit={saveProfile} className="club-management-form"><h4>Editar dados do clube</h4>{(['name', 'slug', 'address', 'email', 'phone', 'website'] as const).map(key => <label key={key}>{({ name: 'Nome', slug: 'Identificador', address: 'Morada', email: 'Email', phone: 'Telefone', website: 'Website HTTPS' })[key]}<input value={profile[key]} onChange={e => setProfile(old => ({ ...old, [key]: e.target.value }))} required={key === 'name' || key === 'slug'} /></label>)}<button disabled={busy}>Guardar alterações</button><button type="button" onClick={() => setEditing(null)}>Cancelar</button></form>}
          {memberClub === club.id && <form onSubmit={assignMember} style={{ display: 'grid', gap: 8, marginTop: 12 }}><h4>Associar utilizador existente</h4><label>Utilizador<select required value={memberUser} onChange={e => setMemberUser(e.target.value)}><option value="">Selecionar utilizador</option>{users.map(u => <option key={u.id} value={u.id}>{u.name || u.email} ({u.email})</option>)}</select></label><label>Perfil<select value={memberRole} onChange={e => setMemberRole(e.target.value)}>{['CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE','COACH','GUARDIAN'].map(role => <option key={role}>{role}</option>)}</select></label><button disabled={busy}>Guardar associação</button><button type="button" onClick={() => setMemberClub(null)}>Cancelar</button></form>}
          <details><summary>Utilizadores associados</summary>
            {club.memberships.length ? <ul>{club.memberships.map(m => <li key={m.userId}>{m.user.name || m.user.email} — <select aria-label={'Perfil de ' + m.user.email} value={m.role} disabled={busy} onChange={e => void changeMember(club.id, m.userId, e.target.value, m.isActive)}>{['CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE','COACH','GUARDIAN'].map(role => <option key={role}>{role}</option>)}</select>{' '}<button type="button" disabled={busy} onClick={() => void changeMember(club.id, m.userId, m.role, !m.isActive)}>{m.isActive ? 'Desativar acesso' : 'Ativar acesso'}</button></li>)}</ul> : <p>Sem utilizadores associados.</p>}
          </details>
        </li>)}
      </ul></>}
  </section>;
}
