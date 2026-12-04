"use client";

import { useEffect, useState, type FormEvent } from "react";

export default function NotificationPreferences() {
  const [enabled, setEnabled] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/notifications/preferences", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || "Não foi possível carregar as preferências.");
        return data as { activityEmailEnabled: boolean };
      })
      .then((data) => {
        if (!controller.signal.aborted) {
          setEnabled(data.activityEmailEnabled);
          setLoaded(true);
        }
      })
      .catch((cause) => {
        if (!controller.signal.aborted) {
          setError(cause instanceof Error ? cause.message : "Não foi possível carregar as preferências.");
          setLoaded(true);
        }
      });
    return () => controller.abort();
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/notifications/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activityEmailEnabled: enabled }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Não foi possível guardar a preferência.");
      setMessage(data.cancelled
        ? "Preferência guardada. Os emails pendentes foram cancelados."
        : "Preferência guardada.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível guardar a preferência.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="communication-page" style={{ maxWidth: 760, margin: "0 auto", padding: "32px 20px" }}>
      <header className="notice-heading">
        <div>
          <span className="notice-kicker">A TUA CONTA</span>
          <h1>Preferências de email</h1>
          <p>Escolhe se queres receber por email avisos sobre a atividade desportiva.</p>
        </div>
      </header>
      {error && <p role="alert" style={{ color: "#a12622" }}>{error}</p>}
      {message && <p role="status">{message}</p>}
      {!loaded ? (
        <p role="status">A carregar preferências…</p>
      ) : (
        <form onSubmit={save} style={{ border: "1px solid var(--border, #d5e2d9)", borderRadius: 12, padding: 20, display: "grid", gap: 16 }}>
          <label style={{ display: "flex", alignItems: "flex-start", gap: 12, cursor: "pointer" }}>
            <input
              type="checkbox"
              checked={enabled}
              onChange={(event) => setEnabled(event.target.checked)}
              disabled={saving}
              style={{ marginTop: 4, width: 20, height: 20, flex: "0 0 auto" }}
            />
            <span>
              <strong>Receber notificações desportivas por email</strong>
              <span style={{ display: "block", marginTop: 6, lineHeight: 1.6 }}>
                Convocatórias, avaliações publicadas e alterações de jogos e treinos.
              </span>
            </span>
          </label>
          <p style={{ margin: 0, lineHeight: 1.6 }}>
            As notificações continuam disponíveis na caixa de entrada da plataforma. Esta preferência não ativa emails de anúncios ou comunicações gerais.
          </p>
          <div>
            <button type="submit" disabled={saving} className="notice-link" style={{ cursor: saving ? "wait" : "pointer" }}>
              {saving ? "A guardar…" : "Guardar preferência"}
            </button>
          </div>
        </form>
      )}
    </main>
  );
}
