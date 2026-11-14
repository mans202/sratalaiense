"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Turnstile from "../components/turnstile";
import { safeReturnPath } from "../../lib/safe-return-path";
export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaReset, setCaptchaReset] = useState(0);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!captchaToken) {
      setError("Confirme a verificação de segurança.");
      return;
    }
    setError("");
    setBusy(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, captchaToken }),
      });
      if (!response.ok) {
        if (response.status === 401 || response.status === 400)
          setError("Email ou palavra-passe incorretos.");
        else if (response.status === 403)
          setError("A verificação de segurança falhou. Atualize a página e tente novamente.");
        else if (response.status === 429)
          setError("Demasiadas tentativas de acesso. Aguarde alguns minutos e tente novamente.");
        else
          setError("O serviço está temporariamente indisponível. Tente novamente mais tarde.");
        return;
      }
      router.replace(
        safeReturnPath(new URL(window.location.href).searchParams.get("next")),
      );
      router.refresh();
    } catch {
      setError(
        "Não foi possível estabelecer ligação. Verifique a ligação à Internet e tente novamente.",
      );
    } finally {
      setCaptchaReset((n) => n + 1);
      setBusy(false);
    }
  }
  return (
    <section className="hero">
      <div className="eyebrow">NEW GAME</div>
      <h1>Entrar na área reservada</h1>
      <form onSubmit={submit} aria-busy={busy} className="sra-form">
        <label className="sra-field">
          Email
          <input
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={busy}
          />
        </label>
        <label className="sra-field">
          Palavra-passe
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={busy}
          />
        </label>
        <Turnstile onChange={setCaptchaToken} resetSignal={captchaReset} />
        {error && (
          <p className="sra-status" data-variant="error" role="alert">
            {error}
          </p>
        )}
        {busy && (
          <p className="sra-status" data-variant="loading" role="status">
            A validar credenciais…
          </p>
        )}
        <button
          className="sra-button"
          type="submit"
          disabled={busy || !captchaToken}
        >
          {busy ? "A entrar…" : "Entrar"}
        </button>
      </form>
      <p className="muted">
        <Link href="/recuperar-password">Esqueceu-se da palavra-passe?</Link>
      </p>
      <p className="muted">
        O acesso é atribuído pela administração. Não existe registo público.
      </p>
    </section>
  );
}
