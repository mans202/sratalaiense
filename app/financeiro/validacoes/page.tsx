'use client';
import { useEffect, useState } from 'react';
type Pending = { id: string; amountCents: number; paidAt: string; method: string; hasReceipt: boolean; charge: { description: string; athlete: { name: string } }; submittedBy: { name: string | null; email: string } | null };
export default function FinanceValidationPage() {
  const [items, setItems] = useState<Pending[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const load = async () => {
    const r = await fetch('/api/finance/validations', { cache: 'no-store' });
    const j = await r.json();
    if (!r.ok) throw Error(j.error || 'Não foi possível consultar os pagamentos.');
    setItems(j.payments);
  };
  useEffect(() => { void load().catch(e => setError(e.message)); }, []);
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
  return <main style={{ maxWidth: 900, margin: '2rem auto', padding: 16 }}>
    <h1>Validação de pagamentos</h1>
    <p>Confirma os comprovativos antes de contabilizar os pagamentos.</p>
    {error && <p role="alert">{error}</p>}
    {items.length === 0 && !error && <p>Não existem pagamentos pendentes de validação.</p>}
    {items.map(p => <article key={p.id} style={{ padding: 16, marginBottom: 16, border: '1px solid #ccd5dc', borderRadius: 12 }}>
      <h2>{p.charge.athlete.name}</h2>
      <p>{p.charge.description} — {(p.amountCents / 100).toLocaleString('pt-PT', { style: 'currency', currency: 'EUR' })}</p>
      <p>Submetido por: {p.submittedBy?.name || p.submittedBy?.email || 'Desconhecido'}</p>
      {p.hasReceipt && <p><a href={'/api/finance/receipts/' + encodeURIComponent(p.id)} target="_blank" rel="noreferrer">Descarregar comprovativo</a></p>}
      <div style={{ display: 'flex', gap: 12 }}>
        <button disabled={!!busy} onClick={() => void decide(p.id, 'CONFIRMED')}>Aprovar</button>
        <button disabled={!!busy} onClick={() => void decide(p.id, 'REJECTED')}>Rejeitar</button>
      </div>
    </article>)}
  </main>;
}
