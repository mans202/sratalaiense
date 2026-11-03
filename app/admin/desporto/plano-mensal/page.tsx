'use client';
import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';

type Team = { id: string; name: string; season: string };
type Plan = { id: string; teamId: string; coachId: string; month: string; objectives: string | null; notes: string | null; coach: { id: string; name: string | null } };
function currentMonth() { return new Date().toISOString().slice(0, 7); }

export default function MonthlyPlanPage() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [teamId, setTeamId] = useState('');
  const [month, setMonth] = useState(currentMonth());
  const [plans, setPlans] = useState<Plan[]>([]);
  const [objectives, setObjectives] = useState('');
  const [notes, setNotes] = useState('');
  const [canEdit, setCanEdit] = useState(false);
  const [coordination, setCoordination] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let alive = true;
    fetch('/api/admin/teams', { cache: 'no-store' }).then(async response => {
      const data = await response.json();
      if (!response.ok) throw Error(data.error || 'Não foi possível carregar as equipas');
      if (alive) { const available = data.teams || []; setTeams(available); setTeamId(available[0]?.id || ''); }
    }).catch(e => { if (alive) setError(e instanceof Error ? e.message : 'Erro de ligação'); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!teamId || !/^\d{4}-\d{2}$/.test(month)) { setPlans([]); return; }
    let alive = true;
    setLoading(true); setError(''); setMessage('');
    fetch('/api/admin/coach-monthly-plans?teamId=' + encodeURIComponent(teamId) + '&month=' + encodeURIComponent(month), { cache: 'no-store' })
      .then(async response => { const data = await response.json(); if (!response.ok) throw Error(data.error || 'Não foi possível carregar os planos'); return data; })
      .then(data => {
        if (!alive) return;
        const loaded: Plan[] = data.plans || [];
        setPlans(loaded); setCanEdit(data.canEdit === true); setCoordination(data.coordination === true);
        const own = loaded.find(plan => plan.coachId);
        setObjectives(own?.objectives || ''); setNotes(own?.notes || '');
      }).catch(e => { if (alive) setError(e instanceof Error ? e.message : 'Erro de ligação'); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [teamId, month]);

  async function save(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setMessage('');
    try {
      const response = await fetch('/api/admin/coach-monthly-plans', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ teamId, month, objectives, notes }),
      });
      const data = await response.json();
      if (!response.ok) throw Error(data.error || 'Não foi possível guardar o plano');
      setMessage('Plano mensal guardado.');
      setPlans(previous => [data.plan, ...previous.filter(plan => plan.coachId !== data.plan.coachId)]);
    } catch (e) { setError(e instanceof Error ? e.message : 'Erro de ligação'); }
    finally { setBusy(false); }
  }

  return <main style={{ maxWidth: 900, margin: 'auto', padding: 'clamp(1rem, 3vw, 2rem)' }}>
    <p><Link href="/admin/desporto/planeamento">← Planeamento desportivo</Link></p>
    <h1>Plano mensal do treinador</h1>
    <p>Os objetivos e notas são privados do treinador e da coordenação técnica com acesso autorizado.</p>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,240px),1fr))', gap: 16, margin: '20px 0' }}>
      <label>Equipa
        <select value={teamId} onChange={e => setTeamId(e.target.value)} style={{ display: 'block', width: '100%', padding: 10, marginTop: 6 }}>
          {teams.map(team => <option key={team.id} value={team.id}>{team.name} · {team.season}</option>)}
        </select>
      </label>
      <label>Mês
        <input type="month" value={month} onChange={e => setMonth(e.target.value)} style={{ display: 'block', width: '100%', padding: 10, marginTop: 6 }} />
      </label>
    </div>
    {loading && <p role="status">A carregar plano mensal…</p>}
    {error && <p role="alert">{error}</p>}
    {message && <p role="status">{message}</p>}
    {!loading && !teams.length && <p>Não existem equipas disponíveis.</p>}
    {canEdit && <form onSubmit={save} style={{ display: 'grid', gap: 14, maxWidth: 700 }}>
      <label>Objetivos do mês
        <textarea maxLength={5000} rows={5} value={objectives} onChange={e => setObjectives(e.target.value)} />
      </label>
      <label>Notas privadas
        <textarea maxLength={5000} rows={5} value={notes} onChange={e => setNotes(e.target.value)} />
      </label>
      <button type="submit" disabled={busy || loading}>{busy ? 'A guardar…' : 'Guardar plano mensal'}</button>
    </form>}
    {coordination && <section aria-labelledby="coordination-plans" style={{ marginTop: 32 }}>
      <h2 id="coordination-plans">Planos da equipa</h2>
      {!plans.length && <p>Não há planos registados para este mês.</p>}
      {plans.map(plan => <article key={plan.id} style={{ border: '1px solid #8886', borderRadius: 10, padding: 16, margin: '12px 0' }}>
        <h3>{plan.coach.name || 'Treinador'}</h3>
        {plan.objectives && <p><strong>Objetivos:</strong> {plan.objectives}</p>}
        {plan.notes && <p><strong>Notas:</strong> {plan.notes}</p>}
      </article>)}
    </section>}
  </main>;
}
