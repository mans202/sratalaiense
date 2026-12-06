'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import Loading from '../loading';
import { readDashboardResponse } from '../../lib/api-response';
import './dashboard.css';

type TeamDashboard = {
  id: string;
  name: string;
  season: string;
  athletes: number | null;
  trainings: { sessions: number; planned: number; completed: number; cancelled: number; recorded: number; attended: number; rate: number | null } | null;
  matches: { total: number; scheduled: number; completed: number; wins: number; draws: number; losses: number; goalsFor: number; goalsAgainst: number; goalDifference: number; winRate: number | null } | null;
  evaluations: { total: number; published: number; drafts: number; average: number | null } | null;
  playerLeaders: { teamId: string; athleteId: string; name: string; fullName?: string; jerseyNumber: number | null; minutes: number; goals: number; assists: number }[];
};
type Dashboard = {
  version: '0.61';
  filters: { selectedSeason: string; selectedTeamId: string; from: string | null; to: string | null };
  availableSeasons: string[];
  availableTeams: { id: string; name: string; season: string }[];
  scope: 'GLOBAL' | 'CLUB' | 'ASSIGNED_TEAMS';
  permissions: { teams: boolean; athletes: boolean; evaluations: boolean; training: boolean; matches: boolean; playerStats: boolean };
  counts: { teams: number | null; athletes: number | null; coaches: number | null; evaluations: number | null; published: number | null; drafts: number | null };
  average: number | null;
  training: TeamDashboard['trainings'];
  attendanceTrend: { month: string; recorded: number; attended: number; rate: number | null }[];
  evaluationTrend: { month: string; evaluations: number; average: number | null }[];
  criterionEvolution: { teamId: string; season: string; criterion: string; evaluations: number; average: number }[];
  matches: TeamDashboard['matches'];
  playerLeaders: TeamDashboard['playerLeaders'];
  teams: TeamDashboard[];
  recent: { id: string; athleteId: string; status: string; date: string }[];
};

function formatMonth(value: string) {
  const [year, month] = value.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString('pt-PT', { month: 'short', year: '2-digit', timeZone: 'UTC' });
}
function metric(value: number | null | undefined, suffix = '') {
  return value === null || value === undefined ? '—' : `${value.toLocaleString('pt-PT')}${suffix}`;
}
function rate(value: number | null | undefined) {
  return value === null || value === undefined ? '—' : `${value.toLocaleString('pt-PT', { maximumFractionDigits: 1 })}%`;
}

export default function DashboardPage() {
  const [season, setSeason] = useState('');
  const [teamId, setTeamId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [data, setData] = useState<Dashboard | null>(null);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);

  const query = useMemo(() => {
    const params = new URLSearchParams();
    if (season) params.set('season', season);
    if (teamId) params.set('teamId', teamId);
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    return params.toString();
  }, [season, teamId, from, to]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);setMessage('');setData(null);
    void (async () => {
      try {
        const r = await fetch('/api/dashboard' + (query ? `?${query}` : ''), { cache: 'no-store', signal: controller.signal });
        const body = await readDashboardResponse<Dashboard>(r);
        setData(body);
      } catch (error) {
        if (!controller.signal.aborted) setMessage(error instanceof Error ? error.message : 'Não foi possível carregar o dashboard.');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();
    return () => controller.abort();
  }, [query]);

  const stats = data ? [
    ...(data.permissions.teams ? [{ label: 'Escalões / equipas', value: metric(data.counts.teams), hint: 'No filtro atual' }] : []),
    ...(data.permissions.athletes ? [{ label: 'Atletas ativos', value: metric(data.counts.athletes), hint: 'Associados às equipas' }] : []),
    ...(data.permissions.teams ? [{ label: 'Treinadores', value: metric(data.counts.coaches), hint: 'Com associação às equipas' }] : []),
    ...(data.permissions.training ? [{ label: 'Treinos concluídos', value: metric(data.training?.completed), hint: `${metric(data.training?.planned)} planeados` }] : []),
    ...(data.permissions.training ? [{ label: 'Assiduidade', value: rate(data.training?.rate), hint: `${metric(data.training?.recorded)} presenças classificadas` }] : []),
    ...(data.permissions.matches ? [{ label: 'Jogos concluídos', value: metric(data.matches?.completed), hint: `${metric(data.matches?.scheduled)} agendados` }] : []),
    ...(data.permissions.evaluations ? [{ label: 'Avaliações publicadas', value: metric(data.counts.published), hint: `${metric(data.counts.drafts)} rascunhos visíveis` }] : []),
    ...(data.permissions.evaluations ? [{ label: 'Média das avaliações', value: data.average === null ? '—' : data.average.toLocaleString('pt-PT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' / 5', hint: 'Critérios publicados' }] : []),
  ] : [];

  return (
    <section className="dashboard-page dashboard-v056">
      <header className="dashboard-heading">
        <div>
          <div className="eyebrow">GESTÃO DESPORTIVA · v0.61</div>
          <h1>Dashboard e relatórios desportivos</h1>
          <p className="muted">{data?.scope === 'GLOBAL' ? 'Visão global dos clubes e equipas autorizados.' : data?.scope === 'ASSIGNED_TEAMS' ? 'Indicadores apenas dos escalões a que estás associado.' : 'Acompanhamento desportivo do clube.'}</p>
        </div>
        <div className="dashboard-actions" aria-label="Exportar relatórios">
          <a className="dashboard-export" href={'/api/dashboard' + (query ? '?' + query + '&' : '?') + 'format=csv'}>Exportar CSV</a>
          <button type="button" className="dashboard-export dashboard-print" onClick={() => window.print()}>Guardar PDF / Imprimir</button>
        </div>
      </header>

      <div className="dashboard-filters" aria-label="Filtros do dashboard">
        <label>Época desportiva
          <select value={season} onChange={(event) => { setSeason(event.target.value); setTeamId(''); }}>
            <option value="">Todas as épocas</option>
            {data?.availableSeasons.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <label>Escalão / equipa
          <select value={teamId} onChange={(event) => setTeamId(event.target.value)}>
            <option value="">Todas as equipas</option>
            {data?.availableTeams.filter((item) => !season || item.season === season).map((item) => <option key={item.id} value={item.id}>{item.name} · {item.season}</option>)}
          </select>
        </label>
        <label>De
          <input type="date" value={from} max={to || undefined} onChange={(event) => setFrom(event.target.value)} />
        </label>
        <label>Até
          <input type="date" value={to} min={from || undefined} onChange={(event) => setTo(event.target.value)} />
        </label>
        <button type="button" className="dashboard-reset" onClick={() => { setSeason(''); setTeamId(''); setFrom(''); setTo(''); }}>Limpar filtros</button>
      </div>

      {loading && <Loading />}
      {message && <p role="alert" className="dashboard-error">{message}</p>}

      {data && !loading && <>
        <div className="dashboard-stats" aria-label="Indicadores principais">
          {stats.map((item) => <article className="dashboard-stat" key={item.label}>
            <span className="dashboard-stat-label">{item.label}</span>
            <strong>{item.value}</strong>
            <span className="dashboard-stat-hint">{item.hint}</span>
          </article>)}
        </div>

        <div className="dashboard-sections dashboard-v056-sections">
          {data.permissions.training && <section className="dashboard-panel" aria-labelledby="attendance-title">
            <div className="dashboard-panel-heading"><h2 id="attendance-title">Evolução da assiduidade</h2><span className="dashboard-panel-meta">Treinos concluídos</span></div>
            {data.attendanceTrend.length ? <div className="dashboard-bars" role="img" aria-label={'Taxa mensal de assiduidade: ' + data.attendanceTrend.map((item) => `${formatMonth(item.month)} ${rate(item.rate)}`).join(', ')}>
              {data.attendanceTrend.map((item) => <div className="dashboard-bar-item" key={item.month}>
                <span className="dashboard-bar-value">{rate(item.rate)}</span>
                <div className="dashboard-bar-track"><span style={{ height: `${Math.max(0, Math.min(100, item.rate ?? 0))}%` }} /></div>
                <span className="dashboard-bar-label">{formatMonth(item.month)}</span>
              </div>)}
            </div> : <p className="muted dashboard-empty">Ainda não existem presenças classificadas neste período.</p>}
          </section>}

          {data.permissions.matches && <section className="dashboard-panel" aria-labelledby="matches-title">
            <div className="dashboard-panel-heading"><h2 id="matches-title">Resultados dos jogos</h2><span className="dashboard-panel-meta">Jogos com resultado completo</span></div>
            {data.matches && data.matches.completed ? <>
              <div className="dashboard-result-grid">
                <div><strong>{data.matches.wins}</strong><span>Vitórias</span></div>
                <div><strong>{data.matches.draws}</strong><span>Empates</span></div>
                <div><strong>{data.matches.losses}</strong><span>Derrotas</span></div>
              </div>
              <div className="dashboard-goals"><span>Golos marcados <strong>{data.matches.goalsFor}</strong></span><span>Golos sofridos <strong>{data.matches.goalsAgainst}</strong></span><span>Diferença <strong>{data.matches.goalDifference > 0 ? '+' : ''}{data.matches.goalDifference}</strong></span></div>
              <p className="dashboard-caption">Taxa de vitória: {rate(data.matches.winRate)}</p>
            </> : <p className="muted dashboard-empty">Ainda não existem resultados completos neste período.</p>}
          </section>}
        </div>

        {data.permissions.evaluations && <section className="dashboard-panel" aria-labelledby="evaluation-trend-title">
          <div className="dashboard-panel-heading"><h2 id="evaluation-trend-title">Evolução das avaliações</h2><span className="dashboard-panel-meta">Média dos critérios publicados · escala 0–5</span></div>
          {data.evaluationTrend.length ? <div className="dashboard-bars" role="img" aria-label={'Média mensal das avaliações: ' + data.evaluationTrend.map((item) => `${formatMonth(item.month)} ${item.average === null ? 'sem dados' : item.average.toLocaleString('pt-PT') + ' em 5'}`).join(', ')}>
            {data.evaluationTrend.map((item) => <div className="dashboard-bar-item" key={item.month}>
              <span className="dashboard-bar-value">{item.average === null ? '—' : item.average.toLocaleString('pt-PT', { maximumFractionDigits: 1 })}</span>
              <div className="dashboard-bar-track"><span style={{ height: `${Math.max(0, Math.min(100, (item.average ?? 0) / 5 * 100))}%` }} /></div>
              <span className="dashboard-bar-label">{formatMonth(item.month)}</span>
            </div>)}
          </div> : <p className="muted dashboard-empty">Ainda não existem avaliações publicadas neste período.</p>}
        </section>}

        {data.permissions.evaluations && <section className="dashboard-panel" aria-labelledby="criterion-evolution-title">
          <div className="dashboard-panel-heading"><h2 id="criterion-evolution-title">Evolução por critério e época</h2><span className="dashboard-panel-meta">Média das avaliações publicadas · escala 0–5</span></div>
          {data.criterionEvolution.length ? <div className="dashboard-table-scroll" role="region" aria-label="Tabela de evolução por critério e época" tabIndex={0}><table className="dashboard-table">
            <thead><tr><th>Época</th><th>Escalão</th><th>Critério</th><th>Média</th><th>Avaliações</th></tr></thead>
            <tbody>{data.criterionEvolution.map(item=><tr key={item.teamId+':'+item.season+':'+item.criterion}>
              <td>{item.season}</td><td>{data.teams.find(team=>team.id===item.teamId)?.name ?? '—'}</td><td>{item.criterion}</td>
              <td>{item.average.toLocaleString('pt-PT',{minimumFractionDigits:1,maximumFractionDigits:2})}/5</td><td>{item.evaluations}</td>
            </tr>)}</tbody>
          </table></div> : <p className="muted dashboard-empty">Ainda não existem avaliações publicadas por critério neste período.</p>}
        </section>}

        {data.permissions.playerStats && <section className="dashboard-panel">
          <div className="dashboard-panel-heading"><h2>Contribuição individual</h2><span className="dashboard-panel-meta">Minutos · golos · assistências</span></div>
          {data.playerLeaders.length ? <div className="dashboard-table-scroll" role="region" aria-label="Tabela de contribuição individual" tabIndex={0}><table className="dashboard-table">
            <thead><tr><th>Atleta</th><th>Minutos</th><th>Golos</th><th>Assistências</th></tr></thead>
            <tbody>{data.playerLeaders.map((item) => <tr key={item.teamId + ':' + item.athleteId}>
              <td>{item.jerseyNumber ? '#' + item.jerseyNumber + ' ' : ''}<span className="dashboard-screen-name">{item.name}</span><span className="dashboard-print-name">{item.fullName||item.name}</span></td><td>{item.minutes}</td><td>{item.goals}</td><td>{item.assists}</td>
            </tr>)}</tbody>
          </table></div> : <p className="muted dashboard-empty">Ainda não existem estatísticas individuais de jogos concluídos.</p>}
        </section>}

        {data.permissions.teams && <section className="dashboard-panel dashboard-team-panel">
          <div className="dashboard-panel-heading"><h2>Comparativo por escalão</h2><span className="dashboard-panel-meta">{data.teams.length} equipa(s)</span></div>
          {data.teams.length ? <div className="dashboard-team-list">
            {data.teams.map((team) => <article className="dashboard-team-row" key={team.id}>
              <div className="dashboard-team-name"><strong>{team.name}</strong><span>{team.season}</span></div>
              {data.permissions.athletes && <div><strong>{metric(team.athletes)}</strong><span>Atletas</span></div>}
              {data.permissions.training && <div><strong>{rate(team.trainings?.rate)}</strong><span>Assiduidade</span></div>}
              {data.permissions.matches && <div><strong>{metric(team.matches?.completed)}</strong><span>Jogos</span></div>}
              {data.permissions.evaluations && <div><strong>{metric(team.evaluations?.published)}</strong><span>Avaliações</span></div>}
              <Link href="/admin/desporto" aria-label={'Abrir gestão desportiva para ' + team.name}>Abrir gestão <span aria-hidden="true">↗</span></Link>
            </article>)}
          </div> : <p className="muted dashboard-empty">Não existem equipas neste âmbito.</p>}
        </section>}

        {data.permissions.evaluations && data.permissions.athletes && <section className="dashboard-panel">
          <div className="dashboard-panel-heading"><h2>Avaliações recentes</h2><Link href="/avaliacoes">Ver avaliações <span aria-hidden="true">↗</span></Link></div>
          {data.recent.length ? <div className="dashboard-table-scroll" role="region" aria-label="Tabela de avaliações recentes" tabIndex={0}><table className="dashboard-table">
            <thead><tr><th>Data</th><th>Estado</th><th>Ação</th></tr></thead>
            <tbody>{data.recent.map((item) => <tr key={item.id}>
              <td>{new Date(item.date).toLocaleDateString('pt-PT')}</td>
              <td><span className={'dashboard-status ' + (item.status === 'PUBLISHED' ? 'published' : 'draft')}>{item.status === 'PUBLISHED' ? 'Publicada' : 'Rascunho'}</span></td>
              <td><Link href={'/historico-atletas?athleteId=' + encodeURIComponent(item.athleteId)}>Ver histórico</Link></td>
            </tr>)}</tbody>
          </table></div> : <p className="muted dashboard-empty">Ainda não existem avaliações neste âmbito.</p>}
        </section>}
      </>}
    </section>
  );
}
