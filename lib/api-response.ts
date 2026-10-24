export async function readJsonResponse<T>(response: Response): Promise<T> {
  const raw = await response.text();
  let data: unknown;
  try {
    data = raw ? JSON.parse(raw) : null;
  } catch {
    throw new Error(
      "Não foi possível interpretar a resposta. Tenta novamente.",
    );
  }
  if (!response.ok) {
    const message =
      data &&
      typeof data === "object" &&
      "error" in data &&
      typeof data.error === "string"
        ? data.error
        : "Não foi possível concluir o pedido. Tenta novamente.";
    throw new Error(message);
  }
  if (!data || typeof data !== "object")
    throw new Error("Não foi possível carregar os dados. Tenta novamente.");
  return data as T;
}
