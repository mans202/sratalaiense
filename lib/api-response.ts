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

export async function readDashboardResponse<T>(response: Response): Promise<T> {
  const data = await readJsonResponse<unknown>(response);
  if (!data || typeof data !== 'object' || Array.isArray(data) ||
      !('counts' in data) || !data.counts || typeof data.counts !== 'object' ||
      !('availableSeasons' in data) || !Array.isArray(data.availableSeasons) ||
      !('seasons' in data) || !Array.isArray(data.seasons) ||
      !('recent' in data) || !Array.isArray(data.recent)) {
    throw Error('Os indicadores recebidos estão incompletos. Tenta novamente.');
  }
  return data as T;
}
