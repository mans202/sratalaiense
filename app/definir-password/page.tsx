'use client';
import { useSearchParams, useRouter } from 'next/navigation';
import { Suspense, useState, type FormEvent } from 'react';
function Form() {
  const token = useSearchParams().get('token') || '';
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  async function submit(e: FormEvent) {
    e.preventDefault();
    const response = await fetch('/api/auth/reset-password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, password }) });
    if (response.ok) { router.replace('/login'); return; }
    const result = await response.json();
    setMessage(result.error || 'Não foi possível definir a palavra-passe.');
  }
  return <form onSubmit={submit} style={{display:'grid',gap:12,maxWidth:420}}><label>Nova palavra-passe (mínimo 12 caracteres)<input type="password" autoComplete="new-password" minLength={12} maxLength={128} required value={password} onChange={e=>setPassword(e.target.value)} /></label><button type="submit">Definir palavra-passe</button><p role="alert">{message}</p></form>;
}
export default function Page() { return <section className="hero"><h1>Definir palavra-passe</h1><Suspense fallback={<p>A carregar…</p>}><Form /></Suspense></section>; }
