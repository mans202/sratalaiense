'use client';

import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';

type StatementRow = { date: string; reference: string; amountCents: number; duplicate?: boolean; suggestions?: { paymentId: string; athlete: string; description: string; confidence: 'reference' | 'amount' }[] };
type Athlete = { id: string; name: string };
type Payment = { id: string; amountCents: number; paidAt: string; method: string; hasReceipt: boolean; validationStatus: string; rejectionReason?: string | null };
type Charge = { id: string; description: string; amountCents: number; paidCents: number; dueAt: string; status: string; payments: Payment[] };
const euro = (c: number) => (c / 100).toLocaleString('pt-PT', { style: 'currency', currency: 'EUR' });
const statusLabels: Record<string, string> = { OPEN: 'Por pagar', PENDING: 'Pendente', PARTIALLY_PAID: 'Parcialmente paga', PAID: 'Paga', CANCELLED: 'Anulada' };
const validationLabels: Record<string, string> = { CONFIRMED: 'Confirmado', PENDING: 'A aguardar validação', REJECTED: 'Rejeitado' };
const methodLabels: Record<string, string> = { CASH: 'Numerário', BANK_TRANSFER: 'Transferência', MBWAY: 'MB WAY', OTHER: 'Outro' };
const date = (value: string) => new Date(value).toLocaleDateString('pt-PT', { timeZone: 'UTC' });
function cents(value: string): number | null {
  const trimmed = value.trim();
  if (!/^\d{1,7}([,.]\d{1,2})?$/.test(trimmed)) return null;
  const amount = Math.round(Number(trimmed.replace(',', '.')) * 100);
  return amount > 0 && amount <= 100000000 ? amount : null;
}
async function responseJson(response: Response) {
  const raw = await response.text();
  let body: unknown;
  try { body = raw ? JSON.parse(raw) : null; }
  catch { throw Error('O servidor devolveu uma resposta inválida. Tenta novamente.'); }
  if (!response.ok) {
    const message = body && typeof body === 'object' && 'error' in body && typeof body.error === 'string'
      ? body.error : 'O pedido não foi concluído. Tenta novamente.';
    throw Error(message);
  }
  if (!body || typeof body !== 'object') throw Error('O servidor devolveu uma resposta vazia. Tenta novamente.');
  return body as Record<string, any>;
}

export default function FinancePage() {
  const [statementBusy, setStatementBusy] = useState(false);
  const [statement, setStatement] = useState<StatementRow[]>([]);
  const [statementRejected, setStatementRejected] = useState(0);
  const [statementLoading, setStatementLoading] = useState(false);
  const [statementError, setStatementError] = useState('');
  const [role, setRole] = useState('');
  const [athletes, setAthletes] = useState<Athlete[]>([]);
  const [athleteId, setAthleteId] = useState('');
  const [charges, setCharges] = useState<Charge[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [dueAt, setDueAt] = useState('');
  const [period, setPeriod] = useState('');
  const [paymentChargeId, setPaymentChargeId] = useState('');
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('BANK_TRANSFER');
  const [season, setSeason] = useState('2026/2027');
  const [seasonStart, setSeasonStart] = useState('2026-09');
  const [seasonEnd, setSeasonEnd] = useState('2027-06');
  const [guardianChargeId, setGuardianChargeId] = useState('');
  const [guardianAmount, setGuardianAmount] = useState('');
  const [guardianMethod, setGuardianMethod] = useState('BANK_TRANSFER');
  const [guardianFile, setGuardianFile] = useState<File | null>(null);
  const [receiptPaymentId, setReceiptPaymentId] = useState('');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const manager = role === 'ADMIN' || role === 'COORDINATOR' || role === 'ADMINISTRATIVE';

  useEffect(() => {
    let active = true;
    Promise.all([fetch('/api/auth/me'), fetch('/api/finance/athletes')])
      .then(async ([session, listing]) => {
        const me = await responseJson(session);
        const data = await responseJson(listing);
        if (active) {
          setRole(me.user.role);
          setAthletes(data.athletes);
          setAthleteId(data.athletes[0]?.id || '');
          if (!data.athletes.length) setLoading(false);
        }
      })
      .catch(e => { if (active) { setError(e instanceof Error ? e.message : 'Erro de comunicação.'); setLoading(false); } });
    return () => { active = false; };
  }, []);

  async function load(id: string) {
    if (!id) { setCharges([]); setLoading(false); return; }
    setLoading(true);
    try {
      const data = await responseJson(await fetch('/api/finance?athleteId=' + encodeURIComponent(id), { cache: 'no-store' }));
      setCharges(data.charges || []);
    } catch (e) {
      setCharges([]);
      setError(e instanceof Error ? e.message : 'Erro de comunicação.');
    } finally { setLoading(false); }
  }
  useEffect(() => { if (athleteId) void load(athleteId); }, [athleteId]);

  async function createCharge(e: FormEvent) {
    e.preventDefault();
    const amountCents = cents(amount);
    if (!amountCents) { setError('Introduz um valor válido em euros.'); return; }
    setBusy(true); setError(''); setNotice('');
    try {
      await responseJson(await fetch('/api/finance', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID() },
        body: JSON.stringify({ athleteId, description, amountCents, dueAt, ...(period ? { period } : {}) }),
      }));
      setDescription(''); setAmount(''); setDueAt(''); setPeriod('');
      await load(athleteId); setNotice('Cobrança criada com sucesso.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Erro de comunicação.'); }
    finally { setBusy(false); }
  }

  async function activateDueMonths() {
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await responseJson(await fetch('/api/finance/activate-month', { method: 'POST' }));
      await load(athleteId);
      setNotice(result.updated ? `${result.updated} mensalidade(s) passaram a «Por pagar».` : 'Mensalidades atualizadas. Não existem novos meses a ativar.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível atualizar mensalidades.'); }
    finally { setBusy(false); }
  }

  async function createSeason(e: FormEvent) {
    e.preventDefault();
    const amountCents = cents(amount);
    if (!amountCents || !athleteId || !description.trim()) { setError('Preenche descrição e valor mensal.'); return; }
    setBusy(true); setError(''); setNotice('');
    try {
      await responseJson(await fetch('/api/finance/recurrences', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ athleteId, description, amountCents, season, startsOn: seasonStart, endsOn: seasonEnd }),
      }));
      await load(athleteId);
      setNotice('Mensalidades da época criadas.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Erro de comunicação.'); }
    finally { setBusy(false); }
  }

  async function registerPayment(e: FormEvent) {
    e.preventDefault();
    const amountCents = cents(paymentAmount);
    if (!amountCents) { setError('Introduz um pagamento válido.'); return; }
    setBusy(true); setError(''); setNotice('');
    try {
      await responseJson(await fetch('/api/finance/payments', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID() },
        body: JSON.stringify({ chargeId: paymentChargeId, amountCents, method: paymentMethod }),
      }));
      setPaymentAmount(''); setPaymentChargeId('');
      await load(athleteId); setNotice('Pagamento registado com sucesso.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Erro de comunicação.'); }
    finally { setBusy(false); }
  }

  async function submitGuardianPayment(e: FormEvent) {
    e.preventDefault();
    const amountCents = cents(guardianAmount);
    if (!amountCents || !guardianFile || !guardianChargeId) { setError('Preenche o pagamento e anexa o comprovativo.'); return; }
    if (guardianFile.size > 4 * 1024 * 1024) { setError('Ficheiro superior a 4 MB.'); return; }
    setBusy(true); setError(''); setNotice('');
    try {
      const body = new FormData();
      body.set('chargeId', guardianChargeId);
      body.set('amountCents', String(amountCents));
      body.set('method', guardianMethod);
      body.set('file', guardianFile);
      await responseJson(await fetch('/api/finance/submissions', { method: 'POST', headers: { 'x-sra-finance-upload': '1' }, body }));
      setGuardianFile(null); setGuardianAmount(''); setGuardianChargeId('');
      await load(athleteId);
      setNotice('Comprovativo submetido. Pagamento a aguardar validação.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Erro de comunicação.'); }
    finally { setBusy(false); }
  }

  async function uploadReceipt(e: FormEvent) {
    e.preventDefault();
    if (!receiptFile || !receiptPaymentId) { setError('Seleciona o pagamento e o comprovativo.'); return; }
    if (receiptFile.size > 4 * 1024 * 1024) { setError('O comprovativo não pode ultrapassar 4 MB.'); return; }
    setBusy(true); setError(''); setNotice('');
    try {
      const form = new FormData();
      form.set('paymentId', receiptPaymentId);
      form.set('file', receiptFile);
      await responseJson(await fetch('/api/finance/receipts', {
        method: 'POST', headers: { 'x-sra-finance-upload': '1' }, body: form,
      }));
      setReceiptPaymentId(''); setReceiptFile(null);
      const input = document.getElementById('finance-receipt-file') as HTMLInputElement | null;
      if (input) input.value = '';
      await load(athleteId); setNotice('Comprovativo guardado em armazenamento privado.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Erro de comunicação.'); }
    finally { setBusy(false); }
  }

  async function previewStatement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const file = (form.elements.namedItem('statement') as HTMLInputElement | null)?.files?.[0];
    setStatement([]); setStatementRejected(0); setStatementError('');
    if (!file || file.size > 512_000) { setStatementError('Seleciona um CSV com um máximo de 512 KB.'); return; }
    setStatementLoading(true);
    try {
      const response = await fetch('/api/finance/bank-statement', {
        method: 'POST', headers: { 'Content-Type': 'text/csv; charset=utf-8' }, body: await file.text(),
      });
      const result = await responseJson(response);
      setStatement(result.rows); setStatementRejected(result.rejected);
    } catch (error) {
      setStatementError(error instanceof Error ? error.message : 'Não foi possível ler o extrato.');
    } finally { setStatementLoading(false); }
  }

  async function confirmStatementMatch(row: StatementRow, paymentId: string) {
    if (row.duplicate || statementBusy || !window.confirm('Confirmar esta transferência bancária? Esta ação altera o estado do pagamento.')) return;
    setStatementBusy(true); setStatementError('');
    try {
      await responseJson(await fetch('/api/finance/reconciliation', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paymentId, bankReference: row.reference, amountCents: row.amountCents }),
      }));
      setStatement(rows => rows.map(item => item === row ? { ...item, suggestions: [] } : item));
      await load(athleteId);
      setNotice('Transferência confirmada e validada.');
    } catch (error) { setStatementError(error instanceof Error ? error.message : 'Não foi possível reconciliar.'); }
    finally { setStatementBusy(false); }
  }

  const unpaid = charges.filter(c => c.status !== 'PAID' && c.status !== 'CANCELLED' && c.amountCents > c.paidCents);
  const withoutReceipt = charges.flatMap(c => c.payments.filter(p => !p.hasReceipt).map(p => ({ ...p, charge: c.description })));
  const field: React.CSSProperties = { display: 'grid', gap: 6 };
  const input: React.CSSProperties = { minHeight: 44, width: '100%', maxWidth: 500, padding: 8, boxSizing: 'border-box' };
  const form: React.CSSProperties = { display: 'grid', gap: 14, padding: 20, border: '1px solid #ccd5dc', borderRadius: 12, marginBlock: 20 };
  return <main className="finance-page" style={{ maxWidth: 1050, margin: '2rem auto', padding: '1rem' }}>
    <h1>Financeiro</h1>
    <p>Consulte cobranças, pagamentos e comprovativos dos atletas autorizados.</p>
    {error && <p role="alert" style={{ color: '#a11b1b' }}>{error}</p>}
    {notice && <p role="status">{notice}</p>}
    {athletes.length > 0 && <section aria-label="Selecionar atleta">
      <label htmlFor="finance-athlete" style={field}>Atleta
        <select id="finance-athlete" style={input} value={athleteId} onChange={e => { setError(''); setNotice(''); setAthleteId(e.target.value); }}>
          {athletes.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
      </label>
      <button type="button" style={{ minHeight: 44, marginTop: 8 }} disabled={loading} onClick={() => void load(athleteId)}>Atualizar</button>
    </section>}
    {!loading && athletes.length === 0 && !error && <p>Não existem atletas disponíveis para consulta.</p>}

    {role === 'GUARDIAN' && <aside aria-label="Instruções de pagamento">
      <h2>Pagamento de mensalidades</h2>
      <p>Beneficiário: <strong>TALENT IS BACK UNIP LDA</strong></p>
      <p>IBAN: <strong>PT50 0033 0000 4584 1202 5505</strong></p>
      <p>Pagamento até ao dia 8 de cada mês. Identifica o nome do atleta na transferência.</p>
      <p>Comprovativos: <a href="mailto:sociedaderecreativaatalaiense@gmail.com">sociedaderecreativaatalaiense@gmail.com</a></p>
    </aside>}
    {role === 'GUARDIAN' && athleteId && <section aria-label="Enviar comprovativo">
      <form onSubmit={submitGuardianPayment} style={form}>
        <h2>Submeter pagamento para validação</h2>
        <label style={field}>Cobrança<select style={input} required value={guardianChargeId} onChange={e => setGuardianChargeId(e.target.value)}>
          <option value="">Seleciona uma cobrança</option>
          {charges.filter(c => c.status !== 'PAID' && c.status !== 'CANCELLED' && c.status !== 'PENDING').map(c =>
            <option key={c.id} value={c.id}>{c.description}</option>)}
        </select></label>
        <label style={field}>Valor (€)<input style={input} required value={guardianAmount} onChange={e => setGuardianAmount(e.target.value)} /></label>
        <label style={field}>Método<select style={input} value={guardianMethod} onChange={e => setGuardianMethod(e.target.value)}>
          <option value="BANK_TRANSFER">Transferência</option><option value="CASH">Numerário</option>
        </select></label>
        <label style={field}>Comprovativo<input style={input} type="file" required accept=".pdf,.jpg,.jpeg,.png,.webp" onChange={e => setGuardianFile(e.target.files?.[0] || null)} /></label>
        <button type="submit" disabled={busy || !guardianChargeId || !guardianFile}>Enviar para validação</button>
      </form>
    </section>}
    {manager && <section className="sra-bank-preview" aria-label="Pré-visualização de extrato bancário">
      <h2>Extrato bancário — pré-visualização</h2>
      <p>Importa um CSV com as colunas data;referencia;valor. A leitura não confirma nem altera pagamentos.</p>
      <form className="sra-form" onSubmit={previewStatement}>
        <label className="sra-field" htmlFor="finance-bank-statement">Ficheiro CSV (máximo 512 KB)
          <input id="finance-bank-statement" name="statement" type="file" accept=".csv,text/csv" required />
        </label>
        <button className="sra-button" type="submit" disabled={statementLoading}>{statementLoading ? 'A analisar…' : 'Pré-visualizar extrato'}</button>
      </form>
      {statementError && <p className="sra-status" data-variant="error" role="alert">{statementError}</p>}
      {(statement.length > 0 || statementRejected > 0) && <div role="status" aria-live="polite">
        <p>{statement.length} movimentos válidos; {statementRejected} rejeitados. Nenhum pagamento foi alterado.</p>
        <div className="sra-bank-preview-scroll"><table>
          <thead><tr><th>Data</th><th>Referência</th><th>Valor</th><th>Correspondência</th></tr></thead>
          <tbody>{statement.slice(0, 100).map((row, index) => <tr key={index}><td>{row.date}</td><td>{row.reference}</td><td>{euro(row.amountCents)}</td><td>{row.duplicate ? 'Possível duplicado — bloqueado' : row.suggestions?.length ? row.suggestions.map(suggestion => <div key={suggestion.paymentId}><span>{suggestion.athlete} — {suggestion.description} ({suggestion.confidence === 'reference' ? 'referência exata' : 'apenas valor'})</span> <button type="button" disabled={statementBusy} onClick={() => void confirmStatementMatch(row, suggestion.paymentId)}>Confirmar individualmente</button></div>) : 'Sem correspondência'}</td></tr>)}</tbody>
        </table></div>
        {statement.length > 100 && <p>Apresentados os primeiros 100 movimentos de {statement.length}.</p>}
      </div>}
    </section>}
    {manager && athleteId && <section aria-label="Gestão financeira">
      <form onSubmit={createCharge} style={form} aria-label="Criar cobrança">
        <h2>Nova cobrança</h2>
        <label style={field}>Descrição<input style={input} required maxLength={180} value={description} onChange={e => setDescription(e.target.value)} /></label>
        <label style={field}>Valor (€)<input style={input} required inputMode="decimal" placeholder="25,00" value={amount} onChange={e => setAmount(e.target.value)} /></label>
        <label style={field}>Data de vencimento<input style={input} required type="date" value={dueAt} onChange={e => setDueAt(e.target.value)} /></label>
        <label style={field}>Período (opcional)<input style={input} type="month" value={period} onChange={e => setPeriod(e.target.value)} /></label>
        <button style={{ minHeight: 44 }} type="submit" disabled={busy}> {busy ? 'A guardar…' : 'Criar cobrança'}</button>
      </form>
      <div className="sra-form" aria-label="Ativação mensal de cobranças">
        <h2>Atualização mensal</h2>
        <p>Ativa apenas as mensalidades vencidas do mês corrente ou anteriores. Os meses futuros continuam pendentes; os pagamentos existentes não são alterados.</p>
        <button className="sra-button" type="button" disabled={busy} onClick={() => void activateDueMonths()}>{busy ? 'A atualizar…' : 'Atualizar mensalidades do mês'}</button>
      </div>
      <form onSubmit={createSeason} style={form} aria-label="Criar mensalidades da época">
        <h2>Mensalidades recorrentes da época</h2>
        <label style={field}>Época<input style={input} required value={season} onChange={e => setSeason(e.target.value)} /></label>
        <label style={field}>Descrição da mensalidade<input style={input} required value={description} onChange={e => setDescription(e.target.value)} /></label>
        <label style={field}>Mensalidade (€)<input style={input} required inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} /></label>
        <label style={field}>Primeiro mês<input style={input} type="month" required value={seasonStart} onChange={e => setSeasonStart(e.target.value)} /></label>
        <label style={field}>Último mês<input style={input} type="month" required value={seasonEnd} onChange={e => setSeasonEnd(e.target.value)} /></label>
        <p>Vencimento no dia 8. Meses futuros ficam pendentes.</p>
        <button type="submit" disabled={busy}>Criar mensalidades</button>
      </form>
      {unpaid.length > 0 && <form onSubmit={registerPayment} style={form} aria-label="Registar pagamento">
        <h2>Registar pagamento</h2>
        <label style={field}>Cobrança
          <select style={input} required value={paymentChargeId} onChange={e => setPaymentChargeId(e.target.value)}>
            <option value="">Seleciona uma cobrança</option>
            {unpaid.map(c => <option key={c.id} value={c.id}>{c.description} — {euro(c.amountCents - c.paidCents)}</option>)}
          </select>
        </label>
        <label style={field}>Valor (€)<input style={input} required inputMode="decimal" placeholder="10,00" value={paymentAmount} onChange={e => setPaymentAmount(e.target.value)} /></label>
        <label style={field}>Método
          <select style={input} value={paymentMethod} onChange={e => setPaymentMethod(e.target.value)}>
            {Object.entries(methodLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        <button style={{ minHeight: 44 }} type="submit" disabled={busy || !paymentChargeId}>{busy ? 'A registar…' : 'Registar pagamento'}</button>
      </form>}
      {withoutReceipt.length > 0 && <form onSubmit={uploadReceipt} style={form} aria-label="Adicionar comprovativo">
        <h2>Adicionar comprovativo privado</h2>
        <label style={field}>Pagamento
          <select style={input} required value={receiptPaymentId} onChange={e => setReceiptPaymentId(e.target.value)}>
            <option value="">Seleciona um pagamento</option>
            {withoutReceipt.map(p => <option key={p.id} value={p.id}>{p.charge} — {euro(p.amountCents)} ({date(p.paidAt)})</option>)}
          </select>
        </label>
        <label style={field} htmlFor="finance-receipt-file">Ficheiro (PDF, JPG, PNG ou WebP; máximo 4 MB)</label>
        <input id="finance-receipt-file" style={input} type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp" required onChange={e => setReceiptFile(e.target.files?.[0] || null)} />
        <button style={{ minHeight: 44 }} type="submit" disabled={busy || !receiptPaymentId || !receiptFile}>{busy ? 'A enviar…' : 'Guardar comprovativo'}</button>
      </form>}
    </section>}

    <section aria-label="Conta-corrente">
      <h2>Conta-corrente</h2>
      {loading ? <p role="status">A carregar cobranças…</p> :
        charges.length === 0 ? <p>Não existem cobranças para este atleta.</p> :
        <div style={{ display: 'grid', gap: 16 }}>
          {charges.map(c => <article key={c.id} style={{ padding: 20, border: '1px solid #ccd5dc', borderRadius: 12, minWidth: 0 }}>
            <h3 style={{ marginTop: 0, overflowWrap: 'anywhere' }}>{c.description}</h3>
            <dl style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))', gap: 12 }}>
              {([['Vencimento', date(c.dueAt)], ['Total', euro(c.amountCents)], ['Pago', euro(c.paidCents)], ['Em dívida', euro(c.amountCents - c.paidCents)], ['Estado', statusLabels[c.status] || c.status]] as const)
                .map(([label, value]) => <div key={label}><dt>{label}</dt><dd style={{ margin: 0, fontWeight: 600 }}>{value}</dd></div>)}
            </dl>
            {c.payments.length > 0 && <div>
              <h4>Pagamentos</h4>
              <ul>{c.payments.map(p => <li key={p.id} style={{ marginBottom: 10 }}>
                {date(p.paidAt)} — {euro(p.amountCents)} ({methodLabels[p.method] || p.method}) — {validationLabels[p.validationStatus] || p.validationStatus}
                {p.hasReceipt && <> — <a href={'/api/finance/receipts/' + encodeURIComponent(p.id)}>Descarregar comprovativo</a></>}
                {p.rejectionReason && <span> — Motivo: {p.rejectionReason}</span>}
              </li>)}</ul>
            </div>}
          </article>)}
        </div>}
    </section>
  </main>;
}
