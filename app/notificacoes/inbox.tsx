"use client";
import { useEffect, useState } from "react";
import { readJsonResponse } from "../../lib/api-response";
import {
  Feedback,
  Pagination,
  formatNoticeDate,
} from "../components/communication/notice-ui";
type Item = {
  id: string;
  kind?: "announcement" | "activity";
  href?: string | null;
  type?: string;
  readAt: string | null;
  announcement: {
    id: string;
    title: string;
    body: string;
    createdAt: string;
    publishedAt: string | null;
    updatedAt: string;
    version: number;
    team: { name: string } | null;
  };
};
export default function Inbox() {
  const [items, setItems] = useState<Item[]>([]),
    [page, setPage] = useState(1),
    [total, setTotal] = useState(0),
    [unread, setUnread] = useState<number | null>(null),
    [filter, setFilter] = useState("ALL"),
    [query, setQuery] = useState(""),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [actionError, setActionError] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(""),
    [reload, setReload] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    const timer = setTimeout(() => {
      const params = new URLSearchParams({
        page: String(page),
        filter,
        q: query,
      });
      fetch("/api/notifications?" + params, {
        cache: "no-store",
        signal: controller.signal,
      })
        .then((r) =>
          readJsonResponse<{
            notifications: Item[];
            total: number;
            unread: number;
          }>(r),
        )
        .then((data) => {
          if (controller.signal.aborted) return;
          if (page > Math.max(1, Math.ceil(data.total / 20))) {
            setPage(Math.max(1, Math.ceil(data.total / 20)));
            return;
          }
          if (!Array.isArray(data.notifications))
            throw new Error("Não foi possível carregar as notificações.");
          setItems(data.notifications);
          setTotal(data.total);
          setUnread(data.unread);
          setLoading(false);
        })
        .catch((e) => {
          if (!controller.signal.aborted) {
            setError(e.message);
            setLoading(false);
          }
        });
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [page, filter, query, reload]);
  async function markRead(item: Item) {
    setBusy(item.id);
    setActionError("");
    setMessage("");
    try {
      await readJsonResponse(
        await fetch("/api/notifications", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: item.id, kind: item.kind }),
        }),
      );
      setMessage("Notificação marcada como lida.");
      setReload((n) => n + 1);
    } catch (e) {
      setActionError(
        e instanceof Error ? e.message : "Não foi possível marcar como lida.",
      );
    } finally {
      setBusy("");
    }
  }
  return (
    <div className="communication-page notice-inbox">
      <div className="notice-heading">
        <div>
          <span className="notice-kicker">A TUA CAIXA DE ENTRADA</span>
          <h1>Notificações</h1>
          <p>
            Avisos da escola e das tuas equipas.
            {unread !== null && !loading && !error && (
              <>
                {" "}
                <strong>
                  {unread === 0 ? "Estás em dia." : unread + " por ler."}
                </strong>
              </>
            )}
          </p>
        </div>
      </div>
      <div className="notice-toolbar">
        <label>
          Pesquisar notificações
          <input
            type="search"
            maxLength={160}
            placeholder="Título ou mensagem"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
          />
        </label>
        <label>
          Mostrar
          <select
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="ALL">Todas</option>
            <option value="UNREAD">Por ler</option>
            <option value="READ">Lidas</option>
          </select>
        </label>
      </div>
      {message && <Feedback kind="success">{message}</Feedback>}
      {actionError && <Feedback kind="error">{actionError}</Feedback>}
      <div aria-busy={loading}>
        {loading ? (
          <p className="notice-loading" role="status">
            A carregar notificações…
          </p>
        ) : error ? (
          <Feedback kind="error">
            {error}{" "}
            <button type="button" onClick={() => setReload((n) => n + 1)}>
              Tentar novamente
            </button>
          </Feedback>
        ) : items.length === 0 ? (
          <div className="notice-empty">
            <h2>
              {query
                ? "Sem resultados para esta pesquisa"
                : filter === "UNREAD"
                  ? "Não tens notificações por ler"
                  : "Ainda não existem notificações"}
            </h2>
            <p>
              {query
                ? "Experimenta outras palavras ou remove os filtros."
                : "Quando a escola ou a tua equipa publicar um aviso, poderás consultá-lo aqui."}
            </p>
            {(query || filter !== "ALL") && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setFilter("ALL");
                  setPage(1);
                }}
              >
                Ver todas
              </button>
            )}
          </div>
        ) : (
          <ul className="notice-list">
            {items.map((item) => (
              <li key={item.id}>
                <article
                  className={"notice-card" + (!item.readAt ? " is-unread" : "")}
                  aria-labelledby={"notification-" + item.id}
                >
                  <div className="notice-card-top">
                    <h2 id={"notification-" + item.id}>
                      {item.announcement.title}
                    </h2>
                    <span className="notice-badge">
                      {item.readAt ? "Lida" : "Por ler"}
                    </span>
                  </div>
                  <p className="notice-form-help">
                    {item.announcement.team?.name || "Aviso geral"} ·{" "}
                    <time
                      dateTime={
                        item.announcement.publishedAt ||
                        item.announcement.createdAt
                      }
                    >
                      {formatNoticeDate(
                        item.announcement.publishedAt ||
                          item.announcement.createdAt,
                      )}
                    </time>
                    {item.kind === "activity" ? " · " + (item.type || "Atividade").replaceAll("_", " ").toLowerCase() : item.announcement.version > 1 ? " · Atualizado" : ""}
                  </p>
                  <p className="notice-body">{item.announcement.body}</p>
                  {item.href && (
                    <a className="notice-link" href={item.href}>Abrir detalhe</a>
                  )}
                  {!item.readAt && (
                    <button
                      type="button"
                      disabled={busy === item.id}
                      onClick={() => void markRead(item)}
                    >
                      {busy === item.id ? "A guardar…" : "Marcar como lida"}
                      <span className="notice-sr-only">
                        : {item.announcement.title}
                      </span>
                    </button>
                  )}
                </article>
              </li>
            ))}
          </ul>
        )}
      </div>
      {!loading && !error && (
        <Pagination
          page={page}
          total={total}
          pageSize={20}
          onChange={setPage}
        />
      )}
    </div>
  );
}
