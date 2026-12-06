import { test, expect } from '@playwright/test';

test('v0.72 athlete form separates official and display names and keeps legacy API compatibility', async ({ page }) => {
  await page.goto('/__test__/session?role=CLUB_MANAGER');
  await page.goto('/admin/desporto');
  await expect(page.getByRole('heading', { name: 'Atletas e equipas', exact: true })).toBeVisible();

  const suffix = Date.now().toString();
  const fullName = 'V072 Nome Oficial ' + suffix;
  const displayName = 'V072 Utilização ' + suffix;
  await page.locator('label').filter({ hasText: /^Nome completo/ }).locator('input').fill(fullName);
  await page.locator('label').filter({ hasText: /^Nome de utilização/ }).locator('input').fill(displayName);

  const [response] = await Promise.all([
    page.waitForResponse(r => r.url().endsWith('/api/admin/athletes') && r.request().method() === 'POST'),
    page.getByRole('button', { name: 'Registar atleta', exact: true }).click(),
  ]);
  expect(response.status()).toBe(201);
  const { athlete } = await response.json();
  expect(athlete.fullName).toBe(fullName);
  expect(athlete.displayName).toBe(displayName);
  expect(athlete.name).toBe(displayName);

  await expect(page.getByText(displayName, { exact: true })).toBeVisible();
  const listed = await page.request.get('/api/admin/athletes');
  expect(listed.status()).toBe(200);
  const listBody = await listed.json();
  const created = listBody.athletes.find((item: { id: string }) => item.id === athlete.id);
  expect(created.fullName).toBe(fullName);
  expect(created.displayName).toBe(displayName);
  expect(created.name).toBe(displayName);

  const legacyUpdate = await page.request.patch('/api/admin/athletes', {
    data: { id: athlete.id, name: 'V072 Nome Legado ' + suffix },
  });
  const legacyUpdateBody = await legacyUpdate.json();
  expect(legacyUpdate.status(), JSON.stringify(legacyUpdateBody)).toBe(200);
  const updated = legacyUpdateBody.athlete;
  expect(updated.fullName).toBe('V072 Nome Legado ' + suffix);
  expect(updated.displayName).toBeNull();
  expect(updated.name).toBe('V072 Nome Legado ' + suffix);

  const fallback = await page.request.post('/api/admin/athletes', {
    data: { fullName: 'V072 Fallback Oficial ' + suffix },
  });
  expect(fallback.status()).toBe(201);
  const fallbackAthlete = (await fallback.json()).athlete;
  expect(fallbackAthlete.displayName).toBeNull();
  expect(fallbackAthlete.name).toBe(fallbackAthlete.fullName);

  const width = await page.evaluate(() => ({ viewport: innerWidth, document: document.documentElement.scrollWidth }));
  expect(width.document).toBeLessThanOrEqual(width.viewport + 1);
});
