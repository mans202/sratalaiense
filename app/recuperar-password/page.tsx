'use client';
import { useState, type FormEvent } from 'react';
export default function Page() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage('');
    try {
      await fetch('/api/auth/forgot-password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email }) });
    } catch {
      // Não revelar se o endereço existe na plataforma.
    } finally {
      setMessage('Se o endereço estiver registado, receberá instruções por email.');
      setBusy(false);
    }
  }
  return <section className="hero"><h1>Recuperar palavra-passe</h1><form onSubmit={submit} aria-busy={busy} style={{display:'grid',gap:12,maxWidth:420}}><label>Email<input type="email" autoComplete="email" required disabled={busy} value={email} onChange={e=>setEmail(e.target.value)} /></label><button type="submit" disabled={busy}>{busy ? 'A enviar…' : 'Enviar instruções'}</button></form><p role="status" aria-live="polite">{message}</p></section>;
}
