'use client';

import { useEffect, useState, type FormEvent } from 'react';

type Athlete = { id: string; name: string; clubId: string | null };
type Club = { id: string; name: string };
type DocumentRecord = {
  id: string; clubId: string; athleteId: string; kind: string;
  status: 'MISSING' | 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'EXPIRED';
  isRequired: boolean; dueAt: string | null; retentionUntil: string | null;
  mimeType: string | null; sizeBytes: number | null; hasFile: boolean; uploadedAt: string | null; reviewedAt: string | null;
  reviewNote: string | null; athlete: { id: string; name: string }; club?: { id: string; name: string };
};
const kinds = [
  ['REGISTRATION_FORM', 'Ficha de inscrição'],
  ['RESPONSIBILITY_TERM', 'Termo de responsabilidade assinado'],
  ['MEDICAL_CONSENT', 'Autorização médica'],
  ['IDENTITY_DOCUMENT', 'Documento de identificação'],
] as const;
const statuses: Record<DocumentRecord['status'], string> = {
  MISSING: 'Em falta', SUBMITTED: 'Submetido', APPROVED: 'Validado', REJECTED: 'Requer correção', EXPIRED: 'Expirado',
};
const localDate = (value: string | null) => value ? new Date(value).toLocaleDateString('pt-PT') : '—';
function today() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export default function RegistrationAdminPage() {
  const [athletes, setAthletes] = useState<Athlete[]>([]);
  const [clubs, setClubs] = useState<Club[]>([]);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [global, setGlobal] = useState(false);
  const [athleteId, setAthleteId] = useState('');
  const [clubId, setClubId] = useState('');
  const [kind, setKind] = useState<string>('REGISTRATION_FORM');
  const [dueAt, setDueAt] = useState('');
  const [retentionUntil, setRetentionUntil] = useState('');
  const [required, setRequired] = useState(true);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const response = await fetch('/api/family/documents', { cache: 'no-store' });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || 'Não foi possível carregar os documentos.');
      setAthletes(data.athletes || []);
      setClubs(data.clubs || []);
      setDocuments(data.documents || []);
      setGlobal(!!data.global);
      if (!clubId && data.clubs?.length === 1) setClubId(data.clubs[0].id);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Erro de ligação.');
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { void load(); }, []);

  async function createRequirement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch('/api/family/documents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ athleteId, ...(global ? { clubId } : {}), kind, dueAt: dueAt || null, retentionUntil, isRequired: required }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || 'Não foi possível pedir o documento.');
      setMessage('Pedido documental registado.');
      setDueAt('');
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Erro de ligação.');
    } finally {
      setBusy(false);
    }
  }

  async function review(id: string, status: 'APPROVED' | 'REJECTED' | 'EXPIRED' | 'MISSING') {
    if (busy) return;
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch('/api/family/documents', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status, reviewNote: notes[id] || '' }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || 'Não foi possível atualizar o estado.');
      setMessage('Estado documental atualizado.');
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Erro de ligação.');
    } finally {
      setBusy(false);
    }
  }

  const filteredAthletes = athletes.filter(item => !global || !clubId || item.clubId === clubId);
  return (
    <main style={{ maxWidth: 1200, margin: '0 auto', padding: '28px 20px 56px' }}>
      <p style={{ color: '#165DAD', fontSize: 12, fontWeight: 800, letterSpacing: '.12em' }}>ADMINISTRAÇÃO DO CLUBE</p>
      <h1 style={{ margin: '4px 0 8px' }}>Inscrições e documentação</h1>
      <p style={{ maxWidth: 760, color: '#526174' }}>Pede fichas e termos assinados, acompanha a validação e define a data de conservação para cada requisito. Os ficheiros ficam privados.</p>
      {message && <p role="status" style={{ padding: 12, borderRadius: 8, background: '#eef5ff' }}>{message}</p>}
      <section aria-labelledby="requirement-title" style={{ margin: '20px 0', padding: 20, border: '1px solid #dfe5ed', borderRadius: 12, background: '#fff' }}>
        <h2 id="requirement-title">Pedir documento a um atleta</h2>
        <form onSubmit={createRequirement} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 14 }}>
          {global && <label>Clube
            <select required value={clubId} onChange={event => { setClubId(event.target.value); setAthleteId(''); }}>
              <option value="">Selecionar clube</option>
              {clubs.map(club => <option key={club.id} value={club.id}>{club.name}</option>)}
            </select>
          </label>}
          <label>Atleta
            <select required value={athleteId} onChange={event => setAthleteId(event.target.value)}>
              <option value="">Selecionar atleta</option>
              {filteredAthletes.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <label>Documento
            <select value={kind} onChange={event => setKind(event.target.value)}>
              {kinds.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label>Prazo para entrega
            <input type="date" value={dueAt} onChange={event => setDueAt(event.target.value)} />
          </label>
          <label>Conservar até
            <input required type="date" min={today()} value={retentionUntil} onChange={event => setRetentionUntil(event.target.value)} />
          </label>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input type="checkbox" checked={required} onChange={event => setRequired(event.target.checked)} /> Obrigatório
          </label>
          <button type="submit" disabled={busy || !athleteId || !retentionUntil} style={{ minHeight: 44, alignSelf: 'end', padding: '8px 16px', border: 0, borderRadius: 8, background: '#165DAD', color: '#fff', fontWeight: 700 }}>
            {busy ? 'A guardar…' : 'Criar pedido'}
          </button>
        </form>
      </section>
      <section aria-labelledby="document-list-title" style={{ padding: 20, border: '1px solid #dfe5ed', borderRadius: 12, background: '#fff' }}>
        <h2 id="document-list-title">Documentos dos atletas</h2>
        {loading ? <p role="status">A carregar…</p> : documents.length === 0 ? <p>Ainda não existem pedidos documentais.</p> : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', minWidth: 850, borderCollapse: 'collapse' }}>
              <thead><tr>{['Clube / atleta', 'Documento', 'Estado', 'Prazo', 'Conservar até', 'Ficheiro', 'Ações'].map(label => <th key={label} scope="col" style={{ textAlign: 'left', padding: 10, borderBottom: '1px solid #dfe5ed' }}>{label}</th>)}</tr></thead>
              <tbody>
                {documents.map(document => (
                  <tr key={document.id}>
                    <td style={{ padding: 10, borderBottom: '1px solid #e6ebf1' }}>{document.club?.name ? document.club.name + ' · ' : ''}{document.athlete.name}</td>
                    <td style={{ padding: 10, borderBottom: '1px solid #e6ebf1' }}>{kinds.find(([value]) => value === document.kind)?.[1] || document.kind}{document.isRequired ? ' · obrigatório' : ''}</td>
                    <td style={{ padding: 10, borderBottom: '1px solid #e6ebf1' }}>{statuses[document.status]}{document.reviewNote && <small style={{ display: 'block' }}>{document.reviewNote}</small>}</td>
                    <td style={{ padding: 10, borderBottom: '1px solid #e6ebf1' }}>{localDate(document.dueAt)}</td>
                    <td style={{ padding: 10, borderBottom: '1px solid #e6ebf1' }}>{localDate(document.retentionUntil)}</td>
                    <td style={{ padding: 10, borderBottom: '1px solid #e6ebf1' }}>{document.hasFile ? <a href={'/api/family/documents/' + document.id + '/file'}>Descarregar</a> : '—'}</td>
                    <td style={{ padding: 10, borderBottom: '1px solid #e6ebf1' }}>
                      {document.status === 'SUBMITTED' && <>
                        <button type="button" disabled={busy} onClick={() => void review(document.id, 'APPROVED')}>Validar</button>
                        <label style={{ display: 'block', marginTop: 8 }}>Motivo de rejeição
                          <textarea value={notes[document.id] || ''} onChange={event => setNotes(current => ({ ...current, [document.id]: event.target.value }))} maxLength={300} />
                        </label>
                        <button type="button" disabled={busy || (notes[document.id] || '').trim().length < 3} onClick={() => void review(document.id, 'REJECTED')}>Pedir correção</button>
                      </>}
                      {document.status === 'APPROVED' && <button type="button" disabled={busy} onClick={() => void review(document.id, 'EXPIRED')}>Marcar expirado</button>}
                      {document.status === 'EXPIRED' && <button type="button" disabled={busy} onClick={() => void review(document.id, 'MISSING')}>Pedir novo envio</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
