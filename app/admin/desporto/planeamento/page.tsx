'use client';
import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import './planning.css';

type Team = { id: string; name: string; season: string; clubName: string };
type Cycle = { id: string; kind: 'MACRO'|'MESO'|'MICRO'; name: string; startsAt: string; endsAt: string; parentId: string|null; objectives: string|null; trainingCount?: number; trainings: { id: string; startsAt: string; durationMinutes: number; status: 'PLANNED'|'COMPLETED'|'CANCELLED' }[] };
const kindNames = { MACRO: 'Macrociclo', MESO: 'Mesociclo', MICRO: 'Microciclo' };
export default function PlanningPage() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [teamId, setTeamId] = useState('');
  const [cycles, setCycles] = useState<Cycle[]>([]);
  const [canWrite, setCanWrite] = useState(false);
  const [canDelete, setCanDelete] = useState(false);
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
  const [cyclesRevision, setCyclesRevision] = useState(0);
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
    if (!teamId) { setCycles([]); setCanWrite(false); setCanDelete(false); return; }
    let alive = true;
    setLoading(true); setError('');
    fetch('/api/admin/planning?teamId=' + encodeURIComponent(teamId), { cache: 'no-store' }).then(async response => {
      const result = await response.json();
      if (!response.ok) throw Error(result.error || 'Não foi possível carregar o planeamento');
      if (alive) { setCycles(result.cycles || []); setCanWrite(result.canWrite === true); setCanDelete(result.canDelete === true); }
    }).catch(e => { if (alive) setError(e.message); }).finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [teamId, cyclesRevision]);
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
    document.querySelector('.planning-cycle-disclosure')?.setAttribute('open', '');
    document.getElementById('planning-cycle-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function hasCycleDependencies(cycle: Cycle) {
    return cycles.some(child => child.parentId === cycle.id) || (cycle.trainingCount ?? cycle.trainings.length) > 0;
  }
  async function removeCycle(cycle: Cycle) {
    if (!window.confirm('Eliminar este ciclo? Só é possível quando não tem subciclos nem treinos associados.')) return;
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/admin/planning', {
        method: 'DELETE', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: cycle.id })
      });
      const result = await response.json();
      if (!response.ok) throw Error(result.error || 'Não foi possível eliminar o ciclo');
      setCycles(previous => previous.filter(item => item.id !== cycle.id));
      setCalendarRevision(value => value + 1);
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível eliminar o ciclo');
    } finally { setBusy(false); }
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
      setCyclesRevision(value => value + 1);
    } catch (e) { setError(e instanceof Error ? e.message : 'Erro de ligação'); }
    finally { setBusy(false); }
  }
  const parents = cycles.filter(c => c.kind === (kind === 'MESO' ? 'MACRO' : 'MESO'));
  return <main className="planning-page">
    <header className="planning-hero">
      <div className="planning-hero-copy"><span className="planning-kicker">CENTRO DE PLANEAMENTO</span><h1>Planos de treino</h1><p>Organiza a época por ciclos e transforma cada sessão num exercício visual no campo.</p><div className="planning-hero-actions"><Link className="planning-primary-link" href="/treinos">Abrir calendário de treinos <span aria-hidden="true">↗</span></Link><Link className="planning-secondary-link" href="/admin/desporto/plano-mensal">Plano mensal do treinador</Link></div></div>
      <svg className="planning-hero-pitch" viewBox="0 0 120 150" role="img" aria-label="Pré-visualização do quadro tático com jogadores e movimentos"><rect x="5" y="4" width="110" height="142" rx="4" fill="#fff" stroke="#087b52" strokeWidth="1.5"/><line x1="5" y1="75" x2="115" y2="75" stroke="#087b52" strokeWidth="1"/><circle cx="60" cy="75" r="14" fill="none" stroke="#087b52" strokeWidth="1"/><rect x="32" y="4" width="56" height="21" fill="none" stroke="#087b52" strokeWidth="1"/><rect x="32" y="125" width="56" height="21" fill="none" stroke="#087b52" strokeWidth="1"/><ellipse cx="61" cy="73" rx="27" ry="22" fill="#c8f078" opacity=".35"/><circle cx="46" cy="59" r="4" fill="#247c4b"/><circle cx="76" cy="59" r="4" fill="#2872c9"/><circle cx="61" cy="96" r="4" fill="#e27722"/><path d="M47 60L59 72M74 63L64 88" fill="none" stroke="#24362c" strokeWidth="1.5"/><path d="M56 68l4 4-5-1zM62 84l-2 5 4-3z" fill="#24362c"/></svg>
    </header>
    <div className="planning-toolbar"><label htmlFor="planning-team">Equipa e época</label>
    <select id="planning-team" value={teamId} onChange={e => setTeamId(e.target.value)} style={{ display: 'block', width: '100%', maxWidth: 420, padding: 10, marginBottom: 16 }}>
      {teams.map(team => <option key={team.id} value={team.id}>{team.name} · {team.season} · {team.clubName}</option>)}
    </select></div>
    {loading && <p role="status" className="planning-status">A carregar planeamento…</p>}
    {error && <p className="planning-error" role="alert">{error}</p>}
    {!loading && !teams.length && <p>Não existem equipas disponíveis.</p>}
    {canWrite && !!teamId && <details className="planning-cycle-disclosure"><summary>{editingCycleId ? 'Editar ciclo' : 'Criar macrociclo, mesociclo ou microciclo'}</summary><form id="planning-cycle-form" className="planning-cycle-form" onSubmit={create}>
      <h2>{editingCycleId ? 'Editar ciclo' : 'Novo ciclo'}</h2>
      <label>Tipo <select value={kind} disabled={!!editingCycleId} onChange={e => { setKind(e.target.value as typeof kind); setParentId(''); }}><option value="MACRO">Macrociclo</option><option value="MESO">Mesociclo</option><option value="MICRO">Microciclo</option></select></label>
      {kind !== 'MACRO' && <label>Ciclo superior <select required value={parentId} disabled={!!editingCycleId} onChange={e => setParentId(e.target.value)}><option value="">Selecionar…</option>{parents.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>}
      <label>Designação <input required maxLength={160} value={name} onChange={e => setName(e.target.value)} /></label>
      <label>Início <input required type="date" value={startsAt} onChange={e => setStartsAt(e.target.value)} /></label>
      <label>Fim <input required type="date" min={startsAt || undefined} value={endsAt} onChange={e => setEndsAt(e.target.value)} /></label>
      <label>Objetivos <textarea maxLength={3000} rows={3} value={objectives} onChange={e => setObjectives(e.target.value)} /></label>
      <button type="submit" disabled={busy}>{busy ? 'A guardar…' : editingCycleId ? 'Guardar alterações' : 'Criar ciclo'}</button>
      {editingCycleId && <button type="button" onClick={() => { setEditingCycleId(''); setName(''); setObjectives(''); setParentId(''); setError(''); }}>Cancelar edição</button>}
    </form></details>}
    <section className="planning-calendar" aria-label="Calendário desportivo">
      <div className="planning-section-heading"><div><span className="planning-kicker">PRÓXIMAS SESSÕES</span><h2>Calendário de treinos e jogos</h2></div>
      <label>Mês <input type="month" value={calendarMonth} onChange={e => setCalendarMonth(e.target.value)} /></label></div>
      <ul className="planning-event-list" aria-live="polite">{events.sort((a,b) => a.date.localeCompare(b.date)).map(e => <li key={e.type + e.id}><time dateTime={e.date}>{e.date}</time>{e.time && ` · ${e.time}`} — {e.title}{e.type==='training' && <> · <Link href={e.href||'#'}>Abrir plano de treino</Link></>}</li>)}</ul>
      {!events.length && <p>Sem treinos ou jogos neste mês.</p>}
    </section>
    {canWrite && cycles.some(c => c.kind === 'MICRO') && <section className="planning-microcycle">
      <h2>Associar treino a microciclo</h2>
      <p>Seleciona um treino existente e o microciclo correspondente. A API valida equipa, clube e datas.</p>
      <label>Treino <select value={trainingId} onChange={e => setTrainingId(e.target.value)}><option value="">Selecionar treino</option>{events.filter(e => e.type === 'training').map(e => <option key={e.id} value={e.id}>{e.date} · {e.title}</option>)}</select></label>
      <label>Microciclo <select value={selectedMicrocycle} onChange={e => setSelectedMicrocycle(e.target.value)}><option value="">Selecionar microciclo</option>{cycles.filter(c => c.kind === 'MICRO').map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <h3>Novo treino no microciclo</h3>
      <form className="planning-cycle-form" onSubmit={createTraining}>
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
          setCalendarRevision(value => value + 1);
          setCyclesRevision(value => value + 1);
        } catch(e) { setError(e instanceof Error ? e.message : 'Erro de ligação'); }
        finally { setBusy(false); }
      }}>Associar treino</button>
    </section>}
    <section className="planning-cycles"><div className="planning-section-heading"><div><span className="planning-kicker">ESTRUTURA DA ÉPOCA</span><h2>Ciclos da equipa</h2></div></div>
    {!loading && !cycles.length && <p>Sem ciclos registados. Cria um macrociclo para começar.</p>}
    <div className="planning-cycle-tree">
      {cycles.filter(c => c.kind === 'MACRO').map(macro => {
        const mesocycles = cycles.filter(c => c.kind === 'MESO' && c.parentId === macro.id);
        return <article className="planning-macro-node" key={macro.id}>
          <div className="planning-cycle-card planning-cycle--macro">
            <small>{kindNames.MACRO}</small><h3>{macro.name}</h3>
            <p><time dateTime={macro.startsAt.slice(0,10)}>{macro.startsAt.slice(0,10)}</time> — <time dateTime={macro.endsAt.slice(0,10)}>{macro.endsAt.slice(0,10)}</time></p>
            {macro.objectives && <p>{macro.objectives}</p>}
            {canWrite && <div className="planning-cycle-actions"><button type="button" onClick={() => editCycle(macro)}>Editar ciclo</button>}{canDelete && <button type="button" disabled={busy || hasCycleDependencies(macro)} title={hasCycleDependencies(macro) ? 'Remove primeiro os ciclos subordinados.' : 'Eliminar ciclo'} onClick={() => void removeCycle(macro)}>Eliminar ciclo</button>}</div>}
          </div>
          <div className="planning-meso-children">
            {mesocycles.map(meso => {
              const microcycles = cycles.filter(c => c.kind === 'MICRO' && c.parentId === meso.id);
              return <section className="planning-meso-node" key={meso.id}>
                <div className="planning-cycle-card planning-cycle--meso">
                  <small>{kindNames.MESO}</small><h3>{meso.name}</h3>
                  <p><time dateTime={meso.startsAt.slice(0,10)}>{meso.startsAt.slice(0,10)}</time> — <time dateTime={meso.endsAt.slice(0,10)}>{meso.endsAt.slice(0,10)}</time></p>
                  {meso.objectives && <p>{meso.objectives}</p>}
                  {canWrite && <div className="planning-cycle-actions"><button type="button" onClick={() => editCycle(meso)}>Editar ciclo</button>}{canDelete && <button type="button" disabled={busy || hasCycleDependencies(meso)} title={hasCycleDependencies(meso) ? 'Remove primeiro os ciclos subordinados.' : 'Eliminar ciclo'} onClick={() => void removeCycle(meso)}>Eliminar ciclo</button>}</div>}
                </div>
                <div className="planning-micro-children">
                  {microcycles.map(micro => <article className="planning-cycle-card planning-cycle--micro" key={micro.id}>
                    <small>{kindNames.MICRO}</small><h3>{micro.name}</h3>
                    <p><time dateTime={micro.startsAt.slice(0,10)}>{micro.startsAt.slice(0,10)}</time> — <time dateTime={micro.endsAt.slice(0,10)}>{micro.endsAt.slice(0,10)}</time></p>
                    {micro.objectives && <p>{micro.objectives}</p>}
                    <p className="planning-cycle-training-count">{micro.trainingCount ?? micro.trainings.length} {(micro.trainingCount ?? micro.trainings.length) === 1 ? 'treino associado' : 'treinos associados'}</p>
                    {micro.trainings.length > 0 && <ul className="planning-cycle-training-list">
                      {micro.trainings.map(training => <li key={training.id}>
                        <time dateTime={training.startsAt}>{new Date(training.startsAt).toLocaleString('pt-PT',{dateStyle:'short',timeStyle:'short'})}</time>
                        <span>{training.durationMinutes} min</span>
                        <span>{training.status === 'COMPLETED' ? 'Concluído' : training.status === 'CANCELLED' ? 'Cancelado' : 'Planeado'}</span>
                      </li>)}
                    </ul>}
                    {(micro.trainingCount ?? micro.trainings.length) > micro.trainings.length && <p className="planning-empty-child">A mostrar os {micro.trainings.length} treinos mais recentes.</p>}
                    {canWrite && <div className="planning-cycle-actions"><button type="button" onClick={() => editCycle(micro)}>Editar ciclo</button>}{canDelete && <button type="button" disabled={busy || hasCycleDependencies(micro)} title={hasCycleDependencies(micro) ? 'Remove primeiro os treinos associados.' : 'Eliminar ciclo'} onClick={() => void removeCycle(micro)}>Eliminar ciclo</button>}</div>}
                  </article>)}
                  {microcycles.length === 0 && <p className="planning-empty-child">Ainda sem microciclos.</p>}
                </div>
              </section>;
            })}
            {mesocycles.length === 0 && <p className="planning-empty-child">Ainda sem mesociclos.</p>}
          </div>
        </article>;
      })}
      {cycles.filter(c => c.kind !== 'MACRO' && !cycles.some(parent => parent.id === c.parentId)).map(cycle => <article className="planning-cycle-card planning-cycle--orphan" key={cycle.id}>
        <small>{kindNames[cycle.kind]}</small><h3>{cycle.name}</h3>
        <p>Este ciclo não tem um ciclo superior associado.</p>
        {canWrite && <div className="planning-cycle-actions"><button type="button" onClick={() => editCycle(cycle)}>Editar ciclo</button>}{canDelete && <button type="button" disabled={busy || hasCycleDependencies(cycle)} title={hasCycleDependencies(cycle) ? 'Remove primeiro os ciclos subordinados ou treinos associados.' : 'Eliminar ciclo'} onClick={() => void removeCycle(cycle)}>Eliminar ciclo</button>}</div>}
      </article>)}
    </div></section>
  </main>;
}
