'use client';
import { useEffect, useState } from 'react';
type Member = { userId: string; role: string; isActive: boolean; user: { name: string | null; email: string } };
type Club = { id: string; name: string; slug: string; isActive: boolean; memberships: Member[] };
export default function ClubManagement() {
  const [clubs, setClubs] = useState<Club[]>([]);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  async function refresh() {
    const res = await fetch('/api/clubs', { cache: 'no-store' });
    if (!res.ok) throw new Error(res.status === 403 ? 'Acesso reservado ao administrador global.' : 'Erro ao consultar clubes.');
    setClubs((await res.json()).clubs);
  }
  useEffect(() => { refresh().catch(e => setError(e.message)).finally(() => setLoading(false)); }, []);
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
  return <section style={{ maxWidth: 900, margin: '0 auto', padding: 24 }}>
    <h1>Administração · Clubes</h1>
    <p>Gere os clubes da plataforma. A desativação preserva o histórico.</p>
    {error && <p role="alert" style={{ color: '#b42318' }}>{error}</p>}
    <form onSubmit={submit} style={{ display: 'grid', gap: 12, maxWidth: 460, marginBottom: 32 }}>
      <h2>Criar clube</h2>
      <label>Nome do clube<input required minLength={2} maxLength={160} value={name} onChange={e => setName(e.target.value)} /></label>
      <label>Identificador (slug)<input required maxLength={80} pattern="[a-z0-9]+(-[a-z0-9]+)*" value={slug} onChange={e => setSlug(e.target.value.toLowerCase())} /></label>
      <button type="submit" disabled={busy}>Criar clube</button>
    </form>
    <h2>Clubes registados</h2>
    {loading ? <p>A carregar clubes…</p> : clubs.length === 0 ? <p>Não existem clubes registados.</p> :
      <ul style={{ listStyle: 'none', padding: 0, display: 'grid', gap: 12 }}>
        {clubs.map(club => <li key={club.id} style={{ padding: 16, border: '1px solid #aaa', borderRadius: 10 }}>
          <h3>{club.name}</h3><p>{club.slug} · {club.isActive ? 'Ativo' : 'Inativo'} · {club.memberships.length} membros</p>
          <button type="button" disabled={busy} onClick={() => toggle(club)}>{club.isActive ? 'Desativar' : 'Ativar'}</button>
          <details><summary>Utilizadores associados</summary>
            {club.memberships.length ? <ul>{club.memberships.map(m => <li key={m.userId}>{m.user.name || m.user.email} — {m.role} {m.isActive ? '' : '(inativo)'}</li>)}</ul> : <p>Sem utilizadores associados.</p>}
          </details>
        </li>)}
      </ul>}
  </section>;
}
