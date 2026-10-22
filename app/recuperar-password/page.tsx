'use client';
import { useState, type FormEvent } from 'react';
export default function Page() {
  const [email,setEmail] = useState(''), [message,setMessage] = useState('');
  async function submit(e:FormEvent) {
    e.preventDefault();
    try { await fetch('/api/auth/forgot-password',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email})}); } catch {}
    setMessage('Se o endereço estiver registado, receberá instruções por email.');
  }
  return <section className="hero"><h1>Recuperar palavra-passe</h1><form onSubmit={submit} style={{display:'grid',gap:12,maxWidth:420}}><label>Email<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} /></label><button type="submit">Enviar instruções</button></form><p role="status">{message}</p></section>;
}
