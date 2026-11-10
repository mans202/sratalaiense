'use client';
import { useEffect, useState } from 'react';

type Kind = 'exercise' | 'technical-calendar-event' | 'opponent-club' | 'sports-season' | 'planning-cycle';
type Snapshot = { kind: Kind; id: string; label: string; clubId: string | null; dependencies: { label: string; count: number; action: 'preserve' | 'block' }[]; blocked: string[] };
export default function SafeDeleteButton({ kind, id, onDeleted }: { kind: Kind; id: string; onDeleted?: () => void }) {
  const [allowed, setAllowed] = useState(false);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [confirmationToken, setConfirmationToken] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { let active = true; fetch('/api/auth/me', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(d => { if (active) setAllowed(d?.user?.role === 'SUPER_ADMIN'); }).catch(() => {}); return () => { active = false; }; }, []);
  async function preview() {
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/admin/deletions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'preview', kind, id }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Não foi possível analisar o registo.');
      setSnapshot(data.snapshot); setConfirmationToken(data.confirmationToken); setConfirmation('');
    } catch (e) { setError(e instanceof Error ? e.message : 'Erro inesperado'); }
    finally { setBusy(false); }
  }
  async function confirmDelete() {
    if (confirmation !== 'ELIMINAR' || !snapshot) return;
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/admin/deletions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'confirm', kind, id, confirmationToken, confirmation }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'A eliminação não foi concluída.');
      setSnapshot(null); setConfirmation(''); onDeleted?.();
    } catch (e) { setError(e instanceof Error ? e.message : 'Erro inesperado'); }
    finally { setBusy(false); }
  }
  if (!allowed) return null;
  return <>
    <button type="button" disabled={busy} onClick={() => void preview()} aria-label="Analisar eliminação">Analisar eliminação</button>
    {snapshot && <div role="dialog" aria-modal="true" aria-labelledby={'safe-delete-title-'+id} style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,.58)', display: 'grid', placeItems: 'center', padding: 16 }}>
      <section style={{ background: 'var(--card, #fff)', color: 'var(--foreground, #171717)', borderRadius: 12, padding: 24, width: 'min(560px, 100%)', maxHeight: '85vh', overflowY: 'auto', boxShadow: '0 16px 48px rgba(0,0,0,.25)' }}>
        <h2 id={'safe-delete-title-'+id}>Confirmar eliminação</h2>
        <p>Registo: <strong>{snapshot.label}</strong></p>
        <p>Clube: {snapshot.clubId || 'Sem clube associado'}</p>
        <h3>Dependências identificadas</h3>
        {snapshot.dependencies.length ? <ul>{snapshot.dependencies.map((d,i) => <li key={i}>{d.label}: <strong>{d.count}</strong>{d.action === 'block' ? ' — bloqueia a eliminação' : ' — serão preservados'}</li>)}</ul> : <p>Não foram identificadas dependências diretas.</p>}
        {snapshot.blocked.length > 0 && <div role="alert" style={{ color: '#b42318' }}><strong>Não é possível eliminar:</strong><ul>{snapshot.blocked.map((x,i)=><li key={i}>{x}</li>)}</ul></div>}
        {snapshot.blocked.length === 0 && <><p style={{ color: '#b42318' }}>Esta ação é irreversível. Para confirmar, escreve <strong>ELIMINAR</strong>.</p><label>Confirmação <input value={confirmation} onChange={e=>setConfirmation(e.target.value)} autoComplete="off" /></label></>}
        {error && <p role="alert" style={{ color: '#b42318' }}>{error}</p>}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 20 }}>
          <button type="button" disabled={busy} onClick={()=>{setSnapshot(null);setError('');}}>Cancelar</button>
          {snapshot.blocked.length === 0 && <button type="button" disabled={busy || confirmation !== 'ELIMINAR'} onClick={()=>void confirmDelete()} style={{ background: '#b42318', color: '#fff' }}>{busy ? 'A processar…' : 'Eliminar registo'}</button>}
        </div>
      </section>
    </div>}
    {error && !snapshot && <span role="alert" style={{ color: '#b42318' }}>{error}</span>}
  </>;
}
