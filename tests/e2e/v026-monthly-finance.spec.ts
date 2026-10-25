import { test, expect } from '@playwright/test';

test('finance manager can activate monthly charges on desktop and mobile', async ({ page }) => {
  await page.goto('/__test__/session?role=ADMIN');
  await page.goto('/financeiro');
  const action = page.getByRole('button', { name: 'Atualizar mensalidades do mês' });
  await expect(action).toBeVisible();
  await action.click();
  await expect(page.getByRole('status').filter({ hasText: /mensalidades atualizadas|mensalidade\(s\) passaram/i })).toBeVisible();
  const sizes = await page.evaluate(() => ({ viewport: innerWidth, scroll: document.documentElement.scrollWidth }));
  expect(sizes.scroll).toBeLessThanOrEqual(sizes.viewport + 1);
});

test('guardian and coach cannot activate finance charges', async ({ page }) => {
  for (const role of ['GUARDIAN', 'COACH']) {
    await page.goto('/__test__/session?role=' + role);
    const response = await page.request.post('/api/finance/activate-month');
    expect(response.status()).toBe(403);
  }
});

test('scheduled activation rejects unauthenticated calls', async ({ page }) => {
  const response = await page.request.get('/api/finance/monthly-worker');
  expect(response.status()).toBe(401);
});
