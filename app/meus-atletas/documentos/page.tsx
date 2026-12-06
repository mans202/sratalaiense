'use client';

import { useEffect, useState, type FormEvent } from 'react';

type DocumentRecord = {
  id: string;
  athleteId: string;
  kind: string;
  status: 'MISSING' | 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'EXPIRED';
  isRequired: boolean;
  dueAt: string | null;
  retentionUntil: string | null;
  uploadedAt: string | null;
  athlete: { id: string; name: string; fullName: string; displayName: string | null };
};
const labels: Record<string, string> = {
  REGISTRATION_FORM: 'Ficha de inscrição',
  RESPONSIBILITY_TERM: 'Termo de responsabilidade',
  MEDICAL_CONSENT: 'Autorização médica',
  IDENTITY_DOCUMENT: 'Documento de identificação',
};
const statuses: Record<DocumentRecord['status'], string> = {
  MISSING: 'Em falta',
  SUBMITTED: 'Submetido para validação',
  APPROVED: 'Validado',
  REJECTED: 'Necessita de correção',
  EXPIRED: 'Expirado',
};
const dateLabel = (value: string | null) => value ? new Date(value).toLocaleDateString('pt-PT') : '—';

export default function FamilyDocumentsPage() {
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [files, setFiles] = useState<Record<string, File | null>>({});
  const [consent, setConsent] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [accessDenied, setAccessDenied] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const response = await fetch('/api/family/documents', { cache: 'no-store' });
      const data = await response.json().catch(() => null);
      if (response.status === 401 || response.status === 403) {
        setAccessDenied(true);
        setDocuments([]);
        setMessage('');
        return;
      }
      if (!response.ok) throw new Error(data?.error || 'Não foi possível carregar os documentos.');
      setAccessDenied(false);
      setDocuments(data.documents || []);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Erro de ligação.');
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { void load(); }, []);

  async function submit(event: FormEvent<HTMLFormElement>, documentId: string) {
    event.preventDefault();
    const file = files[documentId];
    if (!file || !consent[documentId] || busy) return;
    setBusy(documentId);
    setMessage('');
    try {
      const form = new FormData();
      form.set('documentId', documentId);
      form.set('file', file);
      form.set('consent', 'yes');
      const response = await fetch('/api/family/documents', {
        method: 'POST',
        headers: { 'x-sra-document-upload': '1' },
        body: form,
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || 'Não foi possível enviar o documento.');
      setMessage('Documento enviado para validação.');
      setFiles(current => ({ ...current, [documentId]: null }));
      setConsent(current => ({ ...current, [documentId]: false }));
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Erro de ligação.');
    } finally {
      setBusy('');
    }
  }

  return (
    <main style={{ maxWidth: 1000, margin: '0 auto', padding: '28px 20px 56px' }}>
      <p style={{ color: '#165DAD', fontSize: 12, fontWeight: 800, letterSpacing: '.12em' }}>ÁREA FAMILIAR</p>
      <h1 style={{ margin: '4px 0 8px' }}>Inscrições e documentos</h1>
      <p style={{ maxWidth: 680, color: '#526174' }}>Consulta os documentos pedidos para os teus atletas e envia fichas de inscrição, termos e autorizações. Só a administração do clube pode consultar os ficheiros enviados.</p>
      {message && <p role="status" style={{ padding: 12, borderRadius: 8, background: '#eef5ff' }}>{message}</p>}
      {accessDenied ? (
        <section role="alert" style={{ marginTop: 24, padding: 20, border: '1px solid #dfe5ed', borderRadius: 12 }}>
          <h2 style={{ marginTop: 0 }}>Inicia sessão para continuar</h2>
          <p>Entra na plataforma para consultar os documentos dos atletas associados à tua conta.</p>
          <a href="/login" style={{ display: 'inline-block', padding: '10px 16px', borderRadius: 8, background: '#165DAD', color: '#fff', fontWeight: 700 }}>Entrar</a>
        </section>
      ) : loading ? <p role="status">A carregar documentos…</p> : documents.length === 0 ? (
        <section aria-label="Documentos do atleta" style={{ marginTop: 24, padding: 20, border: '1px solid #dfe5ed', borderRadius: 12 }}>
          <h2 style={{ marginTop: 0 }}>Sem pedidos pendentes</h2>
          <p>A administração ainda não pediu documentos para os atletas associados à tua conta.</p>
        </section>
      ) : (
        <div style={{ display: 'grid', gap: 16, marginTop: 24 }}>
          {documents.map(document => {
            const canUpload = document.status === 'MISSING' || document.status === 'REJECTED' || document.status === 'EXPIRED';
            return (
              <section key={document.id} aria-labelledby={'doc-' + document.id} style={{ padding: 20, border: '1px solid #dfe5ed', borderRadius: 12, background: '#fff' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12 }}>
                  <div>
                    <h2 id={'doc-' + document.id} style={{ margin: '0 0 4px', fontSize: 18 }}>{labels[document.kind] || 'Documento'}</h2>
                    <p style={{ margin: 0, color: '#526174' }}>{document.athlete.fullName || document.athlete.name}{document.isRequired ? ' · Obrigatório' : ' · Opcional'}</p>
                  </div>
                  <strong>{statuses[document.status]}</strong>
                </div>
                <dl style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 28px', margin: '14px 0' }}>
                  <div><dt>Prazo</dt><dd>{dateLabel(document.dueAt)}</dd></div>
                  <div><dt>Conservação até</dt><dd>{dateLabel(document.retentionUntil)}</dd></div>
                </dl>
                {canUpload && (
                  <form onSubmit={event => void submit(event, document.id)} style={{ display: 'grid', gap: 12 }}>
                    <label>Ficheiro (PDF, PNG, JPEG ou WebP, até 4 MB)
                      <input required type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp"
                        onChange={event => setFiles(current => ({ ...current, [document.id]: event.target.files?.[0] || null }))} />
                    </label>
                    <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                      <input required type="checkbox" checked={!!consent[document.id]}
                        onChange={event => setConsent(current => ({ ...current, [document.id]: event.target.checked }))} />
                      <span>Confirmo que estou autorizado a enviar este ficheiro em nome do atleta associado.</span>
                    </label>
                    <button type="submit" disabled={!files[document.id] || !consent[document.id] || busy === document.id}
                      style={{ minHeight: 44, width: 'fit-content', padding: '8px 16px', border: 0, borderRadius: 8, background: '#165DAD', color: '#fff', fontWeight: 700 }}>
                      {busy === document.id ? 'A enviar…' : 'Enviar para validação'}
                    </button>
                  </form>
                )}
                {document.uploadedAt && <p style={{ color: '#526174' }}>Enviado em {dateLabel(document.uploadedAt)}.</p>}
              </section>
            );
          })}
        </div>
      )}
    </main>
  );
}
