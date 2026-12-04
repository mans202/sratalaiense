import { test, expect } from '@playwright/test';

for (const path of [
  '/admin/desporto',
  '/admin/desporto/planeamento',
  '/admin/desporto/modelo-jogo',
  '/admin/desporto/coordenacao',
  '/admin/desporto/historico',
  '/admin/desporto/equipamento',
]) {
  test(`v0.64 Guardian is redirected away from ${path}`, async ({ page }) => {
    await page.goto('/__test__/session?role=GUARDIAN');
    await page.goto(path);
    await expect(page).toHaveURL(/\/area-reservada(?:\?|$)/);
  });
}
