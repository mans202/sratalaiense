import { test, expect } from '@playwright/test';

test('v0.31 skip link is first keyboard destination', async ({ page }) => {
  await page.goto('/login');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Ir para o conteúdo' })).toBeFocused();
});

test('v0.31 evaluation controls do not duplicate page navigation semantics', async ({ page }) => {
  await page.goto('/__test__/session?role=ADMIN');
  await page.goto('/avaliacoes');
  const actions = page.getByRole('navigation', { name: 'Gestão de avaliações' });
  await expect(actions.locator('[aria-current="page"]')).toHaveCount(0);
  await expect(actions.getByRole('button', { name: 'Gerir avaliações' })).toHaveAttribute('aria-pressed', 'true');
  await actions.getByRole('button', { name: 'Criar avaliação' }).click();
  await expect(actions.getByRole('button', { name: 'Criar avaliação' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[aria-current="page"]')).toHaveCount(1);
});

test('v0.31 denied finance validation never shows false empty state', async ({ page }) => {
  await page.goto('/__test__/session?role=COACH');
  await page.goto('/financeiro/validacoes');
  await expect(page.getByText('Não existem pagamentos pendentes de validação.')).toHaveCount(0);
  await expect(page.locator('main p[role="alert"]')).toBeVisible();
});
