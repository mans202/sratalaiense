'use client';

import { useEffect, useMemo, useState } from 'react';
import './statistics.css';

type Team = { id: string; clubId: string | null; name: string; season: string };
type Competition = { id: string; clubId: string; name: string; season: string };
type AthleteStat = { id: string; name: string; jerseyNumber: number | null; games: number; starts: number; minutes: number; goals: number; goalsConceded: number; assists: number; averageRating: number | null };
type Summary = { games: number; wins: number; draws: number; losses: number; goalsFor: number; goalsAgainst: number; goalDifference: number; averageGoalsFor: number | null; winRate: number | null };
type MatchResult = { id: string; kickoff: string; opponent: string; isHome: boolean; goalsFor: number; goalsAgainst: number };
async function readJson(response: Response) { const data = await response.json().catch(() => ({})); if (!response.ok) throw new Error(data.error || 'Não foi possível carregar as estatísticas.'); return data; }

export default function StatisticsPage() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [competitions, setCompetitions] = useState<Competition[]>([]);
  const [teamId, setTeamId] = useState('');
  const [seasonFilter, setSeasonFilter] = useState('');
  const [competitionId, setCompetitionId] = useState('');
  const [results, setResults] = useState<MatchResult[]>([]);
  const [stats, setStats] = useState<AthleteStat[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch('/api/matches', { cache: 'no-store' }).then(readJson),
      fetch('/api/competitions', { cache: 'no-store' }).then(readJson).catch(() => ({ competitions: [] })),
    ]).then(([matches, catalog]) => {
      if (!active) return;
      const availableTeams = Array.isArray(matches.teams) ? matches.teams : [];
      setTeams(availableTeams);
      setCompetitions(Array.isArray(catalog.competitions) ? catalog.competitions : []);
      setTeamId(availableTeams[0]?.id || '');
      setSeasonFilter(availableTeams[0]?.season || '');
    }).catch(err => { if (active) setError(err instanceof Error ? err.message : 'Erro ao carregar equipas.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const seasons = useMemo(() => [...new Set(teams.map(team => team.season))].sort((a, b) => b.localeCompare(a)), [teams]);
  const visibleTeams = useMemo(() => teams.filter(team => !seasonFilter || team.season === seasonFilter), [teams, seasonFilter]);
  const selectedTeam = teams.find(team => team.id === teamId);
  const availableCompetitions = useMemo(() => competitions.filter(item => selectedTeam && item.clubId === selectedTeam.clubId && item.season === selectedTeam.season), [competitions, selectedTeam]);

  useEffect(() => {
    let active = true;
    if (!teamId) { setStats([]); setSummary(null); setResults([]); return; }
    const query = new URLSearchParams({ teamId });
    if (competitionId) query.set('competitionId', competitionId);
    setLoading(true);
    fetch('/api/match-stats?' + query.toString(), { cache: 'no-store' }).then(readJson)
      .then(data => { if (active) { setStats(Array.isArray(data.stats) ? data.stats : []); setSummary(data.summary || null); setResults(Array.isArray(data.results) ? data.results : []); setError(''); } })
      .catch(err => { if (active) { setStats([]); setSummary(null); setResults([]); setError(err instanceof Error ? err.message : 'Erro ao carregar estatísticas.'); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [teamId, competitionId]);

  return <main className="statistics-page">
    <header><p>DESEMPENHO DESPORTIVO</p><h1>Estatísticas</h1><p>Resultados da equipa e participação individual ao longo da época.</p></header>
    <section className="statistics-filters">
      <label>Época<select value={seasonFilter} onChange={event => { const nextSeason = event.target.value; const firstTeam = teams.find(team => team.season === nextSeason); setSeasonFilter(nextSeason); setTeamId(firstTeam?.id || ''); setCompetitionId(''); }}><option value="">Todas as épocas</option>{seasons.map(season => <option key={season} value={season}>{season}</option>)}</select></label>
      <label>Escalão / equipa<select value={teamId} onChange={event => { setTeamId(event.target.value); setSeasonFilter(teams.find(team => team.id === event.target.value)?.season || ''); setCompetitionId(''); }}><option value="">Selecionar equipa</option>{visibleTeams.map(team => <option key={team.id} value={team.id}>{team.name} · {team.season}</option>)}</select></label>
      <label>Competição<select value={competitionId} onChange={event => setCompetitionId(event.target.value)} disabled={!selectedTeam}><option value="">Todas as competições</option>{availableCompetitions.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
    </section>
    {error && <p className="statistics-error" role="alert">{error}</p>}
    {loading && <p role="status">A carregar estatísticas…</p>}
    {!loading && !teamId && <p>Não existem equipas disponíveis para consultar.</p>}
    {!loading && teamId && summary && <section className="statistics-summary" aria-label="Resumo de resultados">
      <article><span>Jogos</span><strong>{summary.games}</strong></article>
      <article><span>Vitórias</span><strong>{summary.wins}</strong></article>
      <article><span>Empates</span><strong>{summary.draws}</strong></article>
      <article><span>Derrotas</span><strong>{summary.losses}</strong></article>
      <article><span>Golos marcados</span><strong>{summary.goalsFor}</strong></article>
      <article><span>Golos sofridos</span><strong>{summary.goalsAgainst}</strong></article>
      <article><span>Diferença</span><strong>{summary.goalDifference > 0 ? '+' : ''}{summary.goalDifference}</strong></article>
      <article><span>Taxa de vitória</span><strong>{summary.winRate === null ? '—' : summary.winRate + '%'}</strong></article>
    </section>}
    {!loading && teamId && <section className="statistics-athletes" aria-labelledby="statistics-results-heading"><h2 id="statistics-results-heading">Evolução de resultados</h2>{results.length ? <ol className="statistics-results">{results.map(match => <li key={match.id}><time dateTime={match.kickoff}>{new Date(match.kickoff).toLocaleDateString('pt-PT')}</time><span>{match.isHome ? 'Casa' : 'Fora'} · {match.opponent}</span><strong>{match.goalsFor} – {match.goalsAgainst}</strong><span>{match.goalsFor > match.goalsAgainst ? 'Vitória' : match.goalsFor === match.goalsAgainst ? 'Empate' : 'Derrota'}</span></li>)}</ol> : <p>Ainda não existem resultados concluídos com marcador válido para os filtros selecionados.</p>}</section>}
    {!loading && teamId && <section className="statistics-athletes"><h2>Estatísticas por atleta</h2><div className="statistics-table-wrap"><table><thead><tr><th>Atleta</th><th>Jogos</th><th>Titular</th><th>Minutos</th><th>Média min./jogo</th><th>Golos</th><th>Golos sofridos</th><th>Assist.</th><th>Nota média</th></tr></thead><tbody>
      {stats.map(player => <tr key={player.id}><th scope="row">{player.jerseyNumber ? player.jerseyNumber + ' · ' : ''}{player.name}</th><td>{player.games}</td><td>{player.starts}</td><td>{player.minutes}</td><td>{player.games ? (player.minutes / player.games).toFixed(1) : '—'}</td><td>{player.goals}</td><td>{player.goalsConceded}</td><td>{player.assists}</td><td>{player.averageRating === null ? '—' : player.averageRating.toFixed(1)}</td></tr>)}
      {!stats.length && <tr><td colSpan={9}>Ainda não existem participações registadas para os filtros selecionados.</td></tr>}
    </tbody></table></div></section>}
  </main>;
}
