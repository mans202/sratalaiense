import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('mobile navigation is an accessible off-canvas sidebar', async ({ page }, info) => {
  test.skip(info.project.name !== 'mobile', 'Mobile-only sidebar behavior');
  await page.goto('/__test__/session?role=ADMIN');
  await page.goto('/financeiro');
  const menu = page.getByRole('button', { name: 'Abrir menu' });
  await expect(menu).toBeVisible();
  await expect(menu).toHaveAttribute('aria-expanded', 'false');
  await menu.click();
  const sidebar = page.locator('#sra-mobile-navigation');
  await expect(sidebar).toHaveClass(/mobile-nav-open/);
  await expect(page.getByRole('button', { name: 'Fechar menu de navegação' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Fechar menu', exact: true })).toHaveAttribute('aria-expanded', 'true');
  await expect(sidebar.getByRole('link', { name: /Cobranças e pagamentos/ })).toBeVisible();
  const accessibility = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  expect(accessibility.violations).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(sidebar).not.toHaveClass(/mobile-nav-open/);
  await expect(menu).toBeFocused();
  await menu.click();
  await page.getByRole('button', { name: 'Fechar menu de navegação' }).click({ position: { x: 350, y: 400 } });
  await expect(sidebar).not.toHaveClass(/mobile-nav-open/);
});

test('bank statement preview is restricted and does not confirm payments', async ({ page }) => {
  await page.goto('/__test__/session?role=GUARDIAN');
  await page.goto('/financeiro');
  await expect(page.getByRole('heading', { name: 'Extrato bancário — pré-visualização' })).toHaveCount(0);
  expect((await page.request.post('/api/finance/bank-statement', { data: 'data;referencia;valor\n2026-10-25;PT5000123456;25,50' })).status()).toBe(403);
  await page.goto('/__test__/session?role=ADMIN');
  await page.goto('/financeiro');
  const section = page.getByRole('region', { name: 'Pré-visualização de extrato bancário' });
  await section.getByLabel('Ficheiro CSV (máximo 512 KB)').setInputFiles({
    name: 'statement.csv', mimeType: 'text/csv',
    buffer: Buffer.from('data;referencia;valor\n2026-10-25;PT5000123456;25,50'),
  });
  await section.getByRole('button', { name: 'Pré-visualizar extrato' }).click();
  await expect(section.getByText('1 movimentos válidos; 0 rejeitados. Nenhum pagamento foi alterado.')).toBeVisible();
  await expect(section.getByText('PT5000123456')).toBeVisible();
});

test('bank statement flags duplicate rows and blocks confirmation', async ({ page }) => {
  await page.goto('/__test__/session?role=ADMIN');
  await page.goto('/financeiro');
  const section = page.getByRole('region', { name: 'Pré-visualização de extrato bancário' });
  await section.getByLabel('Ficheiro CSV (máximo 512 KB)').setInputFiles({
    name: 'duplicate.csv', mimeType: 'text/csv',
    buffer: Buffer.from('data;referencia;valor\n2026-10-25;PT5000123456;25,50\n2026-10-25;PT5000123456;25,50'),
  });
  await section.getByRole('button', { name: 'Pré-visualizar extrato' }).click();
  await expect(section.getByText('Possível duplicado — bloqueado')).toBeVisible();
  await expect(section.getByText('2 movimentos válidos; 0 rejeitados. Nenhum pagamento foi alterado.')).toBeVisible();
});

test('reconciliation rejects unauthorized and invalid individual confirmations', async ({ page }) => {
  await page.goto('/__test__/session?role=GUARDIAN');
  const payload = { paymentId: 'missing-payment-123', bankReference: 'PT5000123456', amountCents: 2550 };
  expect((await page.request.post('/api/finance/reconciliation', { data: payload })).status()).toBe(403);
  await page.goto('/__test__/session?role=ADMIN');
  expect((await page.request.post('/api/finance/reconciliation', { data: { ...payload, amountCents: -1 } })).status()).toBe(400);
  expect((await page.request.post('/api/finance/reconciliation', { data: payload })).status()).toBe(404);
  expect((await page.request.post('/api/finance/reconciliation', { headers: { Origin: 'https://evil.example' }, data: payload })).status()).toBe(403);
});

test('manager confirms one synthetic bank transfer, audits it and cannot confirm twice', async ({ page }) => {
  await page.goto('/__test__/session?role=ADMIN');
  const fixture = await page.request.post('/__test__/pending-bank-transfer');
  expect(fixture.ok()).toBeTruthy();
  const { paymentId, reference, amountCents } = await fixture.json();
  await page.goto('/financeiro');
  const section = page.getByRole('region', { name: 'Pré-visualização de extrato bancário' });
  await section.getByLabel('Ficheiro CSV (máximo 512 KB)').setInputFiles({
    name: 'matching.csv', mimeType: 'text/csv',
    buffer: Buffer.from('data;referencia;valor\n2026-10-25;' + reference + ';25,00'),
  });
  await section.getByRole('button', { name: 'Pré-visualizar extrato' }).click();
  const match = section.locator('div').filter({ hasText: 'Transferência QA ' + reference }).getByRole('button', { name: 'Confirmar individualmente' }).last();
  await expect(match).toBeVisible();
  page.once('dialog', dialog => dialog.accept());
  await match.click();
  await expect(page.getByText('Transferência confirmada e validada.')).toBeVisible();
  const auditResponse = await page.request.get('/__test__/reconciliation-audit?paymentId=' + paymentId);
  expect(auditResponse.ok()).toBeTruthy();
  const audit = await auditResponse.json();
  expect(audit.payment.validationStatus).toBe('CONFIRMED');
  expect(audit.events).toHaveLength(1);
  expect(audit.events[0]).toMatchObject({ actorId: 'test-admin', action: 'CONFIRMED', bankReference: reference.toUpperCase(), amountCents });
  const second = await page.request.post('/api/finance/reconciliation', {
    data: { paymentId, bankReference: reference, amountCents },
  });
  expect(second.status()).toBe(409);
  const after = await (await page.request.get('/__test__/reconciliation-audit?paymentId=' + paymentId)).json();
  expect(after.events).toHaveLength(1);
});
