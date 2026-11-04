'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import './equipment.css';

type Club = { id: string; name: string };
type Athlete = { id: string; clubId: string | null; name: string };
type Delivery = {
  id: string; clubId: string; itemName: string; quantity: number; season: string | null;
  deliveredAt: string; returnedAt: string | null; notes: string | null;
  athlete: { id: string; name: string }; club: { name: string };
  recordedBy: { name: string | null; email: string };
};
function dateToday() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export default function EquipmentPage() {
  const [athletes, setAthletes] = useState<Athlete[]>([]);
  const [clubs, setClubs] = useState<Club[]>([]);
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [global, setGlobal] = useState(false);
  const [clubId, setClubId] = useState('');
  const [athleteId, setAthleteId] = useState('');
  const [itemName, setItemName] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [season, setSeason] = useState('');
  const [deliveredAt, setDeliveredAt] = useState(dateToday);
  const [returnedAt, setReturnedAt] = useState('');
  const [notes, setNotes] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const response = await fetch('/api/admin/equipment', { cache: 'no-store' });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || 'Não foi possível carregar o equipamento.');
      setAthletes(data.athletes || []);
      setClubs(data.clubs || []);
      setDeliveries(data.deliveries || []);
      setGlobal(!!data.global);
      if (!clubId && data.clubs?.length === 1) setClubId(data.clubs[0].id);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Erro de ligação.');
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { void load(); }, []);

  const clubAthletes = useMemo(
    () => athletes.filter(athlete => !global || !clubId || athlete.clubId === clubId),
    [athletes, global, clubId],
  );

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch('/api/admin/equipment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(global ? { clubId } : {}), athleteId, itemName, quantity: Number(quantity),
          season: season || null, deliveredAt, returnedAt: returnedAt || null, notes: notes || null,
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || 'Não foi possível registar a entrega.');
      setMessage('Entrega registada.');
      setItemName('');
      setQuantity('1');
      setReturnedAt('');
      setNotes('');
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Erro de ligação.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="equipment-page">
      <header className="equipment-heading">
        <p className="equipment-eyebrow">ADMINISTRAÇÃO DO CLUBE</p>
        <h1>Equipamento entregue</h1>
        <p>Regista o material entregue aos atletas e acompanha as devoluções.</p>
      </header>

      <section className="equipment-panel" aria-labelledby="equipment-form-title">
        <h2 id="equipment-form-title">Registar entrega</h2>
        <form onSubmit={submit} className="equipment-form">
          {global && <label>Clube
            <select required value={clubId} onChange={event => { setClubId(event.target.value); setAthleteId(''); }}>
              <option value="">Selecionar clube</option>
              {clubs.map(club => <option key={club.id} value={club.id}>{club.name}</option>)}
            </select>
          </label>}
          <label>Atleta
            <select required value={athleteId} onChange={event => setAthleteId(event.target.value)}>
              <option value="">Selecionar atleta</option>
              {clubAthletes.map(athlete => <option key={athlete.id} value={athlete.id}>{athlete.name}</option>)}
            </select>
          </label>
          <label>Equipamento
            <input required minLength={2} maxLength={120} value={itemName} onChange={event => setItemName(event.target.value)} placeholder="Ex.: camisola de jogo" />
          </label>
          <label>Quantidade
            <input required type="number" min="1" max="1000" step="1" value={quantity} onChange={event => setQuantity(event.target.value)} />
          </label>
          <label>Época
            <input maxLength={30} value={season} onChange={event => setSeason(event.target.value)} placeholder="Ex.: 2026/2027" />
          </label>
          <label>Data de entrega
            <input required type="date" value={deliveredAt} onChange={event => setDeliveredAt(event.target.value)} />
          </label>
          <label>Data de devolução
            <input type="date" min={deliveredAt} value={returnedAt} onChange={event => setReturnedAt(event.target.value)} />
          </label>
          <label className="equipment-notes">Observações
            <textarea maxLength={500} rows={3} value={notes} onChange={event => setNotes(event.target.value)} />
          </label>
          <button type="submit" disabled={busy || (global && !clubId)}>{busy ? 'A guardar…' : 'Registar entrega'}</button>
        </form>
        {message && <p className="equipment-message" role="status">{message}</p>}
      </section>

      <section className="equipment-panel" aria-labelledby="equipment-history-title">
        <h2 id="equipment-history-title">Histórico recente</h2>
        {loading ? <p role="status">A carregar registos…</p> : deliveries.length === 0 ? <p>Ainda não existem entregas registadas.</p> : (
          <div className="equipment-table-wrap"><table>
            <caption>Até 300 entregas mais recentes</caption>
            <thead><tr><th>Data</th>{global && <th>Clube</th>}<th>Atleta</th><th>Equipamento</th><th>Qtd.</th><th>Época</th><th>Devolução</th><th>Observações</th></tr></thead>
            <tbody>{deliveries.map(delivery => <tr key={delivery.id}>
              <td>{new Date(delivery.deliveredAt).toLocaleDateString('pt-PT', { timeZone: 'UTC' })}</td>
              {global && <td>{delivery.club.name}</td>}
              <td>{delivery.athlete.name}</td><td>{delivery.itemName}</td><td>{delivery.quantity}</td>
              <td>{delivery.season || '—'}</td>
              <td>{delivery.returnedAt ? new Date(delivery.returnedAt).toLocaleDateString('pt-PT', { timeZone: 'UTC' }) : 'Por devolver'}</td>
              <td>{delivery.notes || '—'}</td>
            </tr>)}</tbody>
          </table></div>
        )}
      </section>
    </main>
  );
}
