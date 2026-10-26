import { expect, test } from '@playwright/test';

// v0.28: read-only public smoke coverage across desktop, tablet and mobile.
// Never submit credentials or perform writes in these tests.
test('public landing page renders and links to the reserved area', async ({ page }) => {
  const response = await page.goto('/');
  expect(response?.status()).toBe(200);
  await expect(page.getByRole('heading', { name: /Formar atletas/i })).toBeVisible();
  await expect(page.getByRole('link', { name: /Entrar na área reservada/i })).toHaveAttribute('href', '/area-reservada');
  const widths = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth,
  }));
  expect(widths.content, 'landing page should not overflow horizontally').toBeLessThanOrEqual(widths.viewport + 1);
});

test('login page renders accessible fields without submitting credentials', async ({ page }) => {
  const response = await page.goto('/login');
  expect(response?.status()).toBe(200);
  await expect(page.getByRole('heading', { name: 'Entrar na área reservada' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Email' })).toBeVisible();
  await expect(page.getByLabel('Palavra-passe')).toHaveAttribute('type', 'password');
  await expect(page.getByRole('link', { name: /Esqueceu-se da palavra-passe/i })).toHaveAttribute('href', '/recuperar-password');
  const widths = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth,
  }));
  expect(widths.content, 'login page should not overflow horizontally').toBeLessThanOrEqual(widths.viewport + 1);
});

test('password recovery renders a guarded form without sending a reset request', async ({ page }) => {
  let writes = 0;
  page.on('request', request => {
    if (request.url().includes('/api/auth/forgot-password') && request.method() !== 'GET') writes++;
  });
  const response = await page.goto('/recuperar-password');
  expect(response?.status()).toBe(200);
  await expect(page.getByRole('heading', { name: 'Recuperar palavra-passe' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Email' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Enviar instruções' })).toBeDisabled();
  const widths = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth,
  }));
  expect(widths.content).toBeLessThanOrEqual(widths.viewport + 1);
  expect(writes).toBe(0);
});
