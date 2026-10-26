'use client';
import { useEffect, useState } from 'react';
type Pending = { id: string; amountCents: number; paidAt: string; method: string; reference: string | null; hasReceipt: boolean; charge: { description: string; athlete: { name: string } }; submittedBy: { name: string | null; email: string } | null };
export default function FinanceValidationPage() {
  const [items, setItems] = useState<Pending[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [refs, setRefs] = useState<Record<string, string>>({});
  const load = async () => {
    const r = await fetch('/api/finance/validations', { cache: 'no-store' });
    const j = await r.json();
    if (!r.ok) throw Error(j.error || 'Não foi possível consultar os pagamentos.');
    setItems(j.payments);
  };
  useEffect(() => { void load().catch(e => setError(e instanceof Error ? e.message : 'Erro ao carregar pagamentos.')).finally(() => setLoading(false)); }, []);
  async function decide(id: string, decision: 'CONFIRMED' | 'REJECTED') {
    const reason = decision === 'REJECTED' ? window.prompt('Motivo da rejeição:') : '';
    if (decision === 'REJECTED' && !reason?.trim()) return;
    setBusy(id); setError('');
    try {
      const r = await fetch('/api/finance/validations', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ paymentId: id, decision, reason }) });
      const j = await r.json();
      if (!r.ok) throw Error(j.error || 'Não foi possível validar.');
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : 'Erro.'); }
    finally { setBusy(''); }
  }
  async function reconcile(payment: Pending) {
    const bankReference = (refs[payment.id] || '').trim();
    if (bankReference.length < 6) { setError('Indica a referência bancária do extrato (mínimo 6 caracteres).'); return; }
    if (!window.confirm('Confirmaste no extrato bancário a referência e o valor exato desta transferência?')) return;
    setBusy(payment.id); setError('');
    try {
      const r = await fetch('/api/finance/reconciliation', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paymentId: payment.id, bankReference, amountCents: payment.amountCents }),
      });
      const j = await r.json();
      if (!r.ok) throw Error(j.error || 'Não foi possível reconciliar.');
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : 'Erro.'); }
    finally { setBusy(''); }
  }
  return <main style={{ maxWidth: 900, margin: '2rem auto', padding: 16 }}>
    <h1>Validação de pagamentos</h1>
    <p>Confirma os comprovativos antes de contabilizar os pagamentos. Para reconciliar transferências, verifica primeiro o valor e a referência no extrato bancário.</p>
    {loading && <p role="status">A carregar pagamentos para validação…</p>}
    {error && <p role="alert">{error}</p>}
    {!loading && items.length === 0 && !error && <p>Não existem pagamentos pendentes de validação.</p>}
    {items.map(p => <article key={p.id} style={{ padding: 16, marginBottom: 16, border: '1px solid #ccd5dc', borderRadius: 12 }}>
      <h2>{p.charge.athlete.name}</h2>
      <p>{p.charge.description} — {(p.amountCents / 100).toLocaleString('pt-PT', { style: 'currency', currency: 'EUR' })}</p>
      <p>Submetido por: {p.submittedBy?.name || p.submittedBy?.email || 'Desconhecido'}</p>
      {p.reference && <p>Referência submetida: {p.reference}</p>}
      {p.hasReceipt && <p><a href={'/api/finance/receipts/' + encodeURIComponent(p.id)} target="_blank" rel="noreferrer">Descarregar comprovativo</a></p>}
      {p.method === 'BANK_TRANSFER' && <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'end', marginBottom: 12 }}>
        <label htmlFor={'bank-ref-' + p.id}>Referência do extrato bancário
          <input id={'bank-ref-' + p.id} autoComplete="off" maxLength={120} value={refs[p.id] ?? p.reference ?? ''} onChange={e => setRefs(prev => ({ ...prev, [p.id]: e.target.value }))} style={{ display: 'block', minHeight: 44, width: 'min(100%, 300px)' }} />
        </label>
        <button type="button" disabled={!!busy} onClick={() => void reconcile(p)} style={{ minHeight: 44 }}>Reconciliar transferência</button>
      </div>}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
        <button type="button" disabled={!!busy} onClick={() => void decide(p.id, 'CONFIRMED')}>Aprovar manualmente</button>
        <button type="button" disabled={!!busy} onClick={() => void decide(p.id, 'REJECTED')}>Rejeitar</button>
      </div>
    </article>)}
  </main>;
}
