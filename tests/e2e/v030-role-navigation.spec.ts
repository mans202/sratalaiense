import { test, expect } from '@playwright/test';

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
