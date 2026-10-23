'use client';
import { useState, type FormEvent } from 'react';
import Recaptcha from '../components/recaptcha';
export default function Page() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [captchaToken,setCaptchaToken]=useState('');
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy||!captchaToken) return;
    setBusy(true);
    setMessage('');
    try {
      await fetch('/api/auth/forgot-password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, captchaToken }) });
    } catch {
      // Não revelar se o endereço existe na plataforma.
    } finally {
      setMessage('Se o endereço estiver registado, receberá instruções por email.');
      setBusy(false);
    }
  }
  return <section className="hero"><h1>Recuperar palavra-passe</h1><form onSubmit={submit} aria-busy={busy} className="sra-form"><label className="sra-field">Email<input type="email" autoComplete="email" required disabled={busy} value={email} onChange={e=>setEmail(e.target.value)} /></label><Recaptcha onChange={setCaptchaToken}/><button className="sra-button" type="submit" disabled={busy||!captchaToken}>{busy ? 'A enviar…' : 'Enviar instruções'}</button></form>{busy && <p className="sra-status" data-variant="loading" role="status">A processar o pedido…</p>}{message && <p className="sra-status" data-variant="success" role="status" aria-live="polite">{message}</p>}</section>;
}
