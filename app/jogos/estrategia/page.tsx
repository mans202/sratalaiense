'use client';

import { useEffect, useMemo, useState, type DragEvent, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import './strategy.css';
import { extractTacticalStrategyDrawings } from '../../../lib/tactical-drawing';
import { defaultFormationForTeamFormat, formationsForTeamFormat } from '../../../lib/match-formations';

type Team = { id: string; name: string; season: string; clubId: string | null; clubName: string; gameFormat: 'F5'|'F7'|'F11'|null };
type Athlete = { id: string; name: string; displayName?: string | null; fullName?: string | null; jerseyNumber: number | null; isActive?: boolean; memberships: { teamId: string; team?: { id: string; name: string; season: string; clubId: string | null } }[]; historical?: boolean };
type Player = { athleteId: string; calledUp: boolean; starter: boolean; played: boolean; minutes: number; goals: number; ownGoals: number; assists: number; rating: number | null; notes: string | null; sourceTeamId?: string | null; sourceTeam?: { id: string; name: string; season: string; clubId: string | null } | null; athlete?: { id: string; name: string; displayName?: string | null; fullName?: string | null; jerseyNumber: number | null } };
type PrincipleKey = 'offensiveOrganization' | 'defensiveTransition' | 'defensiveOrganization' | 'offensiveTransition' | 'offensiveSetPieces' | 'defensiveSetPieces';
type Principle = { description: string; coachingPoints: string; drawing?: Record<string, unknown> };
type Model = { id: string; clubId: string; teamId: string | null; name: string; season: string | null; principles: Record<PrincipleKey, Principle> };
type Position = { athleteId: string; x: number; y: number };
type PlayerPosition = { athleteId: string; position: string; manual?: boolean };
type OpponentPosition = { id: string; x: number; y: number };
type Drawing = { kind: 'arrow' | 'line'; x1: number; y1: number; x2: number; y2: number; label: string };
type Strategy = { tacticalGameModelId: string | null; formation: string; notes: string; principles: Record<PrincipleKey, string>; calledUpAthleteIds: string[]; startingAthleteIds: string[]; positions: Position[]; playerPositions?: PlayerPosition[]; opponentPositions?: OpponentPosition[]; drawings: Drawing[] };
type Match = { id: string; teamId: string; opponent: string; kickoff: string; status: string; strategy: Strategy | null; players: Player[]; team: Team };
const definitions: { key: PrincipleKey; label: string }[] = [
  { key: 'offensiveOrganization', label: 'Organização ofensiva' },
  { key: 'defensiveTransition', label: 'Transição defensiva' },
  { key: 'defensiveOrganization', label: 'Organização defensiva' },
  { key: 'offensiveTransition', label: 'Transição ofensiva' },
  { key: 'offensiveSetPieces', label: 'Bolas paradas ofensivas' },
  { key: 'defensiveSetPieces', label: 'Bolas paradas defensivas' },
];
const blankPrinciples = (): Record<PrincipleKey, string> => Object.fromEntries(definitions.map(item => [item.key, ''])) as Record<PrincipleKey, string>;
const blankStrategy = (format: string | null = 'F11'): Strategy => ({ tacticalGameModelId: null, formation: defaultFormationForTeamFormat(format), notes: '', principles: blankPrinciples(), calledUpAthleteIds: [], startingAthleteIds: [], positions: [], playerPositions: [], opponentPositions: [], drawings: [] });
const POSITION_OPTIONS = ['GR','DD','DC','DE','MD','MC','ME','MO','ED','PL','EE','AV'];
function coordinatesForPlayerPosition(athleteId: string, position: string, assignments: PlayerPosition[]): Position | null {
  const layouts: Record<string, { x: number[]; y: number }> = {
    GR: { x: [50], y: 92 },
    DD: { x: [82], y: 74 }, DC: { x: [40, 60], y: 74 }, DE: { x: [18], y: 74 },
    MD: { x: [82], y: 53 }, MC: { x: [30, 50, 70], y: 53 }, ME: { x: [18], y: 53 },
    MO: { x: [50], y: 35 }, ED: { x: [82], y: 35 }, EE: { x: [18], y: 35 },
    PL: { x: [40, 60], y: 18 }, AV: { x: [40, 60], y: 18 },
  };
  const layout = layouts[position];
  if (!layout) return null;
  const peers = assignments.filter(item => item.position === position).map(item => item.athleteId);
  const slot = Math.max(0, peers.indexOf(athleteId));
  return { athleteId, x: layout.x[slot] ?? layout.x[layout.x.length - 1] ?? 50, y: layout.y };
}
function buildFormationPlayerPositions(roster: Athlete[], starterIds: string[], formation: string): PlayerPosition[] {
  const lines = [1, ...formation.split('-').map(Number)];
  const selected = roster.filter(athlete => starterIds.includes(athlete.id)).slice(0, 11);
  let cursor = 0;
  const assignments: PlayerPosition[] = [];
  lines.forEach((count, rowIndex) => {
    for (let slot = 0; slot < count && cursor < selected.length; slot += 1) {
      const position = rowIndex === 0 ? 'GR' : rowIndex === 1 ? (count === 2 ? ['DD','DE'][slot] : count === 3 ? ['DD','DC','DE'][slot] : count === 4 ? ['DD','DC','DC','DE'][slot] : ['DD','DC','DC','DC','DE'][slot]) : rowIndex === lines.length - 1 ? (count === 1 ? 'PL' : count === 2 ? 'PL' : count === 3 ? ['ED','PL','EE'][slot] : ['ED','AV','AV','EE'][slot]) : (count === 2 ? ['MD','ME'][slot] : count === 3 ? ['MC','MC','MC'][slot] : count === 4 ? ['MD','MC','MC','ME'][slot] : ['MD','MC','MC','MC','ME'][slot]);
      assignments.push({ athleteId: selected[cursor].id, position });
      cursor += 1;
    }
  });
  return assignments;
}
function buildFormationPositions(roster: Athlete[], starterIds: string[], formation: string): Position[] {
  const lines = [1, ...formation.split('-').map(Number)];
  const selected = roster.filter(athlete => starterIds.includes(athlete.id)).slice(0, 11);
  const yRows = lines.map((_, index) => 92 - index * (74 / Math.max(1, lines.length - 1)));
  let cursor = 0;
  const positions: Position[] = [];
  lines.forEach((count, rowIndex) => {
    for (let slot = 0; slot < count && cursor < selected.length; slot += 1) {
      positions.push({ athleteId: selected[cursor].id, x: Math.round(((slot + 1) / (count + 1)) * 100), y: Math.round(yRows[rowIndex]) });
      cursor += 1;
    }
  });
  return positions;
}
async function readJson(response: Response): Promise<any> {
  const raw = await response.text();
  try { return JSON.parse(raw); } catch { throw new Error('Resposta inválida do servidor (HTTP ' + response.status + ').'); }
}
function errorText(data: any, fallback: string) { return typeof data?.error === 'string' ? data.error : fallback; }

export default function MatchStrategyPage() {
  const [matches, setMatches] = useState<Match[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [athletes, setAthletes] = useState<Athlete[]>([]);
  const [models, setModels] = useState<Model[]>([]);
  const [matchId, setMatchId] = useState('');
  const [strategy, setStrategy] = useState<Strategy>(blankStrategy);
  const [calledUp, setCalledUp] = useState<string[]>([]);
  const [starters, setStarters] = useState<string[]>([]);
  const [selectedAthlete, setSelectedAthlete] = useState('');
  const [rosterSearch, setRosterSearch] = useState('');
  const [rosterTeamFilter, setRosterTeamFilter] = useState('ALL');
  const [drawingMode, setDrawingMode] = useState(false);
  const [pendingStart, setPendingStart] = useState<{ x: number; y: number } | null>(null);
  const [draggingOpponentId, setDraggingOpponentId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const current = matches.find(match => match.id === matchId) || null;
  const currentTeam = teams.find(team => team.id === current?.teamId) || null;
  const roster = useMemo(() => {
    const clubId = currentTeam?.clubId;
    const rows = athletes.filter(athlete => athlete.isActive !== false && athlete.memberships.some(item => item.teamId === current?.teamId || (!!clubId && item.team?.clubId === clubId)));
    const byId = new Map(rows.map(athlete => [athlete.id, athlete]));
    for (const player of current?.players || []) {
      if (player.calledUp && player.athlete && !byId.has(player.athlete.id)) {
        byId.set(player.athlete.id, { ...player.athlete, displayName: player.athlete.displayName || player.athlete.name, isActive: false, historical: true, memberships: player.sourceTeamId ? [{ teamId: player.sourceTeamId, team: player.sourceTeam || undefined }] : [] });
      }
    }
    return [...byId.values()];
  }, [athletes, current?.teamId, current?.players, currentTeam?.clubId]);
  const selectedModel = models.find(model => model.id === strategy.tacticalGameModelId) || null;
  const athleteLabel = (athlete: Athlete) => athlete.displayName?.trim() || athlete.name;
  const rosterTeams = Array.from(new Map(roster.flatMap(athlete => athlete.memberships.map(item => item.team).filter((team): team is NonNullable<typeof team> => !!team)).map(team => [team.id, team] as const)).values());
  const visibleRoster = roster.filter(athlete => {
    const query = rosterSearch.trim().toLocaleLowerCase('pt-PT');
    const matchesQuery = !query || [athlete.displayName, athlete.name, athlete.fullName, athlete.jerseyNumber == null ? '' : String(athlete.jerseyNumber), ...athlete.memberships.map(item => item.team?.name || '')].some(value => String(value || '').toLocaleLowerCase('pt-PT').includes(query));
    const matchesTeam = rosterTeamFilter === 'ALL' || athlete.memberships.some(item => item.teamId === rosterTeamFilter);
    return matchesQuery && matchesTeam;
  });
  const availableModels = models.filter(model => !!currentTeam?.clubId && model.clubId === currentTeam.clubId && (!model.teamId || model.teamId === currentTeam.id));
  const availableFormations = formationsForTeamFormat(currentTeam?.gameFormat || 'F11');

  function importModelDrawings() {
    if (!selectedModel) return;
    const imported = definitions.flatMap(({ key }) =>
      extractTacticalStrategyDrawings(selectedModel.principles[key]?.drawing),
    );
    if (!imported.length) {
      setMessage('Este modelo ainda não tem desenhos táticos compatíveis para importar.');
      return;
    }
    if (strategy.drawings.length + imported.length > 40) {
      setError('A estratégia já tem desenhos suficientes. Remove alguns antes de importar os do modelo.');
      return;
    }
    setStrategy(current => ({ ...current, drawings: [...current.drawings, ...imported] }));
    setError('');
    setMessage(imported.length + ' desenho(s) importado(s). Os desenhos existentes foram preservados; guarda a estratégia para manter as alterações.');
  }

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true); setError('');
      try {
        const [matchesResponse, modelsResponse] = await Promise.all([
          fetch('/api/matches', { cache: 'no-store' }),
          fetch('/api/admin/game-models', { cache: 'no-store' }),
        ]);
        const [matchData, modelData] = await Promise.all([readJson(matchesResponse), readJson(modelsResponse)]);
        if (!matchesResponse.ok) throw new Error(errorText(matchData, 'Não foi possível carregar os jogos.'));
        if (!modelsResponse.ok) throw new Error(errorText(modelData, 'Não foi possível carregar os modelos de jogo.'));
        if (!active) return;
        const rows = (matchData.matches || []) as Match[];
        setMatches(rows);
        setTeams((matchData.teams || []) as Team[]);
        setAthletes((matchData.athletes || []) as Athlete[]);
        setModels((modelData.models || []) as Model[]);
        const first = rows.find(item => item.status !== 'COMPLETED' && item.status !== 'CANCELLED') || rows[0];
        if (first) {
          setMatchId(first.id);
          setStrategy(first.strategy || blankStrategy(first.team.gameFormat || 'F11'));
          setCalledUp(first.strategy?.calledUpAthleteIds || first.players.filter(player => player.calledUp).map(player => player.athleteId));
          setStarters(first.strategy?.startingAthleteIds || []);
        }
      } catch (cause) { if (active) setError(cause instanceof Error ? cause.message : 'Erro ao carregar a estratégia.'); }
      finally { if (active) setLoading(false); }
    }
    void load();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!current?.teamId) return;
    let active = true;
    void fetch('/api/matches?teamId=' + encodeURIComponent(current.teamId), { cache: 'no-store' })
      .then(async response => {
        const data = await readJson(response);
        if (response.ok && active && Array.isArray(data.athletes)) setAthletes(data.athletes as Athlete[]);
      }).catch(() => undefined);
    return () => { active = false; };
  }, [current?.teamId]);

  function chooseMatch(id: string) {
    const next = matches.find(item => item.id === id);
    setMatchId(id); setError(''); setMessage('');
    setStrategy(next?.strategy || blankStrategy(teams.find(team => team.id === next?.teamId)?.gameFormat || 'F11'));
    setCalledUp(next?.strategy?.calledUpAthleteIds || next?.players.filter(player => player.calledUp).map(player => player.athleteId) || []);
    setStarters(next?.strategy?.startingAthleteIds || []);
    setSelectedAthlete(''); setDrawingMode(false); setPendingStart(null);
  }
  function chooseModel(id: string) {
    const model = models.find(item => item.id === id);
    setStrategy(current => ({
      ...current,
      tacticalGameModelId: id || null,
      principles: model ? Object.fromEntries(definitions.map(item => [item.key, [model.principles[item.key]?.description, model.principles[item.key]?.coachingPoints].filter(Boolean).join('\n\n')])) as Record<PrincipleKey, string> : blankPrinciples(),
    }));
  }
  function toggleCallup(id: string) {
    const next = calledUp.includes(id) ? calledUp.filter(item => item !== id) : [...calledUp, id];
    const nextStarters = starters.filter(item => next.includes(item));
    setCalledUp(next); setStarters(nextStarters);
    setStrategy(current => ({
      ...current,
      calledUpAthleteIds: next,
      startingAthleteIds: nextStarters,
      positions: next.includes(id) ? current.positions : current.positions.filter(position => position.athleteId !== id),
    }));
  }
  function dropPlayer(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.min(100, Math.max(0, Math.round(((event.clientX - rect.left) / rect.width) * 100)));
    const y = Math.min(100, Math.max(0, Math.round(((event.clientY - rect.top) / rect.height) * 100)));
    const opponentId = event.dataTransfer.getData('text/opponent-id');
    if (opponentId) {
      setStrategy(current => ({ ...current, opponentPositions: (current.opponentPositions || []).map(item => item.id === opponentId ? { ...item, x, y } : item) }));
      return;
    }
    const athleteId = event.dataTransfer.getData('text/athlete-id');
    if (!athleteId || !calledUp.includes(athleteId)) return;
    setStrategy(current => ({ ...current, positions: [...current.positions.filter(item => item.athleteId !== athleteId), { athleteId, x, y }] }));
    setSelectedAthlete(athleteId);
  }
  function addOpponent() {
    const currentOpponents = strategy.opponentPositions || [];
    if (currentOpponents.length >= 11) { setMessage('Já estão representados os 11 jogadores adversários.'); return; }
    const index = currentOpponents.length;
    const id = 'opponent-' + Date.now() + '-' + index;
    setStrategy(current => ({ ...current, opponentPositions: [...(current.opponentPositions || []), { id, x: 14 + (index % 4) * 24, y: 13 + Math.floor(index / 4) * 13 }] }));
    setMessage('Jogador adversário adicionado. Arrasta a bola para o posicionar no campo.');
  }
  function startOpponentPointerDrag(id: string, event: ReactPointerEvent<HTMLButtonElement>) {
    if (drawingMode) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    setDraggingOpponentId(id);
  }
  function moveOpponentWithPointer(id: string, event: ReactPointerEvent<HTMLButtonElement>) {
    if (draggingOpponentId !== id || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const pitch = event.currentTarget.closest('.strategy-pitch');
    if (!(pitch instanceof HTMLElement)) return;
    const rect = pitch.getBoundingClientRect();
    const x = Math.min(100, Math.max(0, Math.round(((event.clientX - rect.left) / rect.width) * 100)));
    const y = Math.min(100, Math.max(0, Math.round(((event.clientY - rect.top) / rect.height) * 100)));
    setStrategy(current => ({ ...current, opponentPositions: (current.opponentPositions || []).map(item => item.id === id ? { ...item, x, y } : item) }));
  }
  function endOpponentPointerDrag(id: string, event: ReactPointerEvent<HTMLButtonElement>) {
    if (draggingOpponentId !== id) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    setDraggingOpponentId(null);
  }
  function moveOpponent(id: string, event: KeyboardEvent<HTMLButtonElement>) {
    const delta = event.shiftKey ? 5 : 2;
    const movement: [number, number] | null = event.key === 'ArrowLeft' ? [-delta, 0] : event.key === 'ArrowRight' ? [delta, 0] : event.key === 'ArrowUp' ? [0, -delta] : event.key === 'ArrowDown' ? [0, delta] : null;
    if (!movement) return;
    event.preventDefault();
    setStrategy(current => ({ ...current, opponentPositions: (current.opponentPositions || []).map(item => item.id === id ? { ...item, x: Math.min(100, Math.max(0, item.x + movement![0])), y: Math.min(100, Math.max(0, item.y + movement![1])) } : item) }));
  }
  function setAthleteRole(id: string, role: 'starter' | 'substitute') {
    const nextStarters = role === 'starter' ? [...starters.filter(item => item !== id), id] : starters.filter(item => item !== id);
    setStarters(nextStarters);
    if (role === 'starter') {
      const generated = buildFormationPositions(roster, nextStarters, strategy.formation);
      setStrategy(current => {
        const existing = new Map(current.positions.filter(item => nextStarters.includes(item.athleteId)).map(item => [item.athleteId, item]));
        const generatedPositions = buildFormationPlayerPositions(roster, nextStarters, current.formation);
        const existingPositions = new Map((current.playerPositions || []).filter(item => item.manual).map(item => [item.athleteId, item]));
        return { ...current, startingAthleteIds: nextStarters, positions: [...current.positions.filter(item => !nextStarters.includes(item.athleteId)), ...generated.map(item => existing.get(item.athleteId) || item)], playerPositions: [...(current.playerPositions || []).filter(item => !nextStarters.includes(item.athleteId)), ...generatedPositions.map(item => existingPositions.get(item.athleteId) || item)] };
      });
    } else {
      setStrategy(current => ({ ...current, startingAthleteIds: nextStarters, positions: current.positions.filter(item => item.athleteId !== id), playerPositions: (current.playerPositions || []).filter(item => item.athleteId !== id) }));
    }
  }
  function drawOnField(event: ReactPointerEvent<HTMLDivElement>) {
    if (!drawingMode) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const point = { x: Math.round(((event.clientX - rect.left) / rect.width) * 100), y: Math.round(((event.clientY - rect.top) / rect.height) * 100) };
    const bounded = { x: Math.min(100, Math.max(0, point.x)), y: Math.min(100, Math.max(0, point.y)) };
    if (!pendingStart) {
      setPendingStart(bounded);
      setMessage('Ponto inicial definido. Toca no destino para concluir a seta.');
      return;
    }
    setStrategy(current => ({ ...current, drawings: [...current.drawings, { kind: 'arrow', x1: pendingStart.x, y1: pendingStart.y, x2: bounded.x, y2: bounded.y, label: '' }] }));
    setPendingStart(null); setDrawingMode(false); setMessage('Seta tática adicionada. Guarda a estratégia para a manter.');
  }
  function clearDrawings() {
    setStrategy(current => ({ ...current, drawings: [] }));
    setPendingStart(null); setDrawingMode(false);
  }
  function movePlayer(id: string, event: KeyboardEvent<HTMLButtonElement>) {
    const delta = event.shiftKey ? 5 : 2;
    const movement: [number, number] | null = event.key === 'ArrowLeft' ? [-delta, 0] : event.key === 'ArrowRight' ? [delta, 0] : event.key === 'ArrowUp' ? [0, -delta] : event.key === 'ArrowDown' ? [0, delta] : null;
    if (!movement) return;
    event.preventDefault();
    const existing = strategy.positions.find(item => item.athleteId === id) || { athleteId: id, x: 50, y: 75 };
    const x = Math.min(100, Math.max(0, existing.x + movement[0]));
    const y = Math.min(100, Math.max(0, existing.y + movement[1]));
    setStrategy(current => ({ ...current, positions: [...current.positions.filter(item => item.athleteId !== id), { athleteId: id, x, y }] }));
    setSelectedAthlete(id);
  }
  function applyFormation(formation: string) {
    setStrategy(current => {
      // The strategy is the persisted source of truth for starters. Reading it
      // inside the updater avoids using a stale React state closure when a role
      // change and a formation change happen in quick succession.
      const activeStarters = current.startingAthleteIds?.length ? current.startingAthleteIds : starters;
      const generated = buildFormationPositions(roster, activeStarters, formation);
      const existing = new Map(current.positions.filter(position => activeStarters.includes(position.athleteId)).map(position => [position.athleteId, position]));
      const generatedPlayerPositions = buildFormationPlayerPositions(roster, activeStarters, formation);
      const existingPlayerPositions = new Map((current.playerPositions || []).filter(item => item.manual).map(item => [item.athleteId, item]));
      return {
        ...current,
        formation,
        positions: [...current.positions.filter(position => !activeStarters.includes(position.athleteId)), ...generated.map(position => existing.get(position.athleteId) || position)],
        playerPositions: [...(current.playerPositions || []).filter(item => !activeStarters.includes(item.athleteId)), ...generatedPlayerPositions.map(item => existingPlayerPositions.get(item.athleteId) || item)],
      };
    });
    setMessage('Sistema tático atualizado. As posições escolhidas manualmente foram preservadas.');
  }
  function positionFor(id: string, index: number): Position {
    return strategy.positions.find(item => item.athleteId === id) || { athleteId: id, x: 50, y: Math.min(92, 12 + index * 7) };
  }
  function athletePositionLabel(id: string) { return (strategy.playerPositions || []).find(item => item.athleteId === id)?.position || buildFormationPlayerPositions(roster, starters, strategy.formation).find(item => item.athleteId === id)?.position || '—'; }
  function setAthletePosition(id: string, position: string) {
    setStrategy(current => {
      const playerPositions = [...(current.playerPositions || []).filter(item => item.athleteId !== id), ...(position ? [{ athleteId: id, position, manual: true }] : [])];
      if (!current.startingAthleteIds.includes(id) || !position) return { ...current, playerPositions };
      const coordinates = coordinatesForPlayerPosition(id, position, playerPositions);
      return { ...current, playerPositions, positions: coordinates ? [...current.positions.filter(item => item.athleteId !== id), coordinates] : current.positions };
    });
  }
  async function save() {
    if (!current) return;
    if (starters.some(id => !calledUp.includes(id))) { setError('Todos os titulares têm de estar convocados.'); return; }
    if (calledUp.length > 30) { setError('A convocatória não pode exceder 30 atletas.'); return; }
    const strategyToSave = { ...strategy, calledUpAthleteIds: calledUp, startingAthleteIds: starters, opponentPositions: strategy.opponentPositions || [] };
    const sourceTeamIds = Object.fromEntries(roster.map(athlete => {
      const previous = current.players.find(player => player.athleteId === athlete.id);
      return [athlete.id, previous?.sourceTeamId || athlete.memberships.find(item => item.teamId === current.teamId)?.teamId || athlete.memberships[0]?.teamId || current.teamId];
    }));
    setBusy(true); setError(''); setMessage('');
    try {
      const response = await fetch('/api/matches', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: current.id, action: 'strategy', strategy: strategyToSave, sourceTeamIds }),
      });
      const data = await readJson(response);
      if (!response.ok) throw new Error(errorText(data, 'Não foi possível guardar a estratégia e a convocatória.'));
      setMatches(currentRows => currentRows.map(item => item.id === current.id ? { ...item, strategy: strategyToSave, players: roster.map(athlete => {
        const previous = current.players.find(player => player.athleteId === athlete.id);
        return { athleteId: athlete.id, calledUp: calledUp.includes(athlete.id), starter: starters.includes(athlete.id), played: previous?.played || false, minutes: previous?.minutes || 0, goals: previous?.goals || 0, ownGoals: previous?.ownGoals || 0, assists: previous?.assists || 0, rating: previous?.rating ?? null, notes: previous?.notes || null, sourceTeamId: sourceTeamIds[athlete.id], athlete: { id: athlete.id, name: athlete.name, jerseyNumber: athlete.jerseyNumber } };
      }) } : item));
      setMessage('Estratégia, posicionamentos e convocatória guardados.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Erro ao guardar.'); }
    finally { setBusy(false); }
  }

  return <main className="match-strategy-page">
    <header className="match-strategy-hero"><div><span>PREPARAÇÃO DE JOGO</span><h1>Estratégia de jogo</h1><p>Importa o Modelo de Jogo, prepara os princípios e organiza a equipa no quadro tático.</p></div><a href="/jogos">Voltar aos jogos</a></header>
    {loading && <p role="status">A carregar jogos e modelos…</p>}
    {error && <p className="strategy-error" role="alert">{error}</p>}
    {message && <p className="strategy-success" role="status">{message}</p>}
    {!loading && !error && !matches.length && <section className="strategy-panel"><h2>Sem jogos disponíveis</h2><p>Cria primeiro um jogo em Jogos e resultados para poderes preparar a estratégia.</p><a className="strategy-button" href="/jogos">Criar jogo</a></section>}
    {!!matches.length && <>
      <section className="strategy-panel strategy-toolbar">
        <label>Jogo<select value={matchId} onChange={event => chooseMatch(event.target.value)}>{matches.map(match => <option key={match.id} value={match.id}>{match.team.name} · {match.opponent} · {new Date(match.kickoff).toLocaleDateString('pt-PT')}</option>)}</select></label>
        <label>Modelo de Jogo<select value={strategy.tacticalGameModelId || ''} onChange={event => chooseModel(event.target.value)}><option value="">Sem modelo associado</option>{availableModels.map(model => <option key={model.id} value={model.id}>{model.name}{model.season ? ' · ' + model.season : ''}</option>)}</select></label>
        <button type="button" className="strategy-apply-formation" disabled={!selectedModel} onClick={importModelDrawings}>Importar desenhos do modelo</button>
        <label>Sistema tático · {currentTeam?.gameFormat === 'F5' ? 'Futebol 5' : currentTeam?.gameFormat === 'F7' ? 'Futebol 7' : 'Futebol 11'}<select value={availableFormations.includes(strategy.formation) ? strategy.formation : defaultFormationForTeamFormat(currentTeam?.gameFormat || 'F11')} onChange={event => applyFormation(event.target.value)}>{availableFormations.map(value => <option key={value}>{value}</option>)}</select></label>
        <button type="button" className="strategy-apply-formation" onClick={() => applyFormation(strategy.formation)}>Reaplicar sistema</button>
      </section>
      {current?.status === 'COMPLETED' && <p className="strategy-warning" role="status">Este jogo já terminou. A estratégia está disponível apenas para consulta nesta fase.</p>}
      <div className="strategy-layout">
        <section className="strategy-panel">
          <div className="strategy-heading"><div><span>QUADRO TÁTICO</span><h2>{current?.team.name} · {current?.opponent}</h2></div><small>Arrasta os atletas para ajustar posições. Usa as setas do teclado para afinar.</small></div>
          <div className="strategy-drawing-tools">
            <button type="button" className={drawingMode ? 'is-active' : ''} onClick={() => { setDrawingMode(value => !value); setPendingStart(null); setMessage(drawingMode ? 'Modo de desenho terminado.' : 'Toca no campo para marcar o início e o destino da seta.'); }}>{drawingMode ? 'Cancelar seta' : 'Adicionar seta tática'}</button>
            <button type="button" className="strategy-clear-drawings" disabled={!strategy.drawings.length} onClick={clearDrawings}>Limpar desenhos</button>
            <button type="button" onClick={addOpponent} disabled={(strategy.opponentPositions || []).length >= 11}>Adicionar adversário</button>
            <button type="button" className="strategy-clear-drawings" disabled={!(strategy.opponentPositions || []).length} onClick={() => setStrategy(current => ({ ...current, opponentPositions: [] }))}>Limpar adversários</button>
          </div>
          <div className="strategy-board"><div className="strategy-pitch" style={{ touchAction: drawingMode ? 'none' : 'pan-y', cursor: drawingMode ? 'crosshair' : 'default' }} onPointerDown={drawOnField} onDragOver={event => event.preventDefault()} onDrop={dropPlayer} aria-label="Campo tático. Arrasta os atletas convocados ou desenha setas táticas com dois toques.">
            <div className="pitch-halfway"/><div className="pitch-circle"/><div className="pitch-box pitch-box-top"/><div className="pitch-box pitch-box-bottom"/>
            <svg className="strategy-drawing-layer" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              <defs><marker id="strategy-arrowhead" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto"><path d="M0 0 L5 2.5 L0 5 Z" fill="#fff"/></marker></defs>
              {strategy.drawings.map((drawing, index) => <line key={index} x1={drawing.x1} y1={drawing.y1} x2={drawing.x2} y2={drawing.y2} stroke="#fff" strokeWidth="0.8" strokeDasharray={drawing.kind === 'line' ? '2 1' : undefined} markerEnd={drawing.kind === 'arrow' ? 'url(#strategy-arrowhead)' : undefined}/>)}
              {pendingStart && <circle cx={pendingStart.x} cy={pendingStart.y} r="1.8" fill="#f5b301" stroke="#fff" strokeWidth=".5"/>}
            </svg>
            {(strategy.opponentPositions || []).map((opponent, index) => <button key={opponent.id} type="button" draggable={false} onPointerDown={event => startOpponentPointerDrag(opponent.id, event)} onPointerMove={event => moveOpponentWithPointer(opponent.id, event)} onPointerUp={event => endOpponentPointerDrag(opponent.id, event)} onPointerCancel={event => endOpponentPointerDrag(opponent.id, event)} onKeyDown={event => moveOpponent(opponent.id, event)} className="strategy-opponent" style={{ left: opponent.x + '%', top: opponent.y + '%', touchAction: 'none', cursor: draggingOpponentId === opponent.id ? 'grabbing' : 'grab' }} aria-label={'Adversário ' + (index + 1) + ', posição ' + opponent.x + ', ' + opponent.y + '. Usa as setas para mover.'} title={'Adversário ' + (index + 1)}>⚽<span>ADV {index + 1}</span></button>)}
            {roster.filter(athlete => calledUp.includes(athlete.id) && starters.includes(athlete.id)).map((athlete, index) => {
              const position = positionFor(athlete.id, index);
              return <button key={athlete.id} type="button" draggable onPointerDown={event => event.stopPropagation()} onDragStart={event => event.dataTransfer.setData('text/athlete-id', athlete.id)} onKeyDown={event => movePlayer(athlete.id, event)} onClick={() => setSelectedAthlete(athlete.id)} className={'strategy-player'+(selectedAthlete === athlete.id ? ' is-selected' : '')+(starters.includes(athlete.id) ? ' is-starter' : '')} style={{ left: position.x + '%', top: position.y + '%' }} aria-label={athlete.name + ', posição ' + position.x + ', ' + position.y + '. Usa as setas para mover.'} title={athlete.name}>{athletePositionLabel(athlete.id)}<span>{athleteLabel(athlete).split(' ')[0]}</span></button>;
            })}
          </div><aside className="strategy-bench" aria-label="Suplentes"><strong>Suplentes</strong><small>{calledUp.filter(id => !starters.includes(id)).length} no banco</small>{roster.filter(athlete => calledUp.includes(athlete.id) && !starters.includes(athlete.id)).map(athlete => <button type="button" key={athlete.id} className="strategy-bench-player" onClick={() => setSelectedAthlete(athlete.id)}><strong>{athletePositionLabel(athlete.id)}</strong> {athleteLabel(athlete).split(' ')[0]}</button>)}{!calledUp.some(id => !starters.includes(id)) && <span className="strategy-bench-empty">Sem suplentes</span>}</aside></div>
          <p className="strategy-hint">A posição de cada atleta é apresentada no campo e pode ser escolhida individualmente na convocatória. As escolhas manuais são preservadas ao reaplicar o sistema. Arrasta as bolas para representar os adversários; usa as setas do teclado para afinar.</p>
          <label className="strategy-notes">Notas para a equipa<textarea rows={3} maxLength={3000} value={strategy.notes} onChange={event => setStrategy(current => ({ ...current, notes: event.target.value }))} placeholder="Instruções gerais, comportamentos-chave e plano de jogo…" /></label>
        </section>
        <section className="strategy-panel">
          <div className="strategy-heading"><div><span>CONVOCATÓRIA</span><h2>Jogadores e titulares</h2></div><small>{calledUp.length} convocados · {starters.length} titulares</small></div>
          <div className="strategy-roster-tools"><label>Pesquisar atleta<input type="search" value={rosterSearch} onChange={event => setRosterSearch(event.target.value)} placeholder="Nome, alcunha ou número…" /></label><label>Escalão<select value={rosterTeamFilter} onChange={event => setRosterTeamFilter(event.target.value)}><option value="ALL">Todos os escalões</option>{rosterTeams.map(team => <option key={team.id} value={team.id}>{team.name}</option>)}</select></label><small>{visibleRoster.length} de {roster.length} atletas</small></div><div className="strategy-roster">{visibleRoster.map(athlete => <div className="strategy-roster-row" key={athlete.id}>
            <label><input type="checkbox" checked={calledUp.includes(athlete.id)} onChange={() => toggleCallup(athlete.id)} /> <strong>{athleteLabel(athlete)}</strong>{athlete.memberships.find(item => item.teamId !== current?.teamId)?.team?.name && <small> · {athlete.memberships.find(item => item.teamId !== current?.teamId)?.team?.name} ({athlete.memberships.find(item => item.teamId !== current?.teamId)?.team?.season})</small>}</label>
            {calledUp.includes(athlete.id) && <div className="strategy-player-controls"><label className="strategy-starter">Papel<select aria-label={'Papel de ' + athleteLabel(athlete)} value={starters.includes(athlete.id) ? 'starter' : 'substitute'} onChange={event => setAthleteRole(athlete.id, event.target.value as 'starter' | 'substitute')}><option value="starter">Titular</option><option value="substitute">Suplente</option></select></label><label className="strategy-position-select">Posição<select aria-label={'Posição de ' + athleteLabel(athlete)} value={athletePositionLabel(athlete.id)==='—'?'':athletePositionLabel(athlete.id)} onChange={event => setAthletePosition(athlete.id,event.target.value)}><option value="">Automática</option>{POSITION_OPTIONS.map(position => <option key={position} value={position}>{position}</option>)}</select></label></div>}
          </div>)}</div>
          {!roster.length && <p>Não existem atletas associados a esta equipa.</p>}
        </section>
      </div>
      <section className="strategy-panel">
        <div className="strategy-heading"><div><span>IDENTIDADE TÁTICA</span><h2>Princípios para este jogo</h2></div><small>{selectedModel ? 'Conteúdos importados de ' + selectedModel.name : 'Seleciona um Modelo de Jogo para importar conteúdos.'}</small></div>
        <div className="strategy-principles">{definitions.map(({ key, label }) => <label key={key}>{label}<textarea rows={4} maxLength={3000} value={strategy.principles[key]} onChange={event => setStrategy(current => ({ ...current, principles: { ...current.principles, [key]: event.target.value } }))} placeholder="Comportamentos, tarefas e pontos de atenção para este jogo…"/></label>)}</div>
      </section>
      <footer className="strategy-actions"><button type="button" disabled={busy || loading || current?.status === 'COMPLETED' || current?.status === 'CANCELLED'} onClick={() => void save()}>{busy ? 'A guardar…' : 'Guardar estratégia e convocatória'}</button><span>As notificações aos encarregados de educação são emitidas quando um atleta é convocado pela primeira vez.</span></footer>
    </>}
  </main>;
}
