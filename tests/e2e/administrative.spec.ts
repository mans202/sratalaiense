import { test, expect } from '@playwright/test';

test('administrative can use existing coordinator pages and APIs without acquiring administrator privileges', async ({ page }) => {
  await page.goto('/__test__/session?role=ADMINISTRATIVE');
  for (const endpoint of [
    '/api/admin/users', '/api/admin/teams', '/api/admin/assignments',
    '/api/evaluation-athletes', '/api/teams', '/api/trainings',
    '/api/finance/athletes', '/api/finance/validations',
    '/api/athletes/athlete-a/training-summary',
  ]) {
    const response = await page.request.get(endpoint);
    expect(response.status(), endpoint).toBe(200);
  }
  const forbidden = await page.request.patch('/api/admin/users/test-admin', { data: { role: 'GUARDIAN' } });
  expect(forbidden.status()).toBe(403);
  const selfDemotion = await page.request.patch('/api/admin/users/test-administrative', { data: { role: 'GUARDIAN' } });
  expect(selfDemotion.status()).toBe(403);
  await page.goto('/admin/utilizadores');
  await expect(page.getByRole('heading', { name: 'Gestão de utilizadores' })).toBeVisible();
  await expect(page.getByRole('option', { name: 'Administrativo', exact: true }).first()).toBeAttached();
  await page.goto('/treinos');
  await expect(page.getByRole('heading', { name: 'Acesso reservado', exact: true })).toHaveCount(0);
  await page.goto('/financeiro/validacoes');
  await expect(page.getByRole('heading', { name: /Validar pagamentos|Validação de pagamentos/ })).toBeVisible();
  const width = await page.evaluate(() => ({ viewport: innerWidth, document: document.documentElement.scrollWidth }));
  expect(width.document).toBeLessThanOrEqual(width.viewport + 1);
});
