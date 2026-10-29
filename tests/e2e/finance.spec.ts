import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { randomUUID } from 'node:crypto';

async function login(page: import('@playwright/test').Page, role: string) {
  await page.goto('/__test__/session?role=' + role);
  await page.goto('/financeiro');
}

test('finance charge, payment, responsive layout and WCAG AA', async ({ page }, info) => {
  await login(page, 'ADMIN');
  await expect(page.getByRole('heading', { name: 'Financeiro' })).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Atleta' })).toBeVisible();
  const title = 'Quota E2E ' + randomUUID().slice(0, 8);
  await page.getByRole('form', { name: 'Criar cobrança' }).getByRole('textbox', { name: 'Descrição', exact: true }).fill(title);
  await page.getByRole('textbox', { name: 'Valor (€)' }).first().fill('25,00');
  await page.getByLabel('Data de vencimento').fill('2026-11-15');
  await page.getByRole('button', { name: 'Criar cobrança' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Cobrança criada' })).toBeVisible();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();

  await page.getByRole('combobox', { name: 'Cobrança' }).selectOption({ label: title + ' — 25,00 €' }).catch(async () => {
    const options = await page.getByRole('combobox', { name: 'Cobrança' }).locator('option').all();
    if (options.length < 2) throw new Error('Expected finance charge option');
    await page.getByRole('combobox', { name: 'Cobrança' }).selectOption({ index: options.length - 1 });
  });
  await page.getByRole('textbox', { name: 'Valor (€)' }).last().fill('10,00');
  await page.getByRole('button', { name: 'Registar pagamento' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Pagamento registado' })).toBeVisible();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  await expect(page.getByRole('form', { name: 'Adicionar comprovativo' })).toBeVisible();

  const width = await page.evaluate(() => ({ viewport: innerWidth, document: document.documentElement.scrollWidth }));
  expect(width.document).toBeLessThanOrEqual(width.viewport + 1);
  const result = await new AxeBuilder({ page }).include('.finance-page').withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();
  expect(result.violations).toEqual([]);
  await page.screenshot({ path: 'test-results/finance-' + info.project.name + '.png' });
});

test('guardian access is scoped, coach is denied and private upload fails closed', async ({ page }) => {
  await login(page, 'GUARDIAN');
  await expect(page.getByRole('combobox', { name: 'Atleta' })).toHaveCount(1);
  await expect(page.getByRole('combobox', { name: 'Atleta' }).locator('option')).toHaveCount(1);
  expect((await page.request.get('/api/finance?athleteId=athlete-b')).status()).toBe(403);
  expect((await page.request.get('/api/finance/receipts/nonexistent')).status()).toBe(404);
  expect((await page.request.post('/api/finance', { data: { athleteId: 'athlete-a', description: 'Denied', amountCents: 100, dueAt: '2026-11-15' } })).status()).toBe(403);
  await login(page, 'COACH');
  expect((await page.request.get('/api/finance/athletes')).status()).toBe(403);
  expect((await page.request.post('/api/finance/payments', { headers: { 'Idempotency-Key': randomUUID() }, data: { chargeId: 'fake', amountCents: 100, method: 'CASH' } })).status()).toBe(403);
  expect((await page.request.post('/api/finance/receipts', { headers: { 'x-sra-finance-upload': '1' }, multipart: { paymentId: 'fake', file: { name: 'test.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.7\n') } } })).status()).toBe(403);
});

test('finance rejects duplicate requests, cross-origin writes and unsafe receipts', async ({ page }) => {
  await login(page, 'ADMIN');
  const chargeResponse = await page.request.post('/api/finance', { headers: { 'Idempotency-Key': randomUUID() }, data: { athleteId: 'athlete-a', description: 'Quota segura ' + randomUUID(), amountCents: 1000, dueAt: '2026-11-15' } });
  expect(chargeResponse.status()).toBe(201);
  const { charge } = await chargeResponse.json();
  const key = randomUUID();
  const paymentData = { chargeId: charge.id, amountCents: 400, method: 'MBWAY' };
  const first = await page.request.post('/api/finance/payments', { headers: { 'Idempotency-Key': key }, data: paymentData });
  expect(first.status()).toBe(201);
  const replay = await page.request.post('/api/finance/payments', { headers: { 'Idempotency-Key': key }, data: paymentData });
  expect(replay.status()).toBe(200);
  expect((await replay.json()).replayed).toBe(true);
  expect((await page.request.post('/api/finance/payments', { headers: { 'Idempotency-Key': key }, data: { ...paymentData, amountCents: 500 } })).status()).toBe(409);
  expect((await page.request.post('/api/finance/payments', { headers: { 'Idempotency-Key': randomUUID(), Origin: 'https://evil.example' }, data: paymentData })).status()).toBe(403);
  const { payment } = await first.json();
  const fake = { paymentId: payment.id, file: { name: 'receipt.pdf', mimeType: 'application/pdf', buffer: Buffer.from('<script>unsafe</script>') } };
  expect((await page.request.post('/api/finance/receipts', { multipart: fake })).status()).toBe(403);
  // The synthetic CI environment intentionally has no private Blob token.
  expect((await page.request.post('/api/finance/receipts', { headers: { 'x-sra-finance-upload': '1' }, multipart: fake })).status()).toBe(503);
});

// Monthly activation authorization consolidated from v0.26.
test('club finance manager cannot trigger global monthly activation on desktop and mobile', async ({ page }) => {
  await page.goto('/__test__/session?role=ADMIN');
  await page.goto('/financeiro');
  const action = page.getByRole('button', { name: 'Atualizar mensalidades do mês' });
  await expect(action).toBeVisible();
  await action.click();
  await expect(page.getByRole('alert').filter({ hasText: /acesso negado/i })).toBeVisible();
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
