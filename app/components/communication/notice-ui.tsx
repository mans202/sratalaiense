"use client";
export const noticeStates: Record<string, string> = {
  DRAFT: "Rascunho",
  PUBLISHED: "Publicado",
  ARCHIVED: "Arquivado",
};
export const deliveryStates: Record<string, string> = {
  PENDING: "Em fila",
  PROCESSING: "A enviar",
  RETRY: "Nova tentativa agendada",
  ACCEPTED: "Aceite pelo fornecedor",
  DELIVERED: "Entregue",
  BOUNCED: "Devolvido",
  FAILED: "Falhou",
  UNKNOWN: "Envio por confirmar",
  CANCELLED: "Cancelado",
};
export const formatNoticeDate = (value: string | null) =>
  value
    ? new Date(value).toLocaleString("pt-PT", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "—";
export function Feedback({
  kind,
  children,
}: {
  kind: "error" | "success" | "info";
  children: React.ReactNode;
}) {
  return (
    <div
      className={"notice-feedback is-" + kind}
      role={kind === "error" ? "alert" : "status"}
    >
      <strong>
        {kind === "error"
          ? "Não foi possível concluir. "
          : kind === "success"
            ? "Concluído. "
            : ""}
      </strong>
      {children}
    </div>
  );
}
export function Pagination({
  page,
  total,
  pageSize,
  onChange,
  busy = false,
}: {
  page: number;
  total: number;
  pageSize: number;
  onChange: (page: number) => void;
  busy?: boolean;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <nav className="notice-pagination" aria-label="Paginação">
      <span aria-live="polite">
        {total} resultado{total === 1 ? "" : "s"} · Página {page} de {pages}
      </span>
      <div>
        <button
          type="button"
          disabled={busy || page === 1}
          onClick={() => onChange(page - 1)}
        >
          Anterior
        </button>
        <button
          type="button"
          disabled={busy || page >= pages}
          onClick={() => onChange(page + 1)}
        >
          Seguinte
        </button>
      </div>
    </nav>
  );
}
