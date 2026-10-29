import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

for (const role of ['ADMIN', 'COACH', 'GUARDIAN'] as const) {
  test(`v0.30 ${role} has a single current navigation link and role-scoped destinations`, async ({ page }, info) => {
    await page.goto('/__test__/session?role=' + role);
    const destination = role === 'GUARDIAN' ? '/meus-atletas' : '/dashboard';
    await page.goto(destination);
    const sidebar = page.locator('#sra-mobile-navigation');
    if (info.project.name === 'mobile') {
      const toggle = page.getByRole('button', { name: 'Abrir menu' });
      await expect(toggle).toBeVisible();
      await toggle.click();
      await expect(page.getByRole('button', { name: 'Fechar menu', exact: true })).toHaveAttribute('aria-expanded', 'true');
    }
    await expect(sidebar.locator('a[aria-current="page"]')).toHaveCount(1);
    await expect(sidebar.locator('a[aria-current="page"]')).toHaveAttribute('href', destination);
    if (role === 'GUARDIAN') {
      await expect(sidebar.locator('a[href="/financeiro/relatorios"]')).toHaveCount(0);
      await expect(sidebar.locator('a[href="/admin/utilizadores"]')).toHaveCount(0);
    } else if (role === 'COACH') {
      await expect(sidebar.locator('a[href="/financeiro/relatorios"]')).toHaveCount(0);
      await expect(sidebar.locator('a[href="/admin/utilizadores"]')).toHaveCount(0);
    } else {
      await expect(sidebar.locator('a[href="/financeiro/relatorios"]')).toHaveCount(1);
    }
    if (info.project.name === 'mobile') {
      await page.keyboard.press('Escape');
      await expect(page.getByRole('button', { name: 'Abrir menu' })).toBeFocused();
    }
  });
}

test('v0.30 nested finance route marks only the most specific link', async ({ page }, info) => {
  await page.goto('/__test__/session?role=ADMIN');
  await page.goto('/financeiro/relatorios');
  if (info.project.name === 'mobile') await page.getByRole('button', { name: 'Abrir menu' }).click();
  const current = page.locator('#sra-mobile-navigation a[aria-current="page"]');
  await expect(current).toHaveCount(1);
  await expect(current).toHaveAttribute('href', '/financeiro/relatorios');
  await expect(page.locator('#sra-mobile-navigation a[href="/financeiro"]')).not.toHaveAttribute('aria-current', 'page');
});

// Mobile sidebar behavior consolidated from the former v0.25 bank spec.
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

// Consolidated from v031-accessibility.spec.ts; original scenarios preserved.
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
