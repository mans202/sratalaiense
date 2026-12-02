'use client';

import { useEffect, useMemo, useState, type DragEvent, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import './strategy.css';
import { extractTacticalStrategyDrawings } from '../../../lib/tactical-drawing';

type Team = { id: string; name: string; season: string; clubId: string | null; clubName: string };
type Athlete = { id: string; name: string; jerseyNumber: number | null; isActive?: boolean; memberships: { teamId: string; team?: { id: string; name: string; season: string; clubId: string | null } }[]; historical?: boolean };
type Player = { athleteId: string; calledUp: boolean; starter: boolean; played: boolean; minutes: number; goals: number; ownGoals: number; assists: number; rating: number | null; notes: string | null; sourceTeamId?: string | null; sourceTeam?: { id: string; name: string; season: string; clubId: string | null } | null; athlete?: { id: string; name: string; jerseyNumber: number | null } };
type PrincipleKey = 'offensiveOrganization' | 'defensiveTransition' | 'defensiveOrganization' | 'offensiveTransition' | 'offensiveSetPieces' | 'defensiveSetPieces';
type Principle = { description: string; coachingPoints: string; drawing?: Record<string, unknown> };
type Model = { id: string; clubId: string; name: string; season: string | null; principles: Record<PrincipleKey, Principle> };
type Position = { athleteId: string; x: number; y: number };
type Drawing = { kind: 'arrow' | 'line'; x1: number; y1: number; x2: number; y2: number; label: string };
type Strategy = { tacticalGameModelId: string | null; formation: string; notes: string; principles: Record<PrincipleKey, string>; calledUpAthleteIds: string[]; startingAthleteIds: string[]; positions: Position[]; drawings: Drawing[] };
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
const blankStrategy = (): Strategy => ({ tacticalGameModelId: null, formation: '4-3-3', notes: '', principles: blankPrinciples(), calledUpAthleteIds: [], startingAthleteIds: [], positions: [], drawings: [] });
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
  const [drawingMode, setDrawingMode] = useState(false);
  const [pendingStart, setPendingStart] = useState<{ x: number; y: number } | null>(null);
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
        byId.set(player.athlete.id, { ...player.athlete, isActive: false, historical: true, memberships: player.sourceTeamId ? [{ teamId: player.sourceTeamId, team: player.sourceTeam || undefined }] : [] });
      }
    }
    return [...byId.values()];
  }, [athletes, current?.teamId, current?.players, currentTeam?.clubId]);
  const selectedModel = models.find(model => model.id === strategy.tacticalGameModelId) || null;
  const availableModels = models.filter(model => !!currentTeam?.clubId && model.clubId === currentTeam.clubId);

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
          setStrategy(first.strategy || blankStrategy());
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
    setStrategy(next?.strategy || blankStrategy());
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
    const athleteId = event.dataTransfer.getData('text/athlete-id');
    if (!athleteId || !calledUp.includes(athleteId)) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.round(((event.clientX - rect.left) / rect.width) * 100);
    const y = Math.round(((event.clientY - rect.top) / rect.height) * 100);
    setStrategy(current => ({ ...current, positions: [...current.positions.filter(item => item.athleteId !== athleteId), { athleteId, x: Math.min(100, Math.max(0, x)), y: Math.min(100, Math.max(0, y)) }] }));
    setSelectedAthlete(athleteId);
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
    const lines = [1, ...formation.split('-').map(Number)];
    const startersInRoster = roster.filter(athlete => starters.includes(athlete.id)).slice(0, 11);
    const yRows = lines.map((_, index) => 92 - (index * (74 / Math.max(1, lines.length - 1))));
    let cursor = 0;
    const positions: Position[] = [];
    lines.forEach((count, rowIndex) => {
      for (let slot = 0; slot < count && cursor < startersInRoster.length; slot += 1) {
        positions.push({ athleteId: startersInRoster[cursor].id, x: Math.round(((slot + 1) / (count + 1)) * 100), y: Math.round(yRows[rowIndex]) });
        cursor += 1;
      }
    });
    setStrategy(current => ({ ...current, formation, positions: [...current.positions.filter(position => !starters.includes(position.athleteId)), ...positions] }));
    setMessage(startersInRoster.length ? 'Sistema aplicado aos titulares. Ajusta as posições no campo e guarda.' : 'Sistema tático selecionado. Marca os titulares para aplicar automaticamente as posições.');
  }
  function positionFor(id: string, index: number): Position {
    return strategy.positions.find(item => item.athleteId === id) || { athleteId: id, x: 50, y: Math.min(92, 12 + index * 7) };
  }
  async function save() {
    if (!current) return;
    if (starters.some(id => !calledUp.includes(id))) { setError('Todos os titulares têm de estar convocados.'); return; }
    if (calledUp.length > 30) { setError('A convocatória não pode exceder 30 atletas.'); return; }
    const strategyToSave = { ...strategy, calledUpAthleteIds: calledUp, startingAthleteIds: starters };
    setBusy(true); setError(''); setMessage('');
    try {
      const strategyResponse = await fetch('/api/matches', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: current.id, action: 'strategy', strategy: strategyToSave }),
      });
      const strategyData = await readJson(strategyResponse);
      if (!strategyResponse.ok) throw new Error(errorText(strategyData, 'Não foi possível guardar a estratégia.'));
      for (const athlete of roster) {
        const previous = current.players.find(player => player.athleteId === athlete.id);
        const isCalled = calledUp.includes(athlete.id);
        const isStarter = starters.includes(athlete.id);
        if ((previous?.calledUp || false) === isCalled && (previous?.starter || false) === isStarter) continue;
        const playerResponse = await fetch('/api/matches', {
          method: 'PATCH', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: current.id, action: 'player', athleteId: athlete.id, sourceTeamId: previous?.sourceTeamId || athlete.memberships.find(item => item.teamId !== current.teamId)?.teamId || current.teamId, calledUp: isCalled, played: previous?.played || false, starter: isStarter, minutes: previous?.minutes || 0, goals: previous?.goals || 0, ownGoals: previous?.ownGoals || 0, assists: previous?.assists || 0, rating: previous?.rating ?? null, notes: previous?.notes || '' }),
        });
        const playerData = await readJson(playerResponse);
        if (!playerResponse.ok) throw new Error(errorText(playerData, 'A estratégia foi guardada, mas houve um erro ao atualizar a convocatória.'));
      }
      setMatches(currentRows => currentRows.map(item => item.id === current.id ? { ...item, strategy: strategyToSave, players: roster.map(athlete => {
        const previous = current.players.find(player => player.athleteId === athlete.id);
        return { athleteId: athlete.id, calledUp: calledUp.includes(athlete.id), starter: previous?.starter || false, played: previous?.played || false, minutes: previous?.minutes || 0, goals: previous?.goals || 0, ownGoals: previous?.ownGoals || 0, assists: previous?.assists || 0, rating: previous?.rating ?? null, notes: previous?.notes || null, sourceTeamId: previous?.sourceTeamId || athlete.memberships.find(item => item.teamId !== current.teamId)?.teamId || current.teamId, athlete: { id: athlete.id, name: athlete.name, jerseyNumber: athlete.jerseyNumber } };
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
        <label>Sistema tático<select value={strategy.formation} onChange={event => setStrategy(current => ({ ...current, formation: event.target.value }))}>{['4-3-3','4-4-2','4-2-3-1','3-5-2','3-4-3','4-1-4-1','5-3-2'].map(value => <option key={value}>{value}</option>)}</select></label>
        <button type="button" className="strategy-apply-formation" onClick={() => applyFormation(strategy.formation)}>Aplicar aos titulares</button>
      </section>
      {current?.status === 'COMPLETED' && <p className="strategy-warning" role="status">Este jogo já terminou. A estratégia está disponível apenas para consulta nesta fase.</p>}
      <div className="strategy-layout">
        <section className="strategy-panel">
          <div className="strategy-heading"><div><span>QUADRO TÁTICO</span><h2>{current?.team.name} · {current?.opponent}</h2></div><small>Arrasta os atletas para ajustar posições. Usa as setas do teclado para afinar.</small></div>
          <div className="strategy-drawing-tools">
            <button type="button" className={drawingMode ? 'is-active' : ''} onClick={() => { setDrawingMode(value => !value); setPendingStart(null); setMessage(drawingMode ? 'Modo de desenho terminado.' : 'Toca no campo para marcar o início e o destino da seta.'); }}>{drawingMode ? 'Cancelar seta' : 'Adicionar seta tática'}</button>
            <button type="button" className="strategy-clear-drawings" disabled={!strategy.drawings.length} onClick={clearDrawings}>Limpar desenhos</button>
          </div>
          <div className="strategy-pitch" style={{ touchAction: drawingMode ? 'none' : 'pan-y', cursor: drawingMode ? 'crosshair' : 'default' }} onPointerDown={drawOnField} onDragOver={event => event.preventDefault()} onDrop={dropPlayer} aria-label="Campo tático. Arrasta os atletas convocados ou desenha setas táticas com dois toques.">
            <div className="pitch-halfway"/><div className="pitch-circle"/><div className="pitch-box pitch-box-top"/><div className="pitch-box pitch-box-bottom"/>
            <svg className="strategy-drawing-layer" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              <defs><marker id="strategy-arrowhead" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto"><path d="M0 0 L5 2.5 L0 5 Z" fill="#fff"/></marker></defs>
              {strategy.drawings.map((drawing, index) => <line key={index} x1={drawing.x1} y1={drawing.y1} x2={drawing.x2} y2={drawing.y2} stroke="#fff" strokeWidth="0.8" strokeDasharray={drawing.kind === 'line' ? '2 1' : undefined} markerEnd={drawing.kind === 'arrow' ? 'url(#strategy-arrowhead)' : undefined}/>)}
              {pendingStart && <circle cx={pendingStart.x} cy={pendingStart.y} r="1.8" fill="#f5b301" stroke="#fff" strokeWidth=".5"/>}
            </svg>
            {roster.filter(athlete => calledUp.includes(athlete.id)).map((athlete, index) => {
              const position = positionFor(athlete.id, index);
              return <button key={athlete.id} type="button" draggable onPointerDown={event => event.stopPropagation()} onDragStart={event => event.dataTransfer.setData('text/athlete-id', athlete.id)} onKeyDown={event => movePlayer(athlete.id, event)} onClick={() => setSelectedAthlete(athlete.id)} className={'strategy-player'+(selectedAthlete === athlete.id ? ' is-selected' : '')+(starters.includes(athlete.id) ? ' is-starter' : '')} style={{ left: position.x + '%', top: position.y + '%' }} aria-label={athlete.name + ', posição ' + position.x + ', ' + position.y + '. Usa as setas para mover.'} title={athlete.name}>{athlete.jerseyNumber ?? index + 1}<span>{athlete.name.split(' ')[0]}</span></button>;
            })}
          </div>
          <p className="strategy-hint">Campo orientado na vertical. Seleciona um atleta e usa as setas ← ↑ → ↓ para ajustar a posição (Shift para movimentos maiores).</p>
          <label className="strategy-notes">Notas para a equipa<textarea rows={3} maxLength={3000} value={strategy.notes} onChange={event => setStrategy(current => ({ ...current, notes: event.target.value }))} placeholder="Instruções gerais, comportamentos-chave e plano de jogo…" /></label>
        </section>
        <section className="strategy-panel">
          <div className="strategy-heading"><div><span>CONVOCATÓRIA</span><h2>Jogadores e titulares</h2></div><small>{calledUp.length} convocados · {starters.length} titulares</small></div>
          <div className="strategy-roster">{roster.map(athlete => <div className="strategy-roster-row" key={athlete.id}>
            <label><input type="checkbox" checked={calledUp.includes(athlete.id)} onChange={() => toggleCallup(athlete.id)} /> <strong>{athlete.jerseyNumber != null ? '#' + athlete.jerseyNumber + ' · ' : ''}{athlete.name}</strong>{athlete.memberships.find(item => item.teamId !== current?.teamId)?.team?.name && <small> · {athlete.memberships.find(item => item.teamId !== current?.teamId)?.team?.name} ({athlete.memberships.find(item => item.teamId !== current?.teamId)?.team?.season})</small>}</label>
            <label className="strategy-starter"><input type="checkbox" disabled={!calledUp.includes(athlete.id)} checked={starters.includes(athlete.id)} onChange={event => setStarters(current => event.target.checked ? [...current, athlete.id] : current.filter(id => id !== athlete.id))}/> Titular</label>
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
