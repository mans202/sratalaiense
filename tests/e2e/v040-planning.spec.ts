import { test, expect } from '@playwright/test';

test('planning page is responsive and loads without client-side exceptions', async ({ page }) => {
  await page.goto('/__test__/session?role=CLUB_MANAGER');
  await page.goto('/admin/desporto/planeamento');
  await expect(page.getByRole('heading', { name: 'Planeamento desportivo' })).toBeVisible();
  await expect(page.getByLabel('Equipa e época')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Calendário de treinos e jogos' })).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
  expect(overflow).toBe(false);
});

test('planning API rejects unassigned coaches and guardians on writes', async ({ page }) => {
  for (const role of ['GUARDIAN', 'COACH']) {
    await page.goto('/__test__/session?role=' + role);
    const response = await page.request.post('/api/admin/planning', { data: {
      teamId: 'team-b', kind: 'MACRO', name: 'Não autorizado', startsAt: '2026-07-01', endsAt: '2027-06-30'
    } });
    expect(response.status()).toBe(403);
  }
});

test('planning API rejects foreign team and parent IDs', async ({ page }) => {
  test.skip(process.env.SRA_MULTICLUB_ENABLED !== 'true', 'Requires tenant fixtures');
  await page.goto('/__test__/session?role=CLUB_MANAGER');
  const result = await page.request.post('/api/admin/planning', { data: {
    teamId: 'synthetic-team-b', kind: 'MACRO', name: 'Fora do clube', startsAt: '2026-07-01', endsAt: '2027-06-30'
  } });
  expect(result.status()).toBe(403);
  const foreignParent = await page.request.post('/api/admin/planning', { data: {
    teamId: 'team-a', kind: 'MESO', parentId: 'foreign-cycle', name: 'Ciclo inválido', startsAt: '2026-08-01', endsAt: '2026-09-01'
  } });
  expect(foreignParent.status()).toBe(400);
});
