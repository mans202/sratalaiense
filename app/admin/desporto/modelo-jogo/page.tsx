'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import './game-model.css';

type PrincipleKey = 'offensiveOrganization' | 'defensiveTransition' | 'defensiveOrganization' | 'offensiveTransition' | 'offensiveSetPieces' | 'defensiveSetPieces';
type Principle = { description: string; coachingPoints: string; drawing: Record<string, unknown> };
type Model = { id: string; clubId: string; teamId: string | null; name: string; season: string | null; description: string | null; principles: Record<PrincipleKey, Principle>; updatedAt: string; club?: { id: string; name: string } };
type Club = { id: string; name: string; isActive: boolean };
type Team = { id: string; name: string; season: string; clubId: string | null; gameFormat: 'F5'|'F7'|'F11'|null; clubName: string };
const principleDefinitions: { key: PrincipleKey; label: string }[] = [
  { key: 'offensiveOrganization', label: 'Organização ofensiva' },
  { key: 'defensiveTransition', label: 'Transição defensiva' },
  { key: 'defensiveOrganization', label: 'Organização defensiva' },
  { key: 'offensiveTransition', label: 'Transição ofensiva' },
  { key: 'offensiveSetPieces', label: 'Bolas paradas ofensivas' },
  { key: 'defensiveSetPieces', label: 'Bolas paradas defensivas' },
];
function blankPrinciples(): Record<PrincipleKey, Principle> {
  return Object.fromEntries(principleDefinitions.map(({ key }) => [key, { description: '', coachingPoints: '', drawing: {} }])) as Record<PrincipleKey, Principle>;
}
function emptyModel(): Omit<Model, 'id' | 'clubId' | 'updatedAt'> & { clubId: string } {
  return { clubId: '', teamId: '', name: '', season: '', description: '', principles: blankPrinciples() };
}
export default function GameModelPage() {
  const [models, setModels] = useState<Model[]>([]);
  const selectionInitialized = useRef(false);
  const [clubs, setClubs] = useState<Club[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [draft, setDraft] = useState(emptyModel);
  const [isGlobal, setIsGlobal] = useState(false);
  const [canEdit, setCanEdit] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [drawingText, setDrawingText] = useState<Record<PrincipleKey, string>>(() => Object.fromEntries(principleDefinitions.map(({ key }) => [key, '{}'])) as Record<PrincipleKey, string>);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const response = await fetch('/api/admin/game-models', { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Não foi possível carregar os modelos');
      const rows = (data.models || []) as Model[];
      const teamsResponse = await fetch('/api/admin/teams?mode=options', { cache: 'no-store' });
      const teamsData = await teamsResponse.json();
      if (!teamsResponse.ok) throw new Error(teamsData.error || 'Não foi possível carregar as equipas');
      setTeams((teamsData.teams || []) as Team[]);
      setModels(rows);
      setIsGlobal(data.isGlobal === true);
      setCanEdit(data.canEdit === true);
      if (data.isGlobal === true) {
        const clubsResponse = await fetch('/api/clubs', { cache: 'no-store' });
        const clubsData = await clubsResponse.json();
        if (!clubsResponse.ok) throw new Error(clubsData.error || 'Não foi possível carregar os clubes');
        setClubs(((clubsData.clubs || []) as Club[]).filter(club => club.isActive));
      } else {
        setClubs([]);
      }
      if (!selectionInitialized.current) {
        selectionInitialized.current = true;
        if (rows.length) {
          setSelectedId(rows[0].id);
          setDraft({ ...rows[0], clubId: rows[0].clubId, teamId: rows[0].teamId || '', season: rows[0].season || '', description: rows[0].description || '' });
          setDrawingText(Object.fromEntries(principleDefinitions.map(({ key }) => [key, JSON.stringify(rows[0].principles[key].drawing, null, 2)])) as Record<PrincipleKey, string>);
        }
      }
    } catch (e) { setError(e instanceof Error ? e.message : 'Erro ao carregar'); }
    finally { setLoading(false); }
  }, [selectedId]);
  useEffect(() => { void load(); }, [load]);

  function choose(id: string) {
    setSelectedId(id);
    const row = models.find(model => model.id === id);
    if (row) {
      setDraft({ ...row, teamId: row.teamId || '', season: row.season || '', description: row.description || '' });
      setDrawingText(Object.fromEntries(principleDefinitions.map(({ key }) => [key, JSON.stringify(row.principles[key].drawing, null, 2)])) as Record<PrincipleKey, string>);
    }
  }
  function startNew() {
    setSelectedId('');
    setDraft(emptyModel());
    setDrawingText(Object.fromEntries(principleDefinitions.map(({ key }) => [key, '{}'])) as Record<PrincipleKey, string>);
    setSuccess('Novo modelo: preenche os campos e guarda.');
    setError('');
  }
  function updatePrinciple(key: PrincipleKey, field: keyof Principle, value: string | Record<string, unknown>) {
    setDraft(current => ({ ...current, principles: { ...current.principles, [key]: { ...current.principles[key], [field]: value } } }));
  }
  async function save() {
    const parsedDrawings: Partial<Record<PrincipleKey, Record<string, unknown>>> = {};
    try {
      for (const { key } of principleDefinitions) {
        const parsed: unknown = JSON.parse(drawingText[key] || '{}');
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Cada desenho tático tem de ser um objeto JSON.');
        parsedDrawings[key] = parsed as Record<string, unknown>;
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Corrige o JSON dos desenhos táticos antes de guardar.');
      return;
    }
    setBusy(true); setError(''); setSuccess('');
    try {
      const principles = Object.fromEntries(principleDefinitions.map(({ key }) => [key, { ...draft.principles[key], drawing: parsedDrawings[key]! }])) as Model['principles'];
      const payload = { ...draft, principles, teamId: draft.teamId || null, season: draft.season || null, description: draft.description || null };
      const response = await fetch('/api/admin/game-models', {
        method: selectedId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(selectedId ? { ...payload, id: selectedId } : payload),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Não foi possível guardar o modelo');
      setSuccess('Modelo de jogo guardado com sucesso.');
      await load();
      if (data.model?.id) {
        setSelectedId(data.model.id);
        setDraft({ ...data.model, teamId: data.model.teamId || '', season: data.model.season || '', description: data.model.description || '' });
        setDrawingText(Object.fromEntries(principleDefinitions.map(({ key }) => [key, JSON.stringify(data.model.principles[key].drawing, null, 2)])) as Record<PrincipleKey, string>);
      }
    } catch (e) { setError(e instanceof Error ? e.message : 'Erro ao guardar'); }
    finally { setBusy(false); }
  }
  async function archive() {
    if (!selectedId || !window.confirm('Arquivar este modelo? Deixará de aparecer na biblioteca, mas não será apagado.')) return;
    setBusy(true); setError(''); setSuccess('');
    try {
      const response = await fetch('/api/admin/game-models', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: selectedId, isActive: false }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Não foi possível arquivar');
      setSelectedId(''); setDraft(emptyModel()); setDrawingText(Object.fromEntries(principleDefinitions.map(({ key }) => [key, '{}'])) as Record<PrincipleKey, string>); setSuccess('Modelo arquivado.'); await load();
    } catch (e) { setError(e instanceof Error ? e.message : 'Erro ao arquivar'); }
    finally { setBusy(false); }
  }

  return <main className="game-model-page">
    <header className="game-model-hero">
      <div><span className="game-model-kicker">METODOLOGIA DESPORTIVA</span><h1>Modelo de jogo</h1><p>Cria uma biblioteca de modelos reutilizáveis. Cada modelo reúne os seis princípios, conteúdos de treino e dados dos desenhos táticos.</p></div>
      <div className="game-model-hero-mark" aria-hidden="true">6</div>
    </header>
    <section className="game-model-toolbar" aria-label="Biblioteca de modelos">
      <label>Modelo existente
        <select value={selectedId} onChange={event => choose(event.target.value)}>
          {canEdit && <option value="">Novo modelo</option>}
          {models.map(model => <option key={model.id} value={model.id}>{model.name}{model.season ? ' · ' + model.season : ''}{model.club ? ' · ' + model.club.name : ''}</option>)}
        </select>
      </label>
      {canEdit && <button type="button" onClick={startNew}>Criar modelo</button>}
    </section>
    {loading && <p role="status">A carregar modelos de jogo…</p>}
    {error && <p className="game-model-error" role="alert">{error}</p>}
    {success && <p className="game-model-success" role="status">{success}</p>}
    <section className="game-model-details">
      <div className="game-model-fields">
        <label>Nome do modelo<input disabled={!canEdit} value={draft.name} maxLength={120} onChange={event => setDraft(current => ({ ...current, name: event.target.value }))} placeholder="Ex.: Modelo principal 4-3-3" /></label>
        <label>Época<input disabled={!canEdit} value={draft.season || ''} maxLength={30} onChange={event => setDraft(current => ({ ...current, season: event.target.value }))} placeholder="Ex.: 2026/2027" /></label>
        <label>Equipa a que pertence o modelo<select disabled={!canEdit} required value={draft.teamId || ''} onChange={event => { const team = teams.find(item => item.id === event.target.value); setDraft(current => ({ ...current, teamId: event.target.value, clubId: team?.clubId || current.clubId })); }}><option value="">Seleciona uma equipa</option>{teams.filter(team => !draft.clubId || team.clubId === draft.clubId).map(team => <option key={team.id} value={team.id}>{team.name} · {team.season} · {team.gameFormat ? 'Futebol '+team.gameFormat.slice(1) : 'Formato por definir'} · {team.clubName}</option>)}</select></label>
        {isGlobal && <label>Clube do modelo<select disabled={!canEdit} required value={draft.clubId} onChange={event => setDraft(current => ({ ...current, clubId: event.target.value, teamId: '' }))}><option value="">Seleciona um clube ativo</option>{clubs.map(club => <option key={club.id} value={club.id}>{club.name}</option>)}</select></label>}
        <label className="game-model-description">Descrição<textarea disabled={!canEdit} value={draft.description || ''} maxLength={3000} rows={3} onChange={event => setDraft(current => ({ ...current, description: event.target.value }))} placeholder="Contexto, identidade e objetivos do modelo…" /></label>
      </div>
    </section>
    <div className="game-model-section-heading"><div><span className="game-model-kicker">IDENTIDADE TÁTICA</span><h2>Os seis princípios</h2></div><p>Guarda cada princípio de forma independente para o reutilizar nas estratégias dos jogos.</p></div>
    <section className="game-model-principles">
      {principleDefinitions.map(({ key, label }, index) => <article className="game-model-principle" key={key}>
        <div className="game-model-principle-heading"><span>{String(index + 1).padStart(2, '0')}</span><h3>{label}</h3></div>
        <label>Descrição e comportamentos<textarea disabled={!canEdit} rows={4} maxLength={5000} value={draft.principles[key].description} onChange={event => updatePrinciple(key, 'description', event.target.value)} placeholder="Descreve os comportamentos pretendidos…" /></label>
        <label>Pontos de treino e critérios de sucesso<textarea disabled={!canEdit} rows={3} maxLength={3000} value={draft.principles[key].coachingPoints} onChange={event => updatePrinciple(key, 'coachingPoints', event.target.value)} placeholder="O que observar e corrigir no treino…" /></label>
        <details className="game-model-drawing">
          <summary>Dados do desenho tático (JSON)</summary>
          <textarea disabled={!canEdit} rows={4} value={drawingText[key] ?? JSON.stringify(draft.principles[key].drawing, null, 2)} onChange={event => setDrawingText(current => ({ ...current, [key]: event.target.value }))} aria-label={'Dados do desenho tático: ' + label} />
          <small>Para importar no quadro tático, guarda um objeto com a propriedade drawings, contendo elementos arrow ou line com x1, y1, x2, y2 e label. As coordenadas usam uma escala de 0 a 100.</small>
        </details>
      </article>)}
    </section>
    {canEdit && <footer className="game-model-actions">
      <button type="button" disabled={busy || loading} onClick={save}>{busy ? 'A guardar…' : selectedId ? 'Guardar alterações' : 'Guardar novo modelo'}</button>
      {selectedId && <button type="button" className="game-model-archive" disabled={busy} onClick={archive}>Arquivar modelo</button>}
    </footer>}
    {!canEdit && !loading && <p role="status">Modo de consulta: não tens permissões para alterar modelos de jogo.</p>}
  </main>;
}
