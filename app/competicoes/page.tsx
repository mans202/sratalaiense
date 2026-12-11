'use client';

import { useEffect, useState, type FormEvent } from 'react';
import './competitions.css';

type Round = { id: string; number: number; name: string; startsAt: string | null; endsAt: string | null; scheduledAt: string | null; _count?: { matches: number } };
type Competition = { id: string; clubId: string; name: string; season: string; category: string | null; format: string | null; gameFormat: string | null; durationMinutes: number | null; startsAt: string | null; endsAt: string | null; isActive: boolean; rounds: Round[]; _count: { matches: number } };
type Venue = { id: string; clubId: string; name: string; address: string | null; latitude: number | null; longitude: number | null; notes: string | null; opponentClubId: string | null; isDefault: boolean; opponentClub?: { id: string; name: string } | null; _count: { matches: number } };
type Club = { id: string; name: string };
type MatchSummary = { id: string; teamId: string; competitionId: string | null; roundId: string | null; opponent: string; kickoff: string; isHome: boolean; status: string; goalsFor: number | null; goalsAgainst: number | null; team?: { id: string; name: string; season: string } };
type OpponentClub = { id: string; clubId: string | null; name: string; isActive: boolean };
type Permissions = { create: boolean; update: boolean; delete: boolean };
type PaginationMeta = { page: number; pageSize: number; total: number; totalPages: number; hasNext: boolean; hasPrevious: boolean };
const emptyCompetition = { name: '', season: '2026/2027', category: '', format: '', gameFormat: 'F11', durationMinutes: '90', startsAt: '', endsAt: '', clubId: '' };
const emptyRound = { number: '1', scheduledAt: '' };
const emptyVenue = { name: '', address: '', latitude: '', longitude: '', notes: '', clubId: '', opponentClubId: '', isDefault: false };
async function json(response: Response) { const data = await response.json().catch(() => ({})); if (!response.ok) throw new Error(data.error || 'Não foi possível concluir a operação.'); return data; }
function toLocalDateTimeInput(value: string | null) { if (!value) return ''; const date = new Date(value); return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16); }

export default function CompetitionsPage() {
  const [competitions, setCompetitions] = useState<Competition[]>([]);
  const [venues, setVenues] = useState<Venue[]>([]);
  const [matches, setMatches] = useState<MatchSummary[]>([]);
  const [clubs, setClubs] = useState<Club[]>([]);
  const [opponentClubs, setOpponentClubs] = useState<OpponentClub[]>([]);
  const [permissions, setPermissions] = useState<Permissions>({ create: false, update: false, delete: false });
  const [competitionForm, setCompetitionForm] = useState(emptyCompetition);
  const [competitionEditing, setCompetitionEditing] = useState<string | null>(null);
  const [roundForm, setRoundForm] = useState(emptyRound);
  const [roundEditing, setRoundEditing] = useState<string | null>(null);
  const [roundCompetition, setRoundCompetition] = useState<string | null>(null);
  const [venueForm, setVenueForm] = useState(emptyVenue);
  const [venueEditing, setVenueEditing] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [search, setSearch] = useState('');
  const [seasonFilter, setSeasonFilter] = useState('');
  const [pagination, setPagination] = useState<PaginationMeta>({ page: 1, pageSize: 25, total: 0, totalPages: 1, hasNext: false, hasPrevious: false });

  async function load(nextPage = page, nextPageSize = pageSize, nextSearch = search, nextSeason = seasonFilter) {
    try {
      const params = new URLSearchParams({ page: String(nextPage), pageSize: String(nextPageSize) });
      if (nextSearch.trim()) params.set('q', nextSearch.trim());
      if (nextSeason.trim()) params.set('season', nextSeason.trim());
      const [data, opponentData] = await Promise.all([
        json(await fetch('/api/competitions?' + params.toString(), { cache: 'no-store' })),
        json(await fetch('/api/opponent-clubs', { cache: 'no-store' })),
      ]);
      setCompetitions(data.competitions || []);
      setPagination(data.pagination || { page: nextPage, pageSize: nextPageSize, total: 0, totalPages: 1, hasNext: false, hasPrevious: false });
      const ids = (data.competitions || []).map((item: Competition) => item.id);
      if (ids.length) {
        const matchParams = new URLSearchParams({ competitionIds: ids.join(','), page: '1', pageSize: '100' });
        const matchData = await json(await fetch('/api/matches?' + matchParams.toString(), { cache: 'no-store' }));
        setMatches(Array.isArray(matchData.matches) ? matchData.matches : []);
      } else setMatches([]);
      setVenues(data.venues || []);
      setClubs(data.clubs || []);
      setOpponentClubs(opponentData.clubs || []);
      setPermissions(data.permissions || { create: false, update: false, delete: false });
      setPage(nextPage); setPageSize(nextPageSize);
      setMessage('');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Erro ao carregar competições.'); }
  }
  useEffect(() => { void load(1, 25, '', ''); }, []);

  async function send(url: string, method: string, body: unknown) {
    setBusy(true); setMessage('');
    try {
      await json(await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }));
      await load();
      setMessage('Alterações guardadas.');
      return true;
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Erro ao guardar.'); return false; }
    finally { setBusy(false); }
  }
  async function saveCompetition(event: FormEvent) {
    event.preventDefault();
    const ok = await send('/api/competitions', competitionEditing ? 'PATCH' : 'POST', { ...competitionForm, ...(competitionEditing ? { id: competitionEditing } : {}) });
    if (ok) { setCompetitionForm(emptyCompetition); setCompetitionEditing(null); }
  }
  function editCompetition(item: Competition) {
    setCompetitionEditing(item.id);
    setCompetitionForm({ name: item.name, season: item.season, category: item.category || '', format: item.format || '', gameFormat: item.gameFormat || '', durationMinutes: item.durationMinutes == null ? '' : String(item.durationMinutes), startsAt: item.startsAt?.slice(0, 10) || '', endsAt: item.endsAt?.slice(0, 10) || '', clubId: item.clubId });
  }
  async function saveRound(event: FormEvent) {
    event.preventDefault();
    if (!roundCompetition) return;
    const ok = await send('/api/competitions', roundEditing ? 'PATCH' : 'POST', { action: roundEditing ? 'updateRound' : 'createRound', ...(roundEditing ? { id: roundEditing } : { competitionId: roundCompetition }), number: roundForm.number, scheduledAt: roundForm.scheduledAt ? new Date(roundForm.scheduledAt).toISOString() : null });
    if (ok) { setRoundForm(emptyRound); setRoundEditing(null); }
  }
  async function saveVenue(event: FormEvent) {
    event.preventDefault();
    const ok = await send('/api/venues', venueEditing ? 'PATCH' : 'POST', { ...venueForm, latitude: venueForm.latitude || null, longitude: venueForm.longitude || null, opponentClubId: venueForm.opponentClubId || null, ...(venueEditing ? { id: venueEditing } : {}) });
    if (ok) { setVenueForm(emptyVenue); setVenueEditing(null); }
  }
  return <main className="competitions-page">
    <header className="space-y-2"><p className="text-sm font-semibold tracking-wide text-slate-500">GESTÃO DESPORTIVA</p><h1 className="text-3xl font-bold">Competições, jornadas e locais</h1><p className="max-w-3xl text-slate-600">Organiza as competições da época, gere as jornadas e guarda os recintos com coordenadas e mapa para consulta rápida.</p></header>
    {message && <p role="status" className="rounded-lg border p-3">{message}</p>}

    <section className="space-y-4 rounded-xl border p-5">
      <div><h2 className="text-xl font-semibold">{competitionEditing ? 'Editar competição' : 'Criar competição'}</h2><p className="text-sm text-slate-600">O registo pertence a um clube e a uma época.</p></div>
      {permissions.create || competitionEditing ? <form onSubmit={saveCompetition} className="grid gap-3 md:grid-cols-2">
        {clubs.length > 0 && <label className="grid gap-1 text-sm">Clube<select className="rounded border p-2" required value={competitionForm.clubId} onChange={e => setCompetitionForm({ ...competitionForm, clubId: e.target.value })}><option value="">Selecionar clube</option>{clubs.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
        <label className="grid gap-1 text-sm">Nome<input className="rounded border p-2" required maxLength={160} value={competitionForm.name} onChange={e => setCompetitionForm({ ...competitionForm, name: e.target.value })} /></label>
        <label className="grid gap-1 text-sm">Época<input className="rounded border p-2" required pattern="[0-9]{4}/[0-9]{4}" value={competitionForm.season} onChange={e => setCompetitionForm({ ...competitionForm, season: e.target.value })} /></label>
        <label className="grid gap-1 text-sm">Escalão / categoria<input className="rounded border p-2" maxLength={80} value={competitionForm.category} onChange={e => setCompetitionForm({ ...competitionForm, category: e.target.value })} /></label>
        <label className="grid gap-1 text-sm">Tipo de competição<input className="rounded border p-2" placeholder="Liga, torneio, taça…" maxLength={40} value={competitionForm.format} onChange={e => setCompetitionForm({ ...competitionForm, format: e.target.value })} /></label>
        <label className="grid gap-1 text-sm">Formato de jogo<select className="rounded border p-2" required value={competitionForm.gameFormat} onChange={e => setCompetitionForm({ ...competitionForm, gameFormat: e.target.value })}><option value="">Selecionar formato</option><option value="F11">F11 · 11 titulares</option><option value="F7">F7 · 7 titulares</option><option value="F5">F5 · 5 titulares</option></select></label>
        <label className="grid gap-1 text-sm">Duração por defeito (minutos)<input className="rounded border p-2" required type="number" min="1" max="150" value={competitionForm.durationMinutes} onChange={e => setCompetitionForm({ ...competitionForm, durationMinutes: e.target.value })} /></label>
        <label className="grid gap-1 text-sm">Data de início<input className="rounded border p-2" type="date" value={competitionForm.startsAt} onChange={e => setCompetitionForm({ ...competitionForm, startsAt: e.target.value })} /></label>
        <label className="grid gap-1 text-sm">Data de fim<input className="rounded border p-2" type="date" value={competitionForm.endsAt} onChange={e => setCompetitionForm({ ...competitionForm, endsAt: e.target.value })} /></label>
        <div className="flex flex-wrap gap-2 md:col-span-2"><button className="rounded bg-slate-900 px-4 py-2 text-white" disabled={busy}>{competitionEditing ? 'Guardar competição' : 'Criar competição'}</button>{competitionEditing && <button type="button" className="rounded border px-4 py-2" onClick={() => { setCompetitionEditing(null); setCompetitionForm(emptyCompetition); }}>Cancelar</button>}</div>
      </form> : <p className="text-sm text-slate-600">Não tens permissão para criar ou editar competições.</p>}
      <form className="grid gap-2 rounded-lg bg-slate-50 p-3 md:grid-cols-[1fr_180px_120px_auto]" onSubmit={event => { event.preventDefault(); void load(1, pageSize, search, seasonFilter); }}>
        <label className="grid gap-1 text-sm">Pesquisar competição<input className="rounded border p-2" type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Nome, categoria ou formato" maxLength={120} /></label>
        <label className="grid gap-1 text-sm">Época<input className="rounded border p-2" value={seasonFilter} onChange={event => setSeasonFilter(event.target.value)} placeholder="2026/2027" maxLength={9} /></label>
        <label className="grid gap-1 text-sm">Por página<select className="rounded border p-2" value={pageSize} onChange={event => void load(1, Number(event.target.value), search, seasonFilter)}><option value={10}>10</option><option value={25}>25</option><option value={50}>50</option><option value={100}>100</option></select></label>
        <button className="self-end rounded border px-4 py-2" type="submit">Pesquisar</button>
      </form>
      <div className="divide-y">
        {competitions.map(item => <article key={item.id} className="space-y-3 py-4">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-semibold">{item.name}</h3><p className="text-sm text-slate-600">{item.season}{item.category ? ' · ' + item.category : ''}{item.format ? ' · ' + item.format : ''}{item.gameFormat ? ' · ' + item.gameFormat : ''}{item.durationMinutes ? ' · ' + item.durationMinutes + ' min' : ''} · {item._count.matches} jogo(s) · {item.isActive ? 'Ativa' : 'Arquivada'}</p></div><div className="flex flex-wrap gap-2">{permissions.update && <><button type="button" className="rounded border px-3 py-1 text-sm" onClick={() => editCompetition(item)}>Editar</button><button type="button" className="rounded border px-3 py-1 text-sm" onClick={() => void send('/api/competitions', 'PATCH', { action: 'setActive', id: item.id, isActive: !item.isActive })}>{item.isActive ? 'Arquivar' : 'Reativar'}</button></>}{permissions.delete && item._count.matches === 0 && <button type="button" className="rounded border px-3 py-1 text-sm" onClick={() => { if (window.confirm('Eliminar esta competição e as suas jornadas? Só é possível sem jogos associados.')) void send('/api/competitions', 'DELETE', { id: item.id }); }}>Eliminar</button>}{permissions.create && item.isActive && <button className="rounded border px-3 py-1 text-sm" onClick={() => { setRoundCompetition(item.id); setRoundEditing(null); setRoundForm({ number: String(Math.min(100, Math.max(0, ...item.rounds.map(round => round.number)) + 1)), scheduledAt: '' }); }}>Adicionar jornada</button>}</div></div>
          {roundCompetition === item.id && <form onSubmit={saveRound} className="grid gap-3 rounded-lg bg-slate-50 p-4 md:grid-cols-2"><h3 className="font-semibold md:col-span-2">{roundEditing ? 'Editar jornada' : 'Nova jornada'}</h3><label className="grid gap-1 text-sm">Jornada<select className="rounded border p-2" required value={roundForm.number} onChange={e => setRoundForm({ ...roundForm, number: e.target.value })}>{Array.from({ length: 100 }, (_, index) => index + 1).map(number => <option key={number} value={String(number)}>Jornada {number}</option>)}</select></label><label className="grid gap-1 text-sm">Horário da jornada<input className="rounded border p-2" type="datetime-local" value={roundForm.scheduledAt} onChange={e => setRoundForm({ ...roundForm, scheduledAt: e.target.value })} /></label><p className="text-xs text-slate-500 md:col-span-2">O horário identifica a referência temporal da jornada. Cada jogo mantém a sua própria data e hora.</p><div className="flex gap-2 md:col-span-2"><button className="rounded bg-slate-900 px-4 py-2 text-white" disabled={busy}>Guardar jornada</button><button type="button" className="rounded border px-4 py-2" onClick={() => { setRoundCompetition(null); setRoundEditing(null); }}>Fechar</button></div></form>}
          {item.rounds.length > 0 && <ol className="grid gap-3">{item.rounds.map(round => <li key={round.id} className="rounded-lg border bg-slate-50 p-3 text-sm"><strong>Jornada {round.number}</strong> <span className="text-slate-500">· {round.scheduledAt ? new Date(round.scheduledAt).toLocaleString('pt-PT') : 'Horário por definir'} · {round._count?.matches ?? matches.filter(match => match.roundId === round.id).length} jogo(s)</span>{permissions.update && <button className="ml-2 underline" onClick={() => { setRoundCompetition(item.id); setRoundEditing(round.id); setRoundForm({ number: String(round.number), scheduledAt: toLocalDateTimeInput(round.scheduledAt) }); }}>Editar</button>}{permissions.delete && <button className="ml-2 underline" onClick={() => { if (window.confirm('Eliminar esta jornada?')) void send('/api/competitions', 'DELETE', { action: 'deleteRound', id: round.id }); }}>Eliminar</button>}<div className="mt-2 grid gap-2">{matches.filter(match => match.competitionId === item.id && match.roundId === round.id).map(match => <a key={match.id} href={`/jogos?matchId=${encodeURIComponent(match.id)}`} className="rounded border bg-white px-3 py-2 text-sm hover:bg-slate-50"><strong>{match.isHome ? 'Casa' : 'Fora'} · {match.opponent}</strong><span className="ml-2 text-slate-500">{new Date(match.kickoff).toLocaleString('pt-PT')} · {match.status === 'COMPLETED' ? `${match.goalsFor ?? 0}–${match.goalsAgainst ?? 0}` : match.status}</span></a>)}{!matches.some(match => match.competitionId === item.id && match.roundId === round.id) && <p className="text-xs text-slate-500">Ainda não existem jogos associados a esta jornada.</p>}</div></li>)}</ol>}
          {matches.some(match => match.competitionId === item.id && !match.roundId) && <div className="rounded-lg border p-3"><h4 className="font-semibold">Jogos ainda sem jornada</h4><div className="mt-2 grid gap-2">{matches.filter(match => match.competitionId === item.id && !match.roundId).map(match => <a key={match.id} href={`/jogos?matchId=${encodeURIComponent(match.id)}`} className="rounded border px-3 py-2 text-sm"><strong>{match.isHome ? 'Casa' : 'Fora'} · {match.opponent}</strong><span className="ml-2 text-slate-500">{new Date(match.kickoff).toLocaleString('pt-PT')}</span></a>)}</div></div>}
        </article>)}
        {!competitions.length && <p className="py-4 text-sm text-slate-600">Ainda não existem competições registadas.</p>}
      </div>
      <nav className="flex flex-wrap items-center justify-between gap-3 border-t pt-3" aria-label="Paginação de competições">
        <p className="text-sm text-slate-600">{pagination.total} competição(ões) · Página {pagination.page} de {pagination.totalPages}</p>
        <div className="flex gap-2">
          <button type="button" className="rounded border px-3 py-2 text-sm" disabled={!pagination.hasPrevious || busy} onClick={() => void load(page - 1)}>Anterior</button>
          <button type="button" className="rounded border px-3 py-2 text-sm" disabled={!pagination.hasNext || busy} onClick={() => void load(page + 1)}>Seguinte</button>
        </div>
      </nav>

    </section>

    <section className="space-y-4 rounded-xl border p-5">
      <div><h2 className="text-xl font-semibold">{venueEditing ? 'Editar recinto' : 'Recintos'}</h2><p className="text-sm text-slate-600">Regista recintos do teu clube ou dos clubes adversários. A morada alimenta o mapa e a navegação do Google Maps; não precisas de inserir coordenadas.</p></div>
      {permissions.create || venueEditing ? <form onSubmit={saveVenue} className="grid gap-3 md:grid-cols-2">
        {clubs.length > 0 && <label className="grid gap-1 text-sm">Clube responsável<select className="rounded border p-2" required value={venueForm.clubId} onChange={e => setVenueForm({ ...venueForm, clubId: e.target.value })}><option value="">Selecionar clube</option>{clubs.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
        <label className="grid gap-1 text-sm">Clube adversário (opcional)<select className="rounded border p-2" value={venueForm.opponentClubId} onChange={e => setVenueForm({ ...venueForm, opponentClubId: e.target.value, isDefault: e.target.value ? venueForm.isDefault : false })}><option value="">Recinto do nosso clube</option>{opponentClubs.filter(c => (!venueForm.clubId || c.clubId === venueForm.clubId) && (c.isActive || c.id === venueForm.opponentClubId)).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label className="grid gap-1 text-sm">Nome do recinto<input className="rounded border p-2" required maxLength={160} value={venueForm.name} onChange={e => setVenueForm({ ...venueForm, name: e.target.value })} /></label>
        <label className="grid gap-1 text-sm md:col-span-2">Morada completa<input className="rounded border p-2" required maxLength={300} placeholder="Rua, código postal, localidade" value={venueForm.address} onChange={e => setVenueForm({ ...venueForm, address: e.target.value })} /></label>
        {venueForm.opponentClubId && <label className="flex items-center gap-2 text-sm md:col-span-2"><input type="checkbox" checked={venueForm.isDefault} onChange={e => setVenueForm({ ...venueForm, isDefault: e.target.checked })} /> Recinto predefinido para este adversário</label>}
        <label className="grid gap-1 text-sm md:col-span-2">Notas / instruções<textarea className="rounded border p-2" rows={2} maxLength={3000} value={venueForm.notes} onChange={e => setVenueForm({ ...venueForm, notes: e.target.value })} /></label>
        {venueForm.address.trim() && <div className="space-y-2 md:col-span-2"><iframe title="Pré-visualização do recinto no Google Maps" className="h-56 w-full rounded-lg border" loading="lazy" referrerPolicy="no-referrer-when-downgrade" src={'https://www.google.com/maps?q=' + encodeURIComponent(venueForm.address) + '&output=embed'} /><a className="text-sm underline" href={'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(venueForm.address)} target="_blank" rel="noreferrer">Ver rota no Google Maps</a></div>}
        <div className="flex flex-wrap gap-2 md:col-span-2"><button className="rounded bg-slate-900 px-4 py-2 text-white" disabled={busy}>{venueEditing ? 'Guardar recinto' : 'Criar recinto'}</button>{venueEditing && <button type="button" className="rounded border px-4 py-2" onClick={() => { setVenueEditing(null); setVenueForm(emptyVenue); }}>Cancelar</button>}</div>
      </form> : null}
      <div className="grid gap-3 md:grid-cols-2">{venues.map(venue => <article key={venue.id} className="space-y-2 rounded-lg border p-3"><div className="flex items-start justify-between gap-2"><div><h3 className="font-semibold">{venue.name}{venue.isDefault ? ' · Predefinido' : ''}</h3><p className="text-sm text-slate-600">{venue.opponentClub?.name || 'Recinto do nosso clube'} · {venue.address || 'Sem morada'} · {venue._count.matches} jogo(s)</p></div><div className="flex gap-2">{permissions.update && <button className="text-sm underline" onClick={() => { setVenueEditing(venue.id); setVenueForm({ name: venue.name, address: venue.address || '', latitude: venue.latitude == null ? '' : String(venue.latitude), longitude: venue.longitude == null ? '' : String(venue.longitude), notes: venue.notes || '', clubId: venue.clubId, opponentClubId: venue.opponentClubId || '', isDefault: venue.isDefault }); }}>Editar</button>}{permissions.delete && <button className="text-sm underline" onClick={() => { if (window.confirm('Eliminar este recinto? Só é possível sem jogos associados.')) void send('/api/venues', 'DELETE', { id: venue.id }); }}>Eliminar</button>}</div></div>
          {venue.address && <><iframe title={'Mapa de ' + venue.name} className="h-48 w-full rounded-lg border" loading="lazy" referrerPolicy="no-referrer-when-downgrade" src={'https://www.google.com/maps?q=' + encodeURIComponent(venue.address) + '&output=embed'} /><a className="text-sm underline" href={'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(venue.address)} target="_blank" rel="noreferrer">Navegar para este recinto no Google Maps</a></>}
          {venue.notes && <p className="text-sm">{venue.notes}</p>}
        </article>)}</div>
      {!venues.length && <p className="text-sm text-slate-600">Ainda não existem recintos registados.</p>}
    </section>
  </main>;
}
