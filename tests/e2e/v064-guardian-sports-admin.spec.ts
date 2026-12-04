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

test('v0.64 Guardian cannot call administrative sports APIs directly', async ({ page }) => {
  await page.goto('/__test__/session?role=GUARDIAN');
  for (const endpoint of ['/api/admin/athletes', '/api/admin/teams', '/api/admin/assignments', '/api/admin/seasons', '/api/admin/game-models']) {
    const response = await page.request.get(endpoint);
    expect(response.status(), endpoint).toBe(403);
  }
});

test('v0.64 Guardian navigation does not expose sports administration on desktop or mobile', async ({ page }, info) => {
  await page.goto('/__test__/session?role=GUARDIAN');
  await page.goto('/meus-atletas');
  if (info.project.name === 'mobile') await page.getByRole('button', { name: 'Abrir menu' }).click();
  const sidebar = page.locator('#sra-mobile-navigation');
  await expect(sidebar.locator('a[href^="/admin/desporto"]')).toHaveCount(0);
  await expect(sidebar.getByRole('link', { name: 'Os meus atletas' })).toBeVisible();
});
