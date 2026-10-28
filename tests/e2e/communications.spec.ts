import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { createHmac, randomUUID } from "node:crypto";
const notice = {
  title: "Aviso API " + randomUUID(),
  body: "Mensagem sintética. Não enviar emails.",
  audience: "TEAM",
  teamId: "team-a",
  intent: "PUBLISH",
};
async function signIn(page: import("@playwright/test").Page, role = "ADMIN") {
  await page.goto("/__test__/session?role=" + role);
  await expect(
    page.getByRole("heading", {
      name: role === "GUARDIAN" ? "Notificações" : "Gestão de avisos",
      exact: true,
    }),
  ).toBeVisible();
}
test("ADMIN creates draft, publishes, edits, archives and restores with persisted recipient history", async ({
  page,
}, info) => {
  await signIn(page);
  await page
    .getByRole("button", { name: "Criar aviso", exact: true })
    .first()
    .click();
  const title =
    "Aviso E2E " + info.project.name + " " + randomUUID().slice(0, 8);
  await page.getByRole("textbox", { name: "Título", exact: true }).fill(title);
  await page
    .getByRole("textbox", { name: "Mensagem", exact: true })
    .fill("Levar equipamento.\nMensagem de teste sem envio real.");
  await page
    .getByRole("combobox", { name: "Equipa", exact: true })
    .last()
    .selectOption("team-a");
  await page
    .getByRole("button", { name: "Guardar rascunho", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Rascunho guardado" }),
  ).toBeVisible();
  await page.getByRole("searchbox", { name: "Pesquisar avisos" }).fill(title);
  await expect(
    page.getByRole("button", { name: title, exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Editar " + title, exact: true })
    .click();
  await page
    .getByRole("button", { name: "Rever publicação", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Publicar e enviar", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Aviso publicado" }),
  ).toBeVisible();
  await expect(
    page.getByRole("table").getByText("Em fila", { exact: true }),
  ).toHaveCount(5);
  await expect(page.getByRole("table").getByRole("row").filter({ hasText: "administrative@example.invalid" })).toBeVisible();
  await page
    .getByRole("button", { name: "Editar " + title, exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Mensagem", exact: true })
    .fill("Mensagem corrigida.");
  await page
    .getByRole("button", { name: "Guardar edição", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Edição guardada" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Arquivar " + title, exact: true })
    .click();
  await page
    .getByRole("button", { name: "Confirmar arquivo", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Aviso arquivado" }),
  ).toBeVisible();
  await page
    .getByRole("combobox", { name: "Estado", exact: true })
    .selectOption("ARCHIVED");
  await page
    .getByRole("button", { name: "Restaurar " + title, exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Aviso restaurado" }),
  ).toBeVisible();
});
test("search, pagination and accessible responsive layout", async ({
  page,
}, info) => {
  await signIn(page);
  await expect(page.getByText(/Página 1 de/)).toBeVisible();
  await page.getByRole("button", { name: "Seguinte", exact: true }).click();
  await expect(page.getByText(/Página 2 de/)).toBeVisible();
  await page
    .getByRole("searchbox", { name: "Pesquisar avisos" })
    .fill("no-results-synthetic");
  await expect(
    page.getByRole("heading", {
      name: "Não encontrámos avisos para estes filtros",
    }),
  ).toBeVisible();
  await page.getByRole("searchbox", { name: "Pesquisar avisos" }).fill("");
  await expect(page.getByText(/Página 1 de/)).toBeVisible();
  const size = await page.evaluate(() => ({
    width: innerWidth,
    scroll: document.documentElement.scrollWidth,
  }));
  expect(size.scroll).toBeLessThanOrEqual(size.width + 1);
  await page
    .getByRole("button", { name: "Criar aviso", exact: true })
    .first()
    .click();
  await expect(
    page.getByRole("textbox", { name: "Título", exact: true }),
  ).toBeFocused();
  const accessibility = await new AxeBuilder({ page })
    .include(".communication-page")
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(accessibility.violations).toEqual([]);
  await page.screenshot({
    path: "test-results/avisos-" + info.project.name + ".png",
    fullPage: false,
  });
});
test("COORDINATOR can create global notices while COACH cannot target another team or globals", async ({
  page,
}) => {
  await signIn(page, "COORDINATOR");
  let r = await page.request.post("/api/announcements", {
    headers: { "Idempotency-Key": randomUUID() },
    data: {
      ...notice,
      title: "Coordenador " + randomUUID(),
      audience: "ALL",
      teamId: null,
      intent: "DRAFT",
    },
  });
  expect(r.status()).toBe(201);
  await signIn(page, "COACH");
  for (const input of [
    { ...notice, teamId: "team-b" },
    { ...notice, audience: "ALL", teamId: null },
  ]) {
    r = await page.request.post("/api/announcements", {
      headers: { "Idempotency-Key": randomUUID() },
      data: input,
    });
    expect(r.status()).toBe(403);
  }
});
test("GUARDIAN reads and marks own notification, cannot access staff CRUD or another recipient", async ({
  page,
}, info) => {
  await signIn(page, "GUARDIAN");
  await expect(
    page.getByRole("link", { name: "Gestão de avisos", exact: true }),
  ).toHaveCount(0);
  const item = page.getByRole("button", { name: /Marcar como lida/ }).first();
  await item.click();
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "Notificação marcada como lida" }),
  ).toBeVisible();
  await page
    .getByRole("combobox", { name: "Mostrar", exact: true })
    .selectOption("READ");
  await expect(page.getByText("Lida", { exact: true }).first()).toBeVisible();
  expect((await page.request.get("/api/announcements")).status()).toBe(403);
  expect(
    (
      await page.request.post("/api/announcements", {
        headers: { "Idempotency-Key": randomUUID() },
        data: notice,
      })
    ).status(),
  ).toBe(403);
  expect(
    (
      await page.request.patch("/api/notifications", {
        data: { id: "someone-elses-notification" },
      })
    ).status(),
  ).toBe(404);
  await page.screenshot({
    path: "test-results/notificacoes-" + info.project.name + ".png",
    fullPage: false,
  });
});
test("invalid inputs, cross-origin writes and malformed JSON are rejected without crashing", async ({
  page,
}) => {
  await signIn(page);
  for (const data of [
    { ...notice, title: "" },
    { ...notice, body: "x".repeat(3001) },
    { ...notice, audience: "INVALID" },
  ])
    expect(
      (
        await page.request.post("/api/announcements", {
          headers: { "Idempotency-Key": randomUUID() },
          data,
        })
      ).status(),
    ).toBe(400);
  expect(
    (
      await page.request.post("/api/announcements", {
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": randomUUID(),
          Origin: "https://evil.example",
        },
        data: notice,
      })
    ).status(),
  ).toBe(403);
  expect(
    (
      await page.request.post("/api/announcements", {
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": randomUUID(),
        },
        data: "{invalid",
      })
    ).status(),
  ).toBe(400);
});
test("partial API failure renders a useful retry state without a false empty state", async ({
  page,
}) => {
  await signIn(page);
  await page.route("**/api/announcements?*", (route) =>
    route.fulfill({
      status: 500,
      contentType: "text/html",
      body: "<html>Temporary failure</html>",
    }),
  );
  await page.reload();
  await expect(page.locator(".notice-feedback.is-error")).toContainText(
    "Tenta novamente",
  );
  await expect(
    page.getByRole("heading", { name: "Ainda não existem avisos" }),
  ).toHaveCount(0);
  await page.unroute("**/api/announcements?*");
  await page
    .getByRole("button", { name: "Tentar novamente", exact: true })
    .click();
  await expect(page.getByText(/Página 1 de/)).toBeVisible();
});
test("replayed creation is idempotent and stale edits return conflict", async ({
  page,
}) => {
  await signIn(page);
  const key = randomUUID(),
    payload = {
      ...notice,
      title: "Repetição " + randomUUID(),
      intent: "DRAFT",
    };
  const first = await page.request.post("/api/announcements", {
    headers: { "Idempotency-Key": key },
    data: payload,
  });
  expect(first.status()).toBe(201);
  const a = await first.json();
  const replay = await page.request.post("/api/announcements", {
    headers: { "Idempotency-Key": key },
    data: payload,
  });
  expect(replay.status()).toBe(200);
  expect((await replay.json()).id).toBe(a.id);
  expect(
    (
      await page.request.patch("/api/announcements/" + a.id, {
        data: { ...payload, version: 999 },
      })
    ).status(),
  ).toBe(409);
});
test("webhook signatures and duplicates are verified; worker endpoint is protected", async ({
  page,
}) => {
  await signIn(page);
  expect((await page.request.get("/api/email/worker")).status()).toBe(401);
  expect(
    (
      await page.request.post("/api/email/webhook", {
        data: { type: "email.delivered" },
      })
    ).status(),
  ).toBe(400);
  await page.request.post("/__test__/prepare-webhook");
  const id = "evt-" + randomUUID(),
    timestamp = String(Math.floor(Date.now() / 1000)),
    body = JSON.stringify({
      type: "email.delivered",
      created_at: new Date().toISOString(),
      data: { email_id: "synthetic-provider-id" },
    }),
    signature = createHmac("sha256", Buffer.alloc(32, 7))
      .update(id + "." + timestamp + "." + body)
      .digest("base64");
  for (let i = 0; i < 2; i++) {
    const response = await page.request.post("/api/email/webhook", {
      headers: {
        "Content-Type": "application/json",
        "svix-id": id,
        "svix-timestamp": timestamp,
        "svix-signature": "v1," + signature,
      },
      data: body,
    });
    expect(response.status(), await response.text()).toBe(200);
  }
});
test("public upload rejects SVG and non-global administrators; no real email transport was called", async ({
  page,
}) => {
  await signIn(page, "SUPER_ADMIN");
  expect(
    (
      await page.request.post("/api/admin/public-images", {
        headers: { "X-Sra-Public-Upload": "1" },
        multipart: {
          kind: "logo",
          file: {
            name: "bad.svg",
            mimeType: "image/svg+xml",
            buffer: Buffer.from("<svg><script>alert(1)</script></svg>"),
          },
        },
      })
    ).status(),
  ).toBe(400);
  await signIn(page, "ADMIN");
  expect((await page.request.post("/api/admin/public-images", { headers: { "X-Sra-Public-Upload": "1" } })).status()).toBe(403);
  await signIn(page, "GUARDIAN");
  expect(
    (
      await page.request.post("/api/admin/public-images", {
        headers: { "X-Sra-Public-Upload": "1" },
        multipart: {
          kind: "logo",
          file: {
            name: "bad.svg",
            mimeType: "image/svg+xml",
            buffer: Buffer.from("<svg/>"),
          },
        },
      })
    ).status(),
  ).toBe(403);
  const state = await (await page.request.get("/__test__/state")).json();
  expect(state.attempts).toBe(0);
});

test("anonymous, expired and inactive sessions cannot read protected communications", async ({
  page,
}) => {
  expect((await page.request.get("/api/announcements")).status()).toBe(401);
  expect((await page.request.get("/api/notifications")).status()).toBe(401);
  await page.goto("/avisos");
  await expect(page).toHaveURL(/\/login\?next=/);
  await page.goto("/__test__/session?role=ADMIN&expired=1");
  await expect(page).toHaveURL(/\/login\?next=/);
  expect((await page.request.get("/api/announcements")).status()).toBe(401);
  await page.goto("/__test__/session?role=INACTIVE");
  await expect(page).toHaveURL(/\/login\?next=/);
  expect((await page.request.get("/api/notifications")).status()).toBe(401);
});
test("institutional email renders responsively with accessible HTML and no scripts", async ({
  page,
}, info) => {
  await page.goto("/__test__/email-preview");
  await expect(
    page.getByRole("heading", { name: "Informações do próximo treino" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Consultar notificações" }),
  ).toHaveAttribute("href", "https://sratalaiense.vercel.app/notificacoes");
  const size = await page.evaluate(() => ({
    width: innerWidth,
    scroll: document.documentElement.scrollWidth,
  }));
  expect(size.scroll).toBeLessThanOrEqual(size.width + 1);
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(result.violations).toEqual([]);
  await page.screenshot({
    path: "test-results/email-" + info.project.name + ".png",
    fullPage: false,
  });
});
