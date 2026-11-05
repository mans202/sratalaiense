'use client';
import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';

type Team = { id: string; name: string; season: string };
type Cycle = { id: string; kind: 'MACRO'|'MESO'|'MICRO'; name: string; startsAt: string; endsAt: string; parentId: string|null; objectives: string|null };
const kindNames = { MACRO: 'Macrociclo', MESO: 'Mesociclo', MICRO: 'Microciclo' };
export default function PlanningPage() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [teamId, setTeamId] = useState('');
  const [cycles, setCycles] = useState<Cycle[]>([]);
  const [canWrite, setCanWrite] = useState(false);
  const [kind, setKind] = useState<'MACRO'|'MESO'|'MICRO'>('MACRO');
  const [parentId, setParentId] = useState('');
  const [name, setName] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [objectives, setObjectives] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(new Date().toISOString().slice(0,7));
  const [selectedMicrocycle, setSelectedMicrocycle] = useState('');
  const [trainingId, setTrainingId] = useState('');
  const [editingCycleId, setEditingCycleId] = useState('');
  const [trainingStartsAt, setTrainingStartsAt] = useState('');
  const [trainingDurationMinutes, setTrainingDurationMinutes] = useState('90');
  const [trainingLocation, setTrainingLocation] = useState('');
  const [trainingObjectives, setTrainingObjectives] = useState('');
  const [calendarRevision, setCalendarRevision] = useState(0);
  const [events, setEvents] = useState<{id:string;teamId:string;date:string;time:string;title:string;type:'training'|'game';href?:string}[]>([]);
  useEffect(() => {
    let alive = true;
    fetch('/api/admin/teams', { cache: 'no-store' }).then(async response => {
      if (!response.ok) throw Error('Não foi possível carregar as equipas');
      const result = await response.json();
      if (alive) { setTeams(result.teams || []); setTeamId((result.teams || [])[0]?.id || ''); }
    }).catch(e => { if (alive) setError(e.message); }).finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);
  useEffect(() => {
    setSelectedMicrocycle(''); setTrainingId(''); setEditingCycleId('');
    if (!teamId) { setCycles([]); return; }
    let alive = true;
    setLoading(true); setError('');
    fetch('/api/admin/planning?teamId=' + encodeURIComponent(teamId), { cache: 'no-store' }).then(async response => {
      const result = await response.json();
      if (!response.ok) throw Error(result.error || 'Não foi possível carregar o planeamento');
      if (alive) { setCycles(result.cycles || []); setCanWrite(result.canWrite === true); }
    }).catch(e => { if (alive) setError(e.message); }).finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [teamId]);
  useEffect(() => {
    if (!teamId) { setEvents([]); return; }
    let alive = true;
    fetch('/api/trainings?teamId=' + encodeURIComponent(teamId) + '&month=' + encodeURIComponent(calendarMonth), { cache: 'no-store' })
      .then(async response => { const data = await response.json(); if (!response.ok) throw Error(data.error || 'Calendário indisponível'); return data; })
      .then(data => { if (alive) setEvents([
        ...(data.sessions || []).map((x: {id:string;teamId:string;startsAt:string}) => ({id:x.id,teamId:x.teamId,date:x.startsAt.slice(0,10),time:x.startsAt.slice(11,16),title:'Treino',type:'training' as const,href:'/admin/desporto/treinos/'+x.id+'/plano'})),
        ...(data.games || []).map((x: {id:string;teamId:string;kickoff:string;opponent:string}) => ({id:x.id,teamId:x.teamId,date:x.kickoff.slice(0,10),time:x.kickoff.slice(11,16),title:'Jogo · '+x.opponent,type:'game' as const}))
      ]); })
      .catch(e => { if (alive) setError(e.message); });
    return () => { alive = false; };
  }, [teamId, calendarMonth, calendarRevision]);
  async function create(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const method = editingCycleId ? 'PATCH' : 'POST';
      const response = await fetch('/api/admin/planning', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...(editingCycleId ? { id: editingCycleId } : {}), teamId, kind, parentId: parentId || null, name, startsAt, endsAt, objectives }) });
      const result = await response.json();
      if (!response.ok) throw Error(result.error || 'Não foi possível guardar o ciclo');
      setCycles(previous => {
        const next = editingCycleId ? previous.map(cycle => cycle.id === editingCycleId ? result.cycle : cycle) : [...previous, result.cycle];
        return next.sort((a,b) => a.startsAt.localeCompare(b.startsAt));
      });
      setEditingCycleId(''); setName(''); setObjectives(''); setParentId('');
    } catch (e) { setError(e instanceof Error ? e.message : 'Erro de ligação'); }
    finally { setBusy(false); }
  }
  function editCycle(cycle: Cycle) {
    setEditingCycleId(cycle.id); setKind(cycle.kind); setParentId(cycle.parentId || '');
    setName(cycle.name); setStartsAt(cycle.startsAt.slice(0,10)); setEndsAt(cycle.endsAt.slice(0,10));
    setObjectives(cycle.objectives || ''); setError('');
    document.getElementById('planning-cycle-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  async function createTraining(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const response = await fetch('/api/trainings', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          teamId, startsAt: new Date(trainingStartsAt).toISOString(),
          durationMinutes: Number(trainingDurationMinutes), location: trainingLocation,
          objectives: trainingObjectives, planningCycleId: selectedMicrocycle
        })
      });
      const result = await response.json();
      if (!response.ok) throw Error(result.error || 'Não foi possível criar o treino');
      setTrainingStartsAt(''); setTrainingLocation(''); setTrainingObjectives('');
      setCalendarRevision(value => value + 1);
    } catch (e) { setError(e instanceof Error ? e.message : 'Erro de ligação'); }
    finally { setBusy(false); }
  }
  const parents = cycles.filter(c => c.kind === (kind === 'MESO' ? 'MACRO' : 'MESO'));
  return <main style={{ maxWidth: 1000, margin: 'auto', padding: 'clamp(1rem, 3vw, 2rem)' }}>
    <h1>Planeamento desportivo</h1>
    <p>Macrociclos, mesociclos e microciclos por equipa. Os treinos e jogos existentes mantêm-se no calendário.</p>
    <p><Link href="/admin/desporto/plano-mensal">Abrir plano mensal do treinador</Link></p>
    <label htmlFor="planning-team">Equipa e época</label>
    <select id="planning-team" value={teamId} onChange={e => setTeamId(e.target.value)} style={{ display: 'block', width: '100%', maxWidth: 420, padding: 10, marginBottom: 16 }}>
      {teams.map(team => <option key={team.id} value={team.id}>{team.name} · {team.season}</option>)}
    </select>
    {loading && <p role="status">A carregar planeamento…</p>}
    {error && <p role="alert">{error}</p>}
    {!loading && !teams.length && <p>Não existem equipas disponíveis.</p>}
    {canWrite && !!teamId && <form id="planning-cycle-form" onSubmit={create} style={{ display: 'grid', gap: 12, maxWidth: 600, marginBottom: 32 }}>
      <h2>{editingCycleId ? 'Editar ciclo' : 'Novo ciclo'}</h2>
      <label>Tipo <select value={kind} disabled={!!editingCycleId} onChange={e => { setKind(e.target.value as typeof kind); setParentId(''); }}><option value="MACRO">Macrociclo</option><option value="MESO">Mesociclo</option><option value="MICRO">Microciclo</option></select></label>
      {kind !== 'MACRO' && <label>Ciclo superior <select required value={parentId} disabled={!!editingCycleId} onChange={e => setParentId(e.target.value)}><option value="">Selecionar…</option>{parents.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>}
      <label>Designação <input required maxLength={160} value={name} onChange={e => setName(e.target.value)} /></label>
      <label>Início <input required type="date" value={startsAt} onChange={e => setStartsAt(e.target.value)} /></label>
      <label>Fim <input required type="date" min={startsAt || undefined} value={endsAt} onChange={e => setEndsAt(e.target.value)} /></label>
      <label>Objetivos <textarea maxLength={3000} rows={3} value={objectives} onChange={e => setObjectives(e.target.value)} /></label>
      <button type="submit" disabled={busy}>{busy ? 'A guardar…' : editingCycleId ? 'Guardar alterações' : 'Criar ciclo'}</button>
      {editingCycleId && <button type="button" onClick={() => { setEditingCycleId(''); setName(''); setObjectives(''); setParentId(''); setError(''); }}>Cancelar edição</button>}
    </form>}
    <section aria-label="Calendário desportivo" style={{ marginBottom: 24 }}>
      <h2>Calendário de treinos e jogos</h2>
      <label>Mês <input type="month" value={calendarMonth} onChange={e => setCalendarMonth(e.target.value)} /></label>
      <ul aria-live="polite">{events.sort((a,b) => a.date.localeCompare(b.date)).map(e => <li key={e.type + e.id}><time dateTime={e.date}>{e.date}</time>{e.time && ` · ${e.time}`} — {e.title}{e.type==='training' && <> · <Link href={e.href||'#'}>Abrir plano de treino</Link></>}</li>)}</ul>
      {!events.length && <p>Sem treinos ou jogos neste mês.</p>}
    </section>
    {canWrite && cycles.some(c => c.kind === 'MICRO') && <section style={{ marginBottom: 24 }}>
      <h2>Associar treino a microciclo</h2>
      <p>Seleciona um treino existente e o microciclo correspondente. A API valida equipa, clube e datas.</p>
      <label>Treino <select value={trainingId} onChange={e => setTrainingId(e.target.value)}><option value="">Selecionar treino</option>{events.filter(e => e.type === 'training').map(e => <option key={e.id} value={e.id}>{e.date} · {e.title}</option>)}</select></label>
      <label>Microciclo <select value={selectedMicrocycle} onChange={e => setSelectedMicrocycle(e.target.value)}><option value="">Selecionar microciclo</option>{cycles.filter(c => c.kind === 'MICRO').map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <h3>Novo treino no microciclo</h3>
      <form onSubmit={createTraining} style={{ display: 'grid', gap: 12, maxWidth: 600 }}>
        <label>Microciclo <select required value={selectedMicrocycle} onChange={e => setSelectedMicrocycle(e.target.value)}><option value="">Selecionar microciclo</option>{cycles.filter(c => c.kind === 'MICRO').map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label>Data e hora <input required type="datetime-local" value={trainingStartsAt} onChange={e => setTrainingStartsAt(e.target.value)} /></label>
        <label>Duração (minutos) <input required type="number" min="1" max="360" value={trainingDurationMinutes} onChange={e => setTrainingDurationMinutes(e.target.value)} /></label>
        <label>Local <input maxLength={160} value={trainingLocation} onChange={e => setTrainingLocation(e.target.value)} /></label>
        <label>Objetivos do treino <textarea maxLength={3000} rows={3} value={trainingObjectives} onChange={e => setTrainingObjectives(e.target.value)} /></label>
        <button type="submit" disabled={!selectedMicrocycle || !trainingStartsAt || busy}>{busy ? 'A guardar…' : 'Criar treino'}</button>
      </form>
      <button disabled={!trainingId || !selectedMicrocycle || busy} onClick={async () => {
        setBusy(true); setError('');
        try {
          const existing = await fetch('/api/trainings?teamId=' + encodeURIComponent(teamId) + '&month=' + encodeURIComponent(calendarMonth));
          if (!existing.ok) throw Error('Não foi possível consultar os treinos');
          const data = await existing.json();
          const training = (data.sessions || []).find((t: {id:string}) => t.id === trainingId);
          if (!training) throw Error('Treino não encontrado');
          const response = await fetch('/api/trainings', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...training, planningCycleId: selectedMicrocycle }) });
          const result = await response.json();
          if (!response.ok) throw Error(result.error || 'Não foi possível associar o treino');
          setTrainingId(''); setSelectedMicrocycle('');
        } catch(e) { setError(e instanceof Error ? e.message : 'Erro de ligação'); }
        finally { setBusy(false); }
      }}>Associar treino</button>
    </section>}
    <h2>Ciclos da equipa</h2>
    {!loading && !cycles.length && <p>Sem ciclos registados. Cria um macrociclo para começar.</p>}
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,260px),1fr))', gap: 12 }}>
      {cycles.map(c => <article key={c.id} style={{ border: '1px solid #8886', borderRadius: 10, padding: 16 }}>
        <small>{kindNames[c.kind]}</small><h3>{c.name}</h3>
        <p><time dateTime={c.startsAt.slice(0,10)}>{c.startsAt.slice(0,10)}</time> — <time dateTime={c.endsAt.slice(0,10)}>{c.endsAt.slice(0,10)}</time></p>
        {c.objectives && <p>{c.objectives}</p>}
        {canWrite && <button type="button" onClick={() => editCycle(c)}>Editar ciclo</button>}
      </article>)}
    </div>
  </main>;
}
