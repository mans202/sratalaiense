import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const scenarios = [
  { role: 'SUPER_ADMIN', path: '/dashboard', label: 'super-admin dashboard' },
  { role: 'ADMIN', path: '/dashboard', label: 'admin dashboard' },
  { role: 'COORDINATOR', path: '/admin/desporto', label: 'coordinator sports management' },
  { role: 'CLUB_MANAGER', path: '/admin/desporto', label: 'club management' },
  { role: 'COACH', path: '/avaliacoes', label: 'coach evaluations' },
  { role: 'GUARDIAN', path: '/meus-atletas', label: 'guardian family area' },
  { role: 'ADMINISTRATIVE', path: '/financeiro', label: 'administrative finance' },
] as const;

for (const scenario of scenarios) {
  test(`v1.0 ${scenario.label} meets WCAG 2.2 AA`, async ({ page }) => {
    // The test-only session endpoint is provided by tests/helpers/start-e2e.ts.
    // It signs a short-lived cookie for the disposable E2E database; it is not
    // an application route and is never deployed to production.
    await page.goto(`/__test__/session?role=${scenario.role}&club=A`);

    // Prove the browser actually holds the requested authenticated identity.
    const session = await page.request.get('/api/auth/me');
    expect(session.status()).toBe(200);
    const sessionBody = await session.json();
    expect(sessionBody.user.role).toBe(scenario.role);

    await page.goto(scenario.path);
    await expect(page).toHaveURL(new RegExp(`${scenario.path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/?$`));
    await expect(page.getByRole('main')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();

    const accessibility = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze();

    expect(
      accessibility.violations.map((violation) => ({
        id: violation.id,
        impact: violation.impact,
        description: violation.description,
        nodes: violation.nodes.map((node) => node.target),
      })),
    ).toEqual([]);
  });
}


test('v1.0 keyboard access and 200% reflow remain usable', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'Reflow check is performed once at the desktop baseline.');
  await page.goto('/__test__/session?role=SUPER_ADMIN&club=A');
  await page.goto('/dashboard');

  await page.keyboard.press('Tab');
  const focused = page.locator(':focus');
  await expect(focused).toBeVisible();
  expect(await focused.evaluate(element => element.tagName)).not.toBe('BODY');

  // A 640 CSS-pixel viewport approximates a 200% zoom reflow check from a
  // 1280px desktop baseline, without changing application styles.
  await page.setViewportSize({ width: 640, height: 900 });
  const horizontalOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(horizontalOverflow).toBe(false);
});
