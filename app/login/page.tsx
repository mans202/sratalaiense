'use client';
import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      const response = await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
      if (!response.ok) {
        if (response.status === 401 || response.status === 400) setError('Email ou palavra-passe incorretos.');
        else if (response.status === 429) setError('Demasiadas tentativas de acesso. Aguarde alguns minutos e tente novamente.');
        else setError('O serviço está temporariamente indisponível. Tente novamente mais tarde.');
        return;
      }
      router.replace('/area-reservada');
      router.refresh();
    } catch {
      setError('Não foi possível estabelecer ligação. Verifique a ligação à Internet e tente novamente.');
    } finally {
      setBusy(false);
    }
  }
  return <section className="hero"><div className="eyebrow">SR ATALAIENSE</div><h1>Entrar na área reservada</h1><form onSubmit={submit} aria-busy={busy} style={{ maxWidth: 420, display: 'grid', gap: 14 }}>
    <label>Email<input type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} disabled={busy} style={{display:'block',width:'100%',padding:12}} /></label>
    <label>Palavra-passe<input type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} disabled={busy} style={{display:'block',width:'100%',padding:12}} /></label>
    {error && <p role="alert">{error}</p>}
    <button type="submit" disabled={busy} style={{padding:12}}>{busy ? 'A entrar…' : 'Entrar'}</button>
  </form><p className="muted">O acesso é atribuído pela administração. Não existe registo público.</p></section>;
}
