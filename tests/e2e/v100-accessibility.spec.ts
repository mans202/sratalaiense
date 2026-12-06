import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const scenarios = [
  { role: 'ADMIN', path: '/dashboard', label: 'admin dashboard' },
  { role: 'CLUB_MANAGER', path: '/admin/desporto', label: 'club management' },
  { role: 'COACH', path: '/avaliacoes', label: 'coach evaluations' },
  { role: 'GUARDIAN', path: '/meus-atletas', label: 'guardian family area' },
  { role: 'ADMINISTRATIVE', path: '/financeiro', label: 'administrative finance' },
] as const;

for (const scenario of scenarios) {
  test(`v1.0 ${scenario.label} meets WCAG 2.2 AA`, async ({ page }) => {
    await page.goto(`/__test__/session?role=${scenario.role}&club=A`);
    await page.goto(scenario.path);
    await expect(page.locator('main')).toBeVisible();
    await expect(page.getByRole('heading').first()).toBeVisible();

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
