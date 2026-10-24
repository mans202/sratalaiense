import { NextResponse } from "next/server";
import { NoticeError } from "./announcement-policy";
export function mutationGuard(req: Request) {
  const origin = req.headers.get("origin");
  const requestUrl = new URL(req.url);
  const expectedOrigin =
    requestUrl.protocol + "//" + (req.headers.get("host") || requestUrl.host);
  if (origin && origin !== expectedOrigin)
    throw new NoticeError("Origem do pedido não autorizada.", 403);
  if (
    !req.headers
      .get("content-type")
      ?.toLowerCase()
      .startsWith("application/json")
  )
    throw new NoticeError("O pedido deve conter dados JSON.", 415);
}
export function noticeFailure(error: unknown) {
  if (error instanceof SyntaxError)
    return NextResponse.json(
      { error: "O pedido contém dados inválidos." },
      { status: 400 },
    );
  if (error instanceof NoticeError)
    return NextResponse.json(
      { error: error.message },
      { status: error.status },
    );
  const code =
    error && typeof error === "object" && "code" in error
      ? String(error.code)
      : "";
  if (code === "P2034" || code === "P2002")
    return NextResponse.json(
      {
        error:
          "O aviso está a ser atualizado. Atualiza a listagem e tenta novamente.",
      },
      { status: 409 },
    );
  console.error("[notices] request_failed", {
    type: error instanceof Error ? error.name : "UnknownError",
  });
  return NextResponse.json(
    { error: "Não foi possível concluir o pedido. Tenta novamente." },
    { status: 500 },
  );
}
