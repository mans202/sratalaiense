import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';

test('finance dashboard, search, CSV and responsive layout', async ({ page }, info) => {
  await page.goto('/__test__/session?role=ADMIN');
  const description = 'Relatório v024 ' + randomUUID().slice(0, 8);
  const created = await page.request.post('/api/finance', {
    headers: { 'Idempotency-Key': randomUUID() },
    data: { athleteId: 'athlete-a', description, amountCents: 1999, dueAt: '2026-10-08' },
  });
  expect(created.status()).toBe(201);
  await page.goto('/financeiro/relatorios');
  await expect(page.getByRole('heading', { name: 'Relatórios financeiros' })).toBeVisible();
  await expect(page.getByRole('table')).toBeVisible();
  await page.getByRole('textbox', { name: 'Pesquisar atleta ou descrição' }).fill(description);
  await expect(page.getByRole('row', { name: new RegExp(description) })).toHaveCount(1);
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exportar CSV' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('sra-relatorio-financeiro.csv');
  const width = await page.evaluate(() => ({ viewport: innerWidth, document: document.documentElement.scrollWidth }));
  expect(width.document).toBeLessThanOrEqual(width.viewport + 1);
  const audit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  expect(audit.violations).toEqual([]);
  await page.screenshot({ path: 'test-results/finance-reports-' + info.project.name + '.png' });
});

test('guardian and coach cannot access reports or reconcile bank transfers', async ({ page }) => {
  for (const role of ['GUARDIAN', 'COACH']) {
    await page.goto('/__test__/session?role=' + role);
    expect((await page.request.get('/api/finance/reports')).status()).toBe(403);
    expect((await page.request.post('/api/finance/reconciliation', {
      data: { paymentId: 'payment_1234', bankReference: 'PT500000001', amountCents: 100 },
    })).status()).toBe(403);
    const response = await page.goto('/financeiro/relatorios');
    expect(response?.status()).toBe(404);
  }
});

test('bank reconciliation rejects invalid, missing and cross-origin requests', async ({ page }) => {
  await page.goto('/__test__/session?role=ADMIN');
  expect((await page.request.post('/api/finance/reconciliation', {
    data: { paymentId: 'payment_1234', bankReference: 'bad', amountCents: 100 },
  })).status()).toBe(400);
  expect((await page.request.post('/api/finance/reconciliation', {
    headers: { Origin: 'https://evil.example' },
    data: { paymentId: 'payment_1234', bankReference: 'PT500000001', amountCents: 100 },
  })).status()).toBe(403);
  expect((await page.request.post('/api/finance/reconciliation', {
    data: { paymentId: 'payment_1234', bankReference: 'PT500000001', amountCents: 100 },
  })).status()).toBe(404);
});
