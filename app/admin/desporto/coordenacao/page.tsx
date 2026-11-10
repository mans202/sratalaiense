'use client';
import { useEffect, useState, type FormEvent } from 'react';
import './coordination.css';
import SafeDeleteButton from '../../../../components/admin/SafeDeleteButton';

type Exercise = { id: string; name: string; category: string; description: string | null; durationMinutes: number | null; equipment: string | null; coachingPoints: string | null; isRecommended: boolean; recommendationNote: string | null };
type EventItem = { id: string; title: string; kind: string; description: string | null; location: string | null; startsAt: string; endsAt: string };
const methodFields = [
  ['offensiveOrganization','Organização ofensiva'],
  ['attackingTransitions','Transição ofensiva'],
  ['defensiveOrganization','Organização defensiva'],
  ['defensiveTransitions','Transição defensiva'],
  ['attackingSetPieces','Bolas paradas ofensivas'],
  ['defensiveSetPieces','Bolas paradas defensivas'],
] as const;
type MethodKey = typeof methodFields[number][0];
type Methodology = Record<MethodKey, string>;
const emptyMethod: Methodology = { offensiveOrganization:'', attackingTransitions:'', defensiveOrganization:'', defensiveTransitions:'', attackingSetPieces:'', defensiveSetPieces:'' };
const eventKinds = { MEETING: 'Reunião', ACTIVITY: 'Atividade', TRAINING: 'Formação', CERTIFICATION: 'Certificação' } as const;
function monthRange(month: string) {
  const [year, m] = month.split('-').map(Number);
  return { from: new Date(Date.UTC(year, m - 1, 1)).toISOString(), to: new Date(Date.UTC(year, m, 1)).toISOString() };
}
function localDateTime(value: string) {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString() : '';
}

export default function CoordinationPage() {
  const [month, setMonth] = useState(new Date().toISOString().slice(0,7));
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [method, setMethod] = useState<Methodology>(emptyMethod);
  const [canWrite, setCanWrite] = useState(false);
  const [canCreateEvent, setCanCreateEvent] = useState(false);
  const [canRecommend, setCanRecommend] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [duration, setDuration] = useState('');
  const [equipment, setEquipment] = useState('');
  const [coachingPoints, setCoachingPoints] = useState('');
  const [eventTitle, setEventTitle] = useState('');
  const [eventKind, setEventKind] = useState<'MEETING'|'ACTIVITY'|'TRAINING'|'CERTIFICATION'>('MEETING');
  const [eventStart, setEventStart] = useState('');
  const [eventEnd, setEventEnd] = useState('');
  const [eventLocation, setEventLocation] = useState('');
  const [eventDescription, setEventDescription] = useState('');

  async function load() {
    setError('');
    const range = monthRange(month);
    const [exerciseResponse, methodResponse, eventResponse] = await Promise.all([
      fetch('/api/admin/exercises', { cache: 'no-store' }),
      fetch('/api/admin/training-methodology', { cache: 'no-store' }),
      fetch('/api/admin/technical-calendar?from=' + encodeURIComponent(range.from) + '&to=' + encodeURIComponent(range.to), { cache: 'no-store' }),
    ]);
    const [exerciseData, methodData, eventData] = await Promise.all([exerciseResponse.json(), methodResponse.json(), eventResponse.json()]);
    const failed = [exerciseResponse, methodResponse, eventResponse].find(response => !response.ok);
    if (failed) throw Error([exerciseData,methodData,eventData][[exerciseResponse,methodResponse,eventResponse].indexOf(failed)]?.error || 'Não foi possível carregar a coordenação');
    setExercises(exerciseData.exercises || []);
    setCanWrite(exerciseData.canWrite === true);
    setCanRecommend(exerciseData.canRecommend === true);
    const rawMethod = Array.isArray(methodData.methodology) ? methodData.methodology[0] : methodData.methodology;
    setMethod({ ...emptyMethod, ...(rawMethod || {}) });
    setEvents(eventData.events || []);
    setCanCreateEvent(eventData.canCreate === true);
  }
  useEffect(() => { load().catch(e => setError(e instanceof Error ? e.message : 'Erro de ligação')); }, [month]);

  async function submit(path: string, methodName: string, body: unknown) {
    setBusy(true); setError(''); setMessage('');
    try {
      const response = await fetch(path, { method: methodName, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await response.json();
      if (!response.ok) throw Error(data.error || 'Não foi possível guardar');
      await load(); setMessage('Alterações guardadas.');
      return data;
    } catch (e) { setError(e instanceof Error ? e.message : 'Erro de ligação'); }
    finally { setBusy(false); }
  }
  async function createExercise(e: FormEvent) {
    e.preventDefault();
    const result = await submit('/api/admin/exercises','POST',{name,category,description,durationMinutes:duration,equipment,coachingPoints});
    if (result) { setName(''); setCategory(''); setDescription(''); setDuration(''); setEquipment(''); setCoachingPoints(''); }
  }
  async function createEvent(e: FormEvent) {
    e.preventDefault();
    const startsAt = localDateTime(eventStart), endsAt = localDateTime(eventEnd);
    if (!startsAt || !endsAt) { setError('Indica data e hora válidas.'); return; }
    const result = await submit('/api/admin/technical-calendar','POST',{title:eventTitle,kind:eventKind,startsAt,endsAt,location:eventLocation,description:eventDescription});
    if (result) { setEventTitle(''); setEventStart(''); setEventEnd(''); setEventLocation(''); setEventDescription(''); }
  }
  const saveMethod = (e: FormEvent) => { e.preventDefault(); void submit('/api/admin/training-methodology','PATCH',method); };

  return <main className="technical-coordination-page" style={{maxWidth:1000,margin:'auto',padding:'clamp(1rem,3vw,2rem)'}}>
    <h1>Coordenação técnica</h1>
    <p>Biblioteca de exercícios, modelo de jogo e agenda partilhada do clube.</p>
    {error && <p role="alert">{error}</p>}{message && <p role="status">{message}</p>}
    <section style={{margin:'28px 0'}}>
      <h2>Biblioteca de exercícios</h2>
      {canWrite && <form className="coordination-form" onSubmit={createExercise} style={{display:'grid',gap:12,maxWidth:650}}>
        <label>Nome <input required maxLength={160} value={name} onChange={e=>setName(e.target.value)}/></label>
        <label>Categoria <input required maxLength={80} value={category} onChange={e=>setCategory(e.target.value)} placeholder="Ex.: passe, finalização, posse"/></label>
        <label>Duração (minutos) <input type="number" min="1" max="360" value={duration} onChange={e=>setDuration(e.target.value)}/></label>
        <label>Descrição <textarea maxLength={5000} rows={3} value={description} onChange={e=>setDescription(e.target.value)}/></label>
        <label>Material <textarea maxLength={5000} rows={2} value={equipment} onChange={e=>setEquipment(e.target.value)}/></label>
        <label>Pontos de orientação <textarea maxLength={5000} rows={3} value={coachingPoints} onChange={e=>setCoachingPoints(e.target.value)}/></label>
        <button disabled={busy}>Adicionar exercício</button>
      </form>}
      {!exercises.length && <p>Sem exercícios registados.</p>}
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,260px),1fr))',gap:12,marginTop:16}}>
        {exercises.map(item=><article key={item.id} style={{border:'1px solid #8886',borderRadius:10,padding:16}}>
          <p><strong>{item.name}</strong>{item.isRecommended && <span> · Recomendado pela coordenação</span>}</p>
          <small>{item.category}{item.durationMinutes ? ' · '+item.durationMinutes+' min' : ''}</small>
          {item.description && <p>{item.description}</p>}{item.equipment && <p><strong>Material:</strong> {item.equipment}</p>}{item.coachingPoints && <p><strong>Orientação:</strong> {item.coachingPoints}</p>}
          {item.recommendationNote && <p><strong>Nota da coordenação:</strong> {item.recommendationNote}</p>}
          {canRecommend && <button disabled={busy} onClick={()=>void submit('/api/admin/exercises','PATCH',{id:item.id,isRecommended:!item.isRecommended,recommendationNote:item.recommendationNote||''})}>{item.isRecommended?'Retirar recomendação':'Recomendar à equipa'}</button>} <SafeDeleteButton kind="exercise" id={item.id} onDeleted={()=>void load()} />
        </article>)}
      </div>
    </section>

    <section style={{margin:'32px 0'}}>
      <h2>Modelo de treino e de jogo</h2>
      <p>Referências partilhadas para organização ofensiva, transições, defesa e bolas paradas.</p>
      <form className="coordination-form" onSubmit={saveMethod} style={{display:'grid',gap:12,maxWidth:750}}>
        {methodFields.map(([key,label])=><label key={key}>{label}<textarea rows={3} maxLength={5000} disabled={!canRecommend} value={method[key]} onChange={e=>setMethod(previous=>({...previous,[key]:e.target.value}))}/></label>)}
        {canRecommend && <button disabled={busy}>Guardar metodologia</button>}
      </form>
    </section>

    <section style={{margin:'32px 0'}}>
      <h2>Agenda de coordenação</h2>
      <label>Mês <input type="month" value={month} onChange={e=>setMonth(e.target.value)}/></label>
      {canCreateEvent && <form className="coordination-form" onSubmit={createEvent} style={{display:'grid',gap:12,maxWidth:650,marginTop:16}}>
        <h3>Novo evento</h3>
        <label>Título <input required maxLength={160} value={eventTitle} onChange={e=>setEventTitle(e.target.value)}/></label>
        <label>Tipo <select value={eventKind} onChange={e=>setEventKind(e.target.value as typeof eventKind)}>{Object.entries(eventKinds).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
        <label>Início <input required type="datetime-local" value={eventStart} onChange={e=>setEventStart(e.target.value)}/></label>
        <label>Fim <input required type="datetime-local" min={eventStart||undefined} value={eventEnd} onChange={e=>setEventEnd(e.target.value)}/></label>
        <label>Local <input maxLength={160} value={eventLocation} onChange={e=>setEventLocation(e.target.value)}/></label>
        <label>Descrição <textarea maxLength={5000} rows={3} value={eventDescription} onChange={e=>setEventDescription(e.target.value)}/></label>
        <button disabled={busy}>Adicionar à agenda</button>
      </form>}
      {!events.length && <p>Sem eventos neste mês.</p>}
      <ul>{events.map(item=><li key={item.id}><time dateTime={item.startsAt}>{new Date(item.startsAt).toLocaleString('pt-PT',{dateStyle:'short',timeStyle:'short'})}</time> — <strong>{item.title}</strong> ({eventKinds[item.kind as keyof typeof eventKinds]||item.kind}){item.location?' · '+item.location:''} <SafeDeleteButton kind="technical-calendar-event" id={item.id} onDeleted={()=>void load()} /></li>)}</ul>
    </section>
  </main>;
}
