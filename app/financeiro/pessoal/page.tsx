'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import './staff-payments.css';

type Club = { id: string; name: string };
type Staff = { id: string; name: string | null; email: string; role: string; clubMemberships?: { clubId: string; role: string }[] };
type Payment = {
  id: string; clubId: string; description: string; amountCents: number; currency: string;
  period: string | null; paidAt: string; reference: string | null; club: { name: string };
  recipient: { id: string; name: string | null; email: string };
  recordedBy: { name: string | null; email: string };
};

function euro(cents: number) {
  return new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' }).format(cents / 100);
}
function today() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export default function StaffPaymentsPage() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [clubs, setClubs] = useState<Club[]>([]);
  const [global, setGlobal] = useState(false);
  const [clubId, setClubId] = useState('');
  const [recipientId, setRecipientId] = useState('');
  const [description, setDescription] = useState('Pagamento ao staff');
  const [amount, setAmount] = useState('');
  const [period, setPeriod] = useState('');
  const [paidAt, setPaidAt] = useState(today);
  const [reference, setReference] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const response = await fetch('/api/finance/staff-payments', { cache: 'no-store' });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || 'Não foi possível carregar os pagamentos.');
      setPayments(data.payments || []);
      setStaff(data.staff || []);
      setClubs(data.clubs || []);
      setGlobal(!!data.global);
      if (!clubId && data.clubs?.length === 1) setClubId(data.clubs[0].id);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Erro de ligação.');
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { void load(); }, []);

  const recipients = useMemo(() => staff.filter(person =>
    !global || !clubId || person.clubMemberships?.some(membership => membership.clubId === clubId)
  ), [staff, global, clubId]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const normalized = amount.trim().replace(',', '.');
    if (!/^(?:0|[1-9]\d{0,7})(?:\.\d{1,2})?$/.test(normalized)) {
      setMessage('Indica um valor válido, com no máximo duas casas decimais.');
      return;
    }
    const amountCents = Math.round(Number(normalized) * 100);
    if (!Number.isSafeInteger(amountCents) || amountCents <= 0) {
      setMessage('O valor tem de ser superior a zero.');
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      const key = crypto.randomUUID().replaceAll('-', '');
      const response = await fetch('/api/finance/staff-payments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key },
        body: JSON.stringify({
          ...(global ? { clubId } : {}),
          recipientId, description, amountCents, period: period || null, paidAt, reference: reference || null,
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || 'Não foi possível registar o pagamento.');
      setMessage('Pagamento registado.');
      setAmount('');
      setReference('');
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Erro de ligação.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="staff-payments-page">
      <header className="staff-payments-heading">
        <p className="staff-payments-eyebrow">GESTÃO FINANCEIRA</p>
        <h1>Pagamentos ao staff</h1>
        <p>Regista pagamentos efetuados a membros ativos do clube e consulta o histórico.</p>
      </header>

      <section className="staff-payments-panel" aria-labelledby="staff-payment-form-title">
        <h2 id="staff-payment-form-title">Registar pagamento</h2>
        <form onSubmit={submit} className="staff-payments-form">
          {global && (
            <label>Clube
              <select required value={clubId} onChange={event => { setClubId(event.target.value); setRecipientId(''); }}>
                <option value="">Selecionar clube</option>
                {clubs.map(club => <option key={club.id} value={club.id}>{club.name}</option>)}
              </select>
            </label>
          )}
          <label>Destinatário
            <select required value={recipientId} onChange={event => setRecipientId(event.target.value)}>
              <option value="">Selecionar membro do staff</option>
              {recipients.map(person => <option key={person.id} value={person.id}>{person.name || person.email} · {person.clubMemberships?.find(membership => membership.clubId === clubId)?.role || person.role}</option>)}
            </select>
          </label>
          <label>Descrição
            <input required maxLength={180} value={description} onChange={event => setDescription(event.target.value)} />
          </label>
          <label>Valor (€)
            <input required inputMode="decimal" type="text" value={amount} onChange={event => setAmount(event.target.value)} placeholder="0,00" />
          </label>
          <label>Período
            <input type="month" value={period} onChange={event => setPeriod(event.target.value)} />
          </label>
          <label>Data do pagamento
            <input required type="date" value={paidAt} onChange={event => setPaidAt(event.target.value)} />
          </label>
          <label>Referência
            <input maxLength={120} value={reference} onChange={event => setReference(event.target.value)} />
          </label>
          <button type="submit" disabled={busy || (global && !clubId)}>{busy ? 'A guardar…' : 'Registar pagamento'}</button>
        </form>
        {message && <p className="staff-payments-message" role="status">{message}</p>}
      </section>

      <section className="staff-payments-panel" aria-labelledby="staff-payment-history-title">
        <h2 id="staff-payment-history-title">Histórico recente</h2>
        {loading ? <p role="status">A carregar pagamentos…</p> : payments.length === 0 ? <p>Ainda não existem pagamentos registados.</p> : (
          <div className="staff-payments-table-wrap">
            <table>
              <caption>Até 200 pagamentos mais recentes</caption>
              <thead><tr><th>Data</th>{global && <th>Clube</th>}<th>Destinatário</th><th>Descrição</th><th>Período</th><th>Valor</th><th>Referência</th></tr></thead>
              <tbody>{payments.map(payment => (
                <tr key={payment.id}>
                  <td>{new Date(payment.paidAt).toLocaleDateString('pt-PT', { timeZone: 'UTC' })}</td>
                  {global && <td>{payment.club.name}</td>}
                  <td>{payment.recipient.name || payment.recipient.email}</td>
                  <td>{payment.description}</td>
                  <td>{payment.period || '—'}</td>
                  <td>{euro(payment.amountCents)}</td>
                  <td>{payment.reference || '—'}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
