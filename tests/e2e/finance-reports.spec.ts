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
    await page.goto('/financeiro/relatorios');
    // Next.js can stream a not-found boundary with HTTP 200; no report UI or data must be exposed.
    await expect(page.getByRole('heading', { name: 'Relatórios financeiros' })).toHaveCount(0);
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

test('manual bank reconciliation confirms once, rejects mismatched amount and duplicate bank reference', async ({ page }) => {
  await page.goto('/__test__/session?role=ADMIN');
  const seeded = await page.request.post('/__test__/pending-bank-transfer');
  expect(seeded.status()).toBe(200);
  const first = await seeded.json();
  const amountMismatch = await page.request.post('/api/finance/reconciliation', {
    data: { paymentId: first.paymentId, bankReference: first.reference, amountCents: 100 },
  });
  expect(amountMismatch.status()).toBe(409);
  const approved = await page.request.post('/api/finance/reconciliation', {
    data: { paymentId: first.paymentId, bankReference: first.reference, amountCents: first.amountCents },
  });
  expect(approved.status()).toBe(200);
  expect((await approved.json()).reconciled).toBe(true);
  const repeated = await page.request.post('/api/finance/reconciliation', {
    data: { paymentId: first.paymentId, bankReference: first.reference, amountCents: first.amountCents },
  });
  expect(repeated.status()).toBe(409);
  const secondSeeded = await page.request.post('/__test__/pending-bank-transfer');
  const second = await secondSeeded.json();
  const duplicate = await page.request.post('/api/finance/reconciliation', {
    data: { paymentId: second.paymentId, bankReference: first.reference, amountCents: second.amountCents },
  });
  expect(duplicate.status()).toBe(409);
  const chargeReport = await page.request.get('/api/finance?athleteId=athlete-a');
  expect(chargeReport.status()).toBe(200);
  const body = await chargeReport.json();
  const confirmed = body.charges.find((c: { id: string }) => c.id === first.chargeId);
  expect(confirmed?.status).toBe('PAID');
  expect(confirmed?.paidCents).toBe(first.amountCents);
});
