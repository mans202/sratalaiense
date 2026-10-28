export type NoticeActor = { id: string; role: string };
export type NoticeInput = {
  title: string;
  body: string;
  audience: "TEAM" | "ALL";
  teamId: string | null;
  intent: "DRAFT" | "PUBLISH";
};
export class NoticeError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export function managesNotices(role: string) {
  return role === "SUPER_ADMIN" || role === "CLUB_MANAGER" || role === "ADMIN" || (role === "COORDINATOR" || role === "ADMINISTRATIVE");
}
export function authorsNotices(role: string) {
  return managesNotices(role) || role === "COACH";
}
export function parseNotice(value: unknown): NoticeInput {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new NoticeError("Preenche os campos do aviso.");
  const v = value as Record<string, unknown>;
  const title = typeof v.title === "string" ? v.title.trim() : "",
    body = typeof v.body === "string" ? v.body.trim() : "";
  if (!title || title.length > 160)
    throw new NoticeError("O título deve ter entre 1 e 160 caracteres.");
  if (!body || body.length > 3000)
    throw new NoticeError("A mensagem deve ter entre 1 e 3000 caracteres.");
  if (v.audience !== "TEAM" && v.audience !== "ALL")
    throw new NoticeError("Seleciona os destinatários do aviso.");
  const teamId = typeof v.teamId === "string" ? v.teamId.trim() : "";
  if (v.audience === "TEAM" && (!teamId || teamId.length > 100))
    throw new NoticeError("Seleciona uma equipa válida.");
  if (v.intent !== undefined && v.intent !== "DRAFT" && v.intent !== "PUBLISH")
    throw new NoticeError("Ação inválida.");
  return {
    title,
    body,
    audience: v.audience,
    teamId: v.audience === "ALL" ? null : teamId,
    intent: v.intent === "PUBLISH" ? "PUBLISH" : "DRAFT",
  };
}
export function canPublish(role: string, audience: string, assigned: boolean) {
  return (
    managesNotices(role) ||
    (audience === "TEAM" && role === "COACH" && assigned)
  );
}
export function canEditNotice(
  actor: NoticeActor,
  notice: { authorId: string; status: string },
  assigned: boolean,
) {
  return (
    managesNotices(actor.role) ||
    (actor.role === "COACH" &&
      notice.authorId === actor.id &&
      notice.status === "DRAFT" &&
      assigned)
  );
}
export function parsePage(value: string | null) {
  const n = Number(value || 1);
  if (!Number.isSafeInteger(n) || n < 1 || n > 100000)
    throw new NoticeError("Página inválida.");
  return n;
}
export function requestKey(value: string | null) {
  if (!value || !/^[a-zA-Z0-9_-]{8,120}$/.test(value))
    throw new NoticeError(
      "Identificador do pedido inválido. Atualiza a página e tenta novamente.",
    );
  return value;
}
