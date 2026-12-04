import { test, expect } from "@playwright/test";

test.describe("v0.63 — preferências de email de atividade", () => {
  test("permite ao utilizador gerir apenas a sua preferência", async ({ page }) => {
    const patches: Array<{ activityEmailEnabled: boolean }> = [];
    await page.goto("/__test__/session?role=GUARDIAN");
    await page.route("**/api/notifications/preferences", async (route) => {
      if (route.request().method() === "GET") {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ activityEmailEnabled: false }),
        });
        return;
      }
      patches.push(JSON.parse(route.request().postData() || "{}"));
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ activityEmailEnabled: true, cancelled: 0 }),
      });
    });

    await page.goto("/notificacoes/preferencias");
    await expect(page.getByRole("heading", { name: "Preferências de email" })).toBeVisible();
    const preference = page.getByRole("checkbox", { name: /Receber notificações desportivas por email/ });
    await expect(preference).not.toBeChecked();
    await preference.check();
    await page.getByRole("button", { name: "Guardar preferência" }).click();
    await expect(page.getByRole("status")).toContainText("Preferência guardada");
    expect(patches).toEqual([{ activityEmailEnabled: true }]);
  });

  test("mantém a página utilizável em ecrãs móveis sem scroll horizontal", async ({ page }) => {
    await page.goto("/__test__/session?role=GUARDIAN");
    await page.route("**/api/notifications/preferences", (route) => route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ activityEmailEnabled: false }),
    }));
    await page.goto("/notificacoes/preferencias");
    await expect(page.getByRole("heading", { name: "Preferências de email" })).toBeVisible();
    const dimensions = await page.evaluate(() => ({
      width: window.innerWidth,
      scroll: document.documentElement.scrollWidth,
    }));
    expect(dimensions.scroll).toBeLessThanOrEqual(dimensions.width + 1);
  });
});
