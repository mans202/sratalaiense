'use client';
import { useEffect, useState, type FormEvent } from 'react';
import SafeDeleteButton from '../../../../components/admin/SafeDeleteButton';
type Season = { id: string; clubId: string; label: string; isActive: boolean; startsAt: string; endsAt: string };
export default function SeasonsPage() {
  const [seasons, setSeasons] = useState<Season[]>([]);
  const [label, setLabel] = useState('2026/2027');
  const [clubId, setClubId] = useState('');
  const [canWrite, setCanWrite] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  async function load() {
    try {
      const response = await fetch('/api/admin/seasons', { cache: 'no-store' });
      if (!response.ok) { setError('Não foi possível consultar as épocas.'); return; }
      const result = await response.json();
      setSeasons(result.seasons || []);
      setCanWrite(result.canWrite === true);
    } catch { setError('Falha de ligação ao carregar as épocas.'); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);
  async function request(method: 'POST' | 'PATCH', data: object) {
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/admin/seasons', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
      const result = await response.json();
      if (!response.ok) { setError(result.error || 'Operação não concluída.'); return; }
      await load();
    } catch { setError('Serviço indisponível.'); } finally { setBusy(false); }
  }
  async function create(event: FormEvent) { event.preventDefault(); await request('POST', { label, ...(clubId ? { clubId } : {}) }); }
  return <main style={{ maxWidth: 960, margin: 'auto', padding: '2rem 1rem' }}>
    <h1>Épocas desportivas</h1>
    <p>Consulta e gere as épocas do clube. Os plantéis históricos são preservados.</p>
    {error && <p role="alert">{error}</p>}
    {loading && <p role="status" aria-live="polite">A carregar épocas…</p>}
    {canWrite && <form onSubmit={create} style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 24 }}>
      <label>Época <input required value={label} onChange={e => setLabel(e.target.value)} pattern="20[0-9]{2}/20[0-9]{2}" placeholder="2026/2027" /></label>
      <label>Clube (apenas Super Admin) <input value={clubId} onChange={e => setClubId(e.target.value)} placeholder="ID do clube, se aplicável" /></label>
      <button type="submit" disabled={busy}>Criar época</button>
    </form>}
    <div style={{ overflowX: 'auto' }}><table style={{ width: '100%', minWidth: 580, textAlign: 'left' }}><thead><tr><th>Época</th><th>Clube</th><th>Início</th><th>Fim</th><th>Estado</th><th>Ação</th></tr></thead>
      <tbody>{seasons.map(season => <tr key={season.id}><td>{season.label}</td><td>{season.clubId}</td><td>{season.startsAt.slice(0,10)}</td><td>{season.endsAt.slice(0,10)}</td><td>{season.isActive ? 'Ativa' : 'Inativa'}</td><td>{canWrite && <><button type="button" disabled={busy} onClick={() => void request('PATCH', { id: season.id, isActive: !season.isActive })}>{season.isActive ? 'Desativar' : 'Ativar'}</button>{' '}<SafeDeleteButton kind="sports-season" id={season.id} onDeleted={() => void load()} /></>}</td></tr>)}</tbody>
    </table></div>
    {!loading && seasons.length === 0 && <p>Não existem épocas estruturadas para apresentar.</p>}
  </main>;
}
