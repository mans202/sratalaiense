"use client";
import { useEffect, useRef, useState } from "react";
import { readJsonResponse } from "../../lib/api-response";
import {
  Feedback,
  Pagination,
  noticeStates,
  deliveryStates,
  formatNoticeDate,
} from "../components/communication/notice-ui";
type Team = { id: string; name: string };
type Notice = {
  id: string;
  title: string;
  body: string;
  audience: "ALL" | "TEAM";
  teamId: string | null;
  status: string;
  version: number;
  authorId: string;
  author: { name: string | null };
  team: { name: string } | null;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
  deletedAt: string | null;
  _count: { notifications: number };
  emailCounts: Record<string, number>;
};
type Recipient = {
  userId: string;
  name: string | null;
  email?: string;
  role: string;
  readAt: string | null;
  delivery: {
    status: string;
    attempts: number;
    lastErrorCode: string | null;
    announcementVersion: number;
    acceptedAt: string | null;
    deliveredAt: string | null;
  } | null;
};
type Detail = {
  announcement: Notice;
  recipients: Recipient[];
  total: number;
  page: number;
  pageSize: number;
  canManage: boolean;
};
const empty = {
  title: "",
  body: "",
  audience: "TEAM" as "TEAM" | "ALL",
  teamId: "",
};
export default function AnnouncementsWorkspace({ role }: { role: string }) {
  const [items, setItems] = useState<Notice[]>([]),
    [teams, setTeams] = useState<Team[]>([]),
    [total, setTotal] = useState(0),
    [page, setPage] = useState(1),
    [q, setQ] = useState(""),
    [status, setStatus] = useState("ACTIVE"),
    [team, setTeam] = useState("");
  const [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [success, setSuccess] = useState(""),
    [reload, setReload] = useState(0),
    [editor, setEditor] = useState(false),
    [editing, setEditing] = useState<Notice | null>(null),
    [form, setForm] = useState({ ...empty }),
    [saving, setSaving] = useState(false),
    [detail, setDetail] = useState<Detail | null>(null),
    [detailError, setDetailError] = useState(""),
    [detailLoading, setDetailLoading] = useState(false),
    [archive, setArchive] = useState<Notice | null>(null),
    [publishConfirm, setPublishConfirm] = useState(false),
    [teamsError, setTeamsError] = useState(""),
    [closeConfirm, setCloseConfirm] = useState(false);
  const newButtonRef = useRef<HTMLButtonElement>(null),
    titleRef = useRef<HTMLInputElement>(null),
    detailRef = useRef<HTMLElement>(null),
    key = useRef(""),
    requestSequence = useRef(0);
  const [dispatchEnabled, setDispatchEnabled] = useState<boolean | null>(null);
  const manager = role === "SUPER_ADMIN" || role === "CLUB_MANAGER" || role === "ADMIN" || (role === "COORDINATOR" || role === "ADMINISTRATIVE");
  useEffect(() => {
    let active = true;
    fetch("/api/teams", { cache: "no-store" })
      .then((r) => readJsonResponse<{ teams: Team[] }>(r))
      .then((x) => {
        if (active) setTeams(x.teams);
      })
      .catch(() => {
        if (active)
          setTeamsError(
            "Não foi possível carregar as equipas. Atualiza a página para tentar novamente.",
          );
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    const timer = setTimeout(() => {
      const params = new URLSearchParams({
        page: String(page),
        q,
        status,
        ...(team ? { teamId: team } : {}),
      });
      fetch("/api/announcements?" + params, {
        cache: "no-store",
        signal: controller.signal,
      })
        .then((r) =>
          readJsonResponse<{
            items: Notice[];
            total: number;
            emailDispatchEnabled: boolean;
          }>(r),
        )
        .then((x) => {
          if (controller.signal.aborted) return;
          if (page > Math.max(1, Math.ceil(x.total / 20))) {
            setPage(Math.max(1, Math.ceil(x.total / 20)));
            return;
          }
          if (!Array.isArray(x.items) || !Number.isInteger(x.total))
            throw new Error(
              "Não foi possível carregar a listagem. Tenta novamente.",
            );
          setItems(x.items);
          setTotal(x.total);
          setDispatchEnabled(x.emailDispatchEnabled);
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
  }, [page, q, status, team, reload]);
  useEffect(() => {
    if (editor) titleRef.current?.focus();
  }, [editor, editing?.id]);
  function compose(n?: Notice) {
    if (editor) {
      titleRef.current?.focus();
      return;
    }
    setEditing(n || null);
    setForm(
      n
        ? {
            title: n.title,
            body: n.body,
            audience: n.audience,
            teamId: n.teamId || "",
          }
        : { ...empty },
    );
    setEditor(true);
    setError("");
    setSuccess("");
    setPublishConfirm(false);
    setCloseConfirm(false);
    key.current = crypto.randomUUID();
  }
  async function loadDetail(id: string, p = 1) {
    const seq = ++requestSequence.current;
    setDetailLoading(true);
    setDetailError("");
    try {
      const data = await readJsonResponse<Detail>(
        await fetch(
          "/api/announcements/" + encodeURIComponent(id) + "?page=" + p,
          { cache: "no-store" },
        ),
      );
      if (!data.announcement || !Array.isArray(data.recipients))
        throw new Error(
          "Não foi possível carregar o detalhe. Tenta novamente.",
        );
      if (seq === requestSequence.current) {
        setDetail(data);
        setTimeout(() => detailRef.current?.focus(), 0);
      }
    } catch (e) {
      if (seq === requestSequence.current)
        setDetailError(
          e instanceof Error ? e.message : "Não foi possível abrir o aviso.",
        );
    } finally {
      if (seq === requestSequence.current) setDetailLoading(false);
    }
  }
  async function save(intent: "DRAFT" | "PUBLISH") {
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const response = await fetch(
        "/api/announcements" +
          (editing ? "/" + encodeURIComponent(editing.id) : ""),
        {
          method: editing ? "PATCH" : "POST",
          headers: {
            "Content-Type": "application/json",
            "Idempotency-Key": key.current,
          },
          body: JSON.stringify({
            ...form,
            intent,
            ...(editing ? { version: editing.version } : {}),
          }),
        },
      );
      const data = await readJsonResponse<{ id: string; status: string }>(
        response,
      );
      setEditor(false);
      setEditing(null);
      setPublishConfirm(false);
      setReload((x) => x + 1);
      setSuccess(
        data.status === "PUBLISHED"
          ? editing?.publishedAt
            ? "Edição guardada. Os emails anteriores não foram reenviados."
            : "Aviso publicado. Os emails foram colocados em fila; consulta o detalhe para acompanhar o envio."
          : "Rascunho guardado. Ainda não foram enviadas notificações ou emails.",
      );
      void loadDetail(data.id);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Não foi possível guardar o aviso.",
      );
    } finally {
      setSaving(false);
    }
  }
  async function action(
    n: Notice,
    kind: "ARCHIVE" | "RESTORE" | "RETRY_EMAIL",
  ) {
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      await readJsonResponse(
        await fetch("/api/announcements/" + encodeURIComponent(n.id), {
          method: kind === "ARCHIVE" ? "DELETE" : "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: kind, version: n.version }),
        }),
      );
      setArchive(null);
      setReload((x) => x + 1);
      setSuccess(
        kind === "ARCHIVE"
          ? "Aviso arquivado. Os registos foram preservados."
          : kind === "RESTORE"
            ? "Aviso restaurado. Nenhum email foi reenviado."
            : "Reenvio solicitado apenas para entregas falhadas elegíveis.",
      );
      if (detail?.announcement.id === n.id) void loadDetail(n.id, detail.page);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Não foi possível concluir a ação.",
      );
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className={"communication-page" + (editor ? " is-composing" : "")}>
      <div className="notice-heading">
        <div>
          <span className="notice-kicker">COMUNICAÇÃO DA ESCOLA</span>
          <h1>Gestão de avisos</h1>
          <p>
            Prepara mensagens, acompanha as publicações e consulta o envio por
            email.
          </p>
        </div>
        <button
          ref={newButtonRef}
          className="notice-primary"
          type="button"
          onClick={() => compose()}
        >
          Criar aviso
        </button>
      </div>
      {dispatchEnabled === false && (
        <Feedback kind="info">
          O envio por email está em pausa. As novas publicações ficam registadas
          e os emails aguardam ativação.
        </Feedback>
      )}
      {success && <Feedback kind="success">{success}</Feedback>}
      {error && (
        <Feedback kind="error">
          {error}{" "}
          <button type="button" onClick={() => setReload((x) => x + 1)}>
            Tentar novamente
          </button>
        </Feedback>
      )}
      {teamsError && <Feedback kind="error">{teamsError}</Feedback>}
      <div className="notice-toolbar" aria-label="Filtros de avisos">
        <label>
          Pesquisar avisos
          <input
            type="search"
            value={q}
            maxLength={160}
            placeholder="Título ou mensagem"
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
          />
        </label>
        <label>
          Estado
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="ACTIVE">Não arquivados</option>
            <option value="DRAFT">Rascunhos</option>
            <option value="PUBLISHED">Publicados</option>
            <option value="ARCHIVED">Arquivados</option>
            <option value="ALL">Todos</option>
          </select>
        </label>
        <label>
          Equipa
          <select
            value={team}
            onChange={(e) => {
              setTeam(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Todas as equipas</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className={"notice-workspace" + (editor ? " has-editor" : "")}>
        <div aria-busy={loading}>
          {loading ? (
            <p className="notice-loading" role="status">
              A carregar avisos…
            </p>
          ) : error ? (
            <div className="notice-empty">
              <p>
                A listagem está indisponível. Tenta novamente sem perder o
                formulário.
              </p>
            </div>
          ) : items.length === 0 ? (
            <div className="notice-empty">
              <h2>
                {q || team || status !== "ACTIVE"
                  ? "Não encontrámos avisos para estes filtros"
                  : "Ainda não existem avisos"}
              </h2>
              <p>
                {q || team || status !== "ACTIVE"
                  ? "Ajusta a pesquisa ou seleciona outro estado."
                  : "Cria um rascunho e revê os destinatários antes de publicar."}
              </p>
              <button type="button" onClick={() => compose()}>
                Criar aviso
              </button>
            </div>
          ) : (
            <ul className="notice-list">
              {items.map((n) => (
                <li key={n.id}>
                  <article className="notice-card">
                    <div className="notice-card-top">
                      <h2>
                        <button
                          type="button"
                          onClick={() => void loadDetail(n.id)}
                        >
                          {n.title}
                        </button>
                      </h2>
                      <span className={"notice-badge is-" + n.status}>
                        {noticeStates[n.status] || n.status}
                      </span>
                    </div>
                    <p className="notice-preview">{n.body}</p>
                    <dl className="notice-meta">
                      <div>
                        <dt>Destinatários</dt>
                        <dd>
                          {n.audience === "ALL"
                            ? "Toda a escola"
                            : n.team?.name || "Equipa"}{" "}
                          · {n._count.notifications} notificado(s)
                        </dd>
                      </div>
                      <div>
                        <dt>{n.publishedAt ? "Publicado" : "Criado"}</dt>
                        <dd>
                          <time dateTime={n.publishedAt || n.createdAt}>
                            {formatNoticeDate(n.publishedAt || n.createdAt)}
                          </time>
                        </dd>
                      </div>
                      <div>
                        <dt>Autor</dt>
                        <dd>{n.author.name || "Equipa SRA"}</dd>
                      </div>
                      <div>
                        <dt>Última alteração</dt>
                        <dd>{formatNoticeDate(n.updatedAt)}</dd>
                      </div>
                    </dl>
                    <p className="notice-delivery-summary">
                      {Object.entries(n.emailCounts).length
                        ? Object.entries(n.emailCounts)
                            .map(
                              ([s, c]) => (deliveryStates[s] || s) + ": " + c,
                            )
                            .join(" · ")
                        : n.status === "DRAFT"
                          ? "Email ainda não enviado"
                          : "Sem registos de email nesta publicação"}
                    </p>
                    <div className="notice-actions">
                      <button
                        type="button"
                        onClick={() => void loadDetail(n.id)}
                      >
                        Ver detalhe
                        <span className="notice-sr-only"> de {n.title}</span>
                      </button>
                      {!n.deletedAt && (manager || n.status === "DRAFT") && (
                        <button type="button" onClick={() => compose(n)}>
                          Editar
                          <span className="notice-sr-only"> {n.title}</span>
                        </button>
                      )}
                      {manager && (
                        <button
                          type="button"
                          disabled={saving}
                          className={n.deletedAt ? "" : "notice-danger"}
                          onClick={() =>
                            n.deletedAt
                              ? void action(n, "RESTORE")
                              : setArchive(n)
                          }
                        >
                          {n.deletedAt ? "Restaurar" : "Arquivar"}
                          <span className="notice-sr-only"> {n.title}</span>
                        </button>
                      )}
                    </div>
                  </article>
                </li>
              ))}
            </ul>
          )}
          {!loading && !error && (
            <Pagination
              page={page}
              total={total}
              pageSize={20}
              onChange={setPage}
            />
          )}
        </div>
        {editor && (
          <section
            className="notice-panel notice-editor"
            aria-labelledby="notice-editor-title"
          >
            <div className="notice-detail-heading">
              <h2 id="notice-editor-title">
                {editing ? "Editar aviso" : "Novo aviso"}
              </h2>
              <button
                type="button"
                disabled={saving}
                onClick={() => setCloseConfirm(true)}
              >
                Fechar
              </button>
            </div>
            {closeConfirm && (
              <div className="notice-confirm" role="alert">
                <p>
                  Fechar o formulário? As alterações que ainda não guardaste
                  serão perdidas.
                </p>
                <div className="notice-actions">
                  <button
                    type="button"
                    onClick={() => {
                      setEditor(false);
                      setCloseConfirm(false);
                      newButtonRef.current?.focus();
                    }}
                  >
                    Descartar alterações
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCloseConfirm(false);
                      titleRef.current?.focus();
                    }}
                  >
                    Continuar a editar
                  </button>
                </div>
              </div>
            )}
            <form
              className="notice-form"
              onSubmit={(e) => {
                e.preventDefault();
                void save("DRAFT");
              }}
            >
              <label>
                Título
                <input
                  ref={titleRef}
                  required
                  maxLength={160}
                  value={form.title}
                  onChange={(e) => {
                    setForm({ ...form, title: e.target.value });
                    setPublishConfirm(false);
                  }}
                />
              </label>
              <label>
                Mensagem
                <textarea
                  required
                  maxLength={3000}
                  rows={7}
                  value={form.body}
                  onChange={(e) => {
                    setForm({ ...form, body: e.target.value });
                    setPublishConfirm(false);
                  }}
                />
              </label>
              <div className="notice-field-meta">
                <span>Texto simples, sem formatação HTML.</span>
                <span>{form.body.length}/3000</span>
              </div>
              <label>
                Destinatários
                <select
                  disabled={!!editing?.publishedAt}
                  value={form.audience}
                  onChange={(e) => {
                    setForm({
                      ...form,
                      audience: e.target.value as "TEAM" | "ALL",
                    });
                    setPublishConfirm(false);
                  }}
                >
                  <option value="TEAM">Uma equipa</option>
                  {manager && (
                    <option value="ALL">Todos os utilizadores ativos</option>
                  )}
                </select>
              </label>
              {form.audience === "TEAM" && (
                <label>
                  Equipa
                  <select
                    required
                    disabled={!!editing?.publishedAt || !!teamsError}
                    value={form.teamId}
                    onChange={(e) => {
                      setForm({ ...form, teamId: e.target.value });
                      setPublishConfirm(false);
                    }}
                  >
                    <option value="">Seleciona uma equipa</option>
                    {teams.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <p className="notice-form-help">
                {editing?.publishedAt
                  ? "A edição atualiza o aviso na aplicação. Os destinatários e os emails já enviados são preservados; para uma nova comunicação, cria outro aviso."
                  : "Ao publicar, os utilizadores ativos da equipa, os seus encarregados e a coordenação recebem uma notificação e um email. Os rascunhos não são enviados."}
              </p>
              <div className="notice-actions">
                <button
                  className="notice-primary"
                  type="submit"
                  disabled={saving || !!teamsError}
                >
                  {saving
                    ? "A guardar…"
                    : editing?.publishedAt
                      ? "Guardar edição"
                      : "Guardar rascunho"}
                </button>
                {!editing?.publishedAt && (
                  <button
                    type="button"
                    disabled={
                      saving ||
                      !form.title.trim() ||
                      !form.body.trim() ||
                      (form.audience === "TEAM" && !form.teamId)
                    }
                    onClick={() => setPublishConfirm(true)}
                  >
                    Rever publicação
                  </button>
                )}
              </div>
              {publishConfirm && (
                <div className="notice-confirm">
                  <strong>Confirmar publicação</strong>
                  <p>
                    Enviar “{form.title}” para{" "}
                    {form.audience === "ALL"
                      ? "todos os utilizadores ativos"
                      : teams.find((t) => t.id === form.teamId)?.name ||
                        "a equipa selecionada"}
                    ? Os emails entram numa fila de envio e não podem ser
                    recolhidos após aceitação pelo fornecedor.
                  </p>
                  <div className="notice-actions">
                    <button
                      type="button"
                      className="notice-primary"
                      disabled={saving}
                      onClick={() => void save("PUBLISH")}
                    >
                      Publicar e enviar
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => setPublishConfirm(false)}
                    >
                      Continuar a editar
                    </button>
                  </div>
                </div>
              )}
            </form>
          </section>
        )}
      </div>
      {archive && (
        <section
          className="notice-confirm"
          role="alert"
          aria-label="Confirmar arquivo"
        >
          <h2>Arquivar “{archive.title}”?</h2>
          <p>
            O aviso deixa de aparecer nas notificações. Os registos de envio são
            preservados e os emails já aceites ou em processamento não podem ser
            recolhidos.
          </p>
          <div className="notice-actions">
            <button
              type="button"
              className="notice-danger"
              disabled={saving}
              onClick={() => void action(archive, "ARCHIVE")}
            >
              Confirmar arquivo
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => setArchive(null)}
            >
              Cancelar
            </button>
          </div>
        </section>
      )}
      {detailLoading && (
        <p className="notice-loading" role="status">
          A carregar detalhe…
        </p>
      )}
      {detailError && <Feedback kind="error">{detailError}</Feedback>}
      {detail && !detailLoading && (
        <section
          className="notice-panel notice-detail"
          tabIndex={-1}
          ref={detailRef}
          aria-labelledby="notice-detail-title"
        >
          <div className="notice-detail-heading">
            <div>
              <span className="notice-kicker">
                DETALHE DO AVISO · VERSÃO {detail.announcement.version}
              </span>
              <h2 id="notice-detail-title">{detail.announcement.title}</h2>
            </div>
            <button
              type="button"
              onClick={() => {
                requestSequence.current++;
                setDetail(null);
              }}
            >
              Fechar detalhe
            </button>
          </div>
          <p className="notice-body">{detail.announcement.body}</p>
          <p className="notice-form-help">
            Publicado: {formatNoticeDate(detail.announcement.publishedAt)} ·
            Alterado: {formatNoticeDate(detail.announcement.updatedAt)}
          </p>
          <h3>Destinatários e envio</h3>
          <p className="notice-form-help">
            “Aceite pelo fornecedor” não significa entregue. As entregas SMTP
            não confirmam leitura nem chegada à caixa de entrada. Emails
            enviados referem-se à versão indicada.
          </p>
          <div className="notice-table-wrap">
            <table className="notice-table">
              <caption className="notice-sr-only">
                Destinatários e estado de envio de {detail.announcement.title}
              </caption>
              <thead>
                <tr>
                  <th scope="col">Destinatário</th>
                  <th scope="col">Notificação</th>
                  <th scope="col">Email</th>
                  <th scope="col">Envio / entrega</th>
                  <th scope="col">Tentativas / versão</th>
                </tr>
              </thead>
              <tbody>
                {detail.recipients.map((r) => (
                  <tr key={r.userId}>
                    <td>
                      {r.name || "Utilizador"}
                      {r.email && (
                        <>
                          <br />
                          {r.email}
                        </>
                      )}
                    </td>
                    <td>{r.readAt ? "Lida" : "Por ler"}</td>
                    <td>
                      {r.delivery
                        ? deliveryStates[r.delivery.status] || r.delivery.status
                        : "Sem envio por email"}
                    </td>
                    <td>
                      {r.delivery ? (
                        <>
                          {r.delivery.acceptedAt
                            ? "Aceite: " +
                              formatNoticeDate(r.delivery.acceptedAt)
                            : "—"}
                          {r.delivery.deliveredAt && (
                            <>
                              <br />
                              {"Entregue: " +
                                formatNoticeDate(r.delivery.deliveredAt)}
                            </>
                          )}
                        </>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td>
                      {r.delivery
                        ? r.delivery.attempts +
                          " tentativa(s) · v" +
                          r.delivery.announcementVersion
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!detail.recipients.length && (
            <p>
              Ainda não existem destinatários. Os rascunhos não são enviados.
            </p>
          )}
          <Pagination
            page={detail.page}
            total={detail.total}
            pageSize={detail.pageSize}
            onChange={(p) => void loadDetail(detail.announcement.id, p)}
            busy={detailLoading}
          />
          {detail.canManage && detail.announcement.status === "PUBLISHED" && (
            <div className="notice-actions">
              <button
                type="button"
                disabled={saving}
                onClick={() => void action(detail.announcement, "RETRY_EMAIL")}
              >
                Tentar novamente emails falhados
              </button>
              <p className="notice-form-help">
                Não reenvia emails aceites, entregues ou com resultado por
                confirmar.
              </p>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
