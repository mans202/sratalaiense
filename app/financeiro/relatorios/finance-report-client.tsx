'use client';
import { useEffect, useMemo, useState } from 'react';

type Row = { id: string; athleteName: string; description: string; period: string | null; season: string | null; dueAt: string; amountCents: number; paidCents: number; pendingCents: number; outstandingCents: number; dueCents: number; futureCents: number; overdue: boolean; status: string };
type Report = { totals: { billedCents: number; paidCents: number; pendingCents: number; outstandingCents: number; dueCents: number; futureCents: number; overdueCents: number }; rows: Row[]; truncated: boolean };
const euro = (n: number) => (n / 100).toLocaleString('pt-PT', { style: 'currency', currency: 'EUR' });
const csvCell = (v: string | number) => { const value = String(v); return '"' + (/^[\t\r\n]|^\s*[=+@\-]/.test(value) ? "'" : '') + value.replace(/"/g, '""') + '"'; };

export default function FinanceReportClient() {
  const [data, setData] = useState<Report | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [state, setState] = useState('all');
  const [period, setPeriod] = useState('');
  const [season, setSeason] = useState('');
  useEffect(() => {
    let alive = true;
    fetch('/api/finance/reports', { cache: 'no-store' }).then(async response => {
      const json = await response.json();
      if (!response.ok) throw Error(json.error || 'Não foi possível carregar o relatório.');
      if (alive) setData(json);
    }).catch(e => { if (alive) setError(e instanceof Error ? e.message : 'Erro inesperado.'); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);
  const rows = useMemo(() => (data?.rows || []).filter(r =>
    (!search || (r.athleteName + ' ' + r.description).toLocaleLowerCase('pt-PT').includes(search.toLocaleLowerCase('pt-PT'))) &&
    (!period || r.period === period) &&
    (!season || r.season === season) &&
    (state === 'all' || (state === 'overdue' ? r.overdue : state === 'pending' ? r.pendingCents > 0 : state === 'outstanding' ? r.dueCents > 0 : state === 'future' ? r.futureCents > 0 : r.outstandingCents === 0))
  ), [data, search, state, period, season]);
  const seasons = useMemo(() => Array.from(new Set((data?.rows || []).map(r => r.season).filter((v): v is string => !!v))).sort().reverse(), [data]);
  const filteredTotals = useMemo(() => rows.reduce((t, r) => ({ billedCents: t.billedCents + (r.status === 'CANCELLED' ? 0 : r.amountCents), paidCents: t.paidCents + r.paidCents, pendingCents: t.pendingCents + r.pendingCents, outstandingCents: t.outstandingCents + r.outstandingCents, dueCents: t.dueCents + r.dueCents, futureCents: t.futureCents + r.futureCents, overdueCents: t.overdueCents + (r.overdue ? r.outstandingCents : 0) }), { billedCents: 0, paidCents: 0, pendingCents: 0, outstandingCents: 0, dueCents: 0, futureCents: 0, overdueCents: 0 }), [rows]);
  function exportCsv() {
    const header = ['Atleta','Descrição','Época','Mês','Vencimento','Cobrado EUR','Pago EUR','Pendente validação EUR','Em dívida EUR','Meses futuros EUR','Vencida'];
    const body = rows.map(r => [r.athleteName,r.description,r.season || '',r.period || '',r.dueAt.slice(0,10),r.amountCents / 100,r.paidCents / 100,r.pendingCents / 100,r.dueCents / 100,r.futureCents / 100,r.overdue ? 'Sim' : 'Não'].map(csvCell).join(';'));
    const csv = '\uFEFF' + [header.map(csvCell).join(';'), ...body].join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = 'sra-relatorio-financeiro.csv'; a.click();
    URL.revokeObjectURL(url);
  }
  return <main style={{ maxWidth: 1200, margin: '0 auto', padding: '1rem' }}>
    <h1>Relatórios financeiros</h1>
    <p>Consulta os valores cobrados, recebidos e em dívida por atleta e mensalidade.</p>
    {loading && <p role="status">A carregar relatório…</p>}
    {error && <p role="alert">{error}</p>}
    {data && <>
      <section aria-label="Indicadores financeiros" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12, marginBottom: 20 }}>
        {([['Faturado', filteredTotals.billedCents], ['Recebido', filteredTotals.paidCents], ['Por validar', filteredTotals.pendingCents], ['Em dívida', filteredTotals.dueCents], ['Meses futuros', filteredTotals.futureCents], ['Vencido', filteredTotals.overdueCents]] as const).map(([name, value]) =>
          <div key={name} style={{ padding: 16, border: '1px solid #d1d5db', borderRadius: 12 }}><strong>{name}</strong><p style={{ fontSize: 22, marginBottom: 0 }}>{euro(value)}</p></div>)}
      </section>
      <section aria-label="Filtros financeiros" style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginBottom: 20 }}>
        <label>Atleta ou descrição <input aria-label="Pesquisar atleta ou descrição" value={search} onChange={e => setSearch(e.target.value)} style={{ display: 'block', minHeight: 44 }} /></label>
        <label>Época <select aria-label="Filtrar época" value={season} onChange={e => setSeason(e.target.value)} style={{ display: 'block', minHeight: 44 }}><option value="">Todas</option>{seasons.map(v => <option key={v} value={v}>{v}</option>)}</select></label>
        <label>Mês <input aria-label="Filtrar mês" type="month" value={period} onChange={e => setPeriod(e.target.value)} style={{ display: 'block', minHeight: 44 }} /></label>
        <label>Estado <select aria-label="Filtrar estado" value={state} onChange={e => setState(e.target.value)} style={{ display: 'block', minHeight: 44 }}>
          <option value="all">Todos</option><option value="outstanding">Em dívida</option><option value="overdue">Vencidos</option><option value="pending">Por validar</option><option value="future">Meses futuros</option><option value="paid">Sem dívida</option>
        </select></label>
        <button type="button" onClick={exportCsv} disabled={!rows.length || data.truncated} style={{ minHeight: 44, alignSelf: 'end' }}>Exportar CSV</button>
      </section>
      {data.truncated && <p role="alert">O relatório atingiu o limite de 5000 cobranças. A exportação foi desativada para evitar dados incompletos.</p>}
      <p>{rows.length} cobranças apresentadas</p>
      <div role="region" aria-label="Tabela de cobranças financeiras com deslocamento horizontal" tabIndex={0} style={{ overflowX: 'auto' }}><table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 760 }}>
        <thead><tr>{['Atleta','Descrição','Vencimento','Cobrado','Recebido','Por validar','Em dívida','Meses futuros','Estado'].map(h => <th key={h} scope="col" style={{ padding: 10, textAlign: 'left' }}>{h}</th>)}</tr></thead>
        <tbody>{rows.map(r => <tr key={r.id}>
          <td style={{ padding: 10 }}>{r.athleteName}</td><td style={{ padding: 10 }}>{r.description}</td>
          <td style={{ padding: 10 }}>{new Date(r.dueAt).toLocaleDateString('pt-PT', { timeZone: 'UTC' })}</td>
          <td style={{ padding: 10 }}>{euro(r.amountCents)}</td><td style={{ padding: 10 }}>{euro(r.paidCents)}</td>
          <td style={{ padding: 10 }}>{euro(r.pendingCents)}</td><td style={{ padding: 10 }}>{euro(r.dueCents)}</td><td style={{ padding: 10 }}>{euro(r.futureCents)}</td>
          <td style={{ padding: 10 }}>{r.status === 'CANCELLED' ? 'Anulada' : r.overdue ? 'Vencida' : r.futureCents > 0 ? 'Pendente (mês futuro)' : r.outstandingCents === 0 ? 'Paga' : r.pendingCents > 0 ? 'Por validar' : 'Em dívida'}</td>
        </tr>)}</tbody>
      </table></div>
    </>}
  </main>;
}
