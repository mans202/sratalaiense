import { test, expect } from '@playwright/test';

for (const [index, role] of ['CLUB_MANAGER', 'ADMIN', 'COORDINATOR', 'ADMINISTRATIVE', 'COACH', 'GUARDIAN'].entries()) {
  test(role + ' enforces season write permissions and server-side club ownership', async ({ page }, info) => {
    await page.goto('/__test__/session?role=' + role);
    const year = 2050 + index + (info.project.name === 'mobile' ? 10 : 0);
    const label = year + '/' + (year + 1);
    const result = await page.request.post('/api/admin/seasons', { data: { label, clubId: 'forged-club' } });
    if (role === 'COACH' || role === 'GUARDIAN') {
      expect(result.status()).toBe(403);
      expect((await page.request.patch('/api/admin/seasons', { data: { id: 'foreign', isActive: true } })).status()).toBe(403);
      expect((await page.request.delete('/api/admin/seasons', { data: { id: 'foreign' } })).status()).toBe(403);
      return;
    }
    expect(result.status()).toBe(201);
    const { season } = await result.json();
    expect(season.clubId).toBe('sra-legacy-club');
    expect((await page.request.post('/api/admin/seasons', { data: { label } })).status()).toBe(409);
    expect((await page.request.post('/api/admin/seasons', { data: { label: '2026/2028' } })).status()).toBe(400);
    expect((await page.request.patch('/api/admin/seasons', { data: { id: season.id, isActive: true } })).status()).toBe(200);
    expect((await page.request.delete('/api/admin/seasons', { data: { id: season.id } })).status()).toBe(409);
    expect((await page.request.patch('/api/admin/seasons', { data: { id: season.id, isActive: false } })).status()).toBe(200);
    expect((await page.request.delete('/api/admin/seasons', { data: { id: season.id } })).status()).toBe(200);
  });
}

test('season list, activation and deletion cannot cross clubs', async ({ page }) => {
  test.skip(process.env.SRA_MULTICLUB_ENABLED !== 'true', 'Requires two synthetic clubs');
  await page.goto('/__test__/session?role=SUPER_ADMIN');
  const created = await page.request.post('/api/admin/seasons', { data: { label: '2080/2081', clubId: 'synthetic-club-b' } });
  expect(created.status()).toBe(201);
  const { season } = await created.json();
  await page.goto('/__test__/session?role=CLUB_MANAGER');
  const listing = await page.request.get('/api/admin/seasons');
  expect(listing.status()).toBe(200);
  expect((await listing.json()).seasons.some((s: { id: string }) => s.id === season.id)).toBe(false);
  expect((await page.request.patch('/api/admin/seasons', { data: { id: season.id, isActive: true } })).status()).toBe(404);
  expect((await page.request.delete('/api/admin/seasons', { data: { id: season.id } })).status()).toBe(404);
  await page.goto('/__test__/session?role=SUPER_ADMIN');
  // Global SUPER_ADMIN must use the preview-and-confirm deletion flow.
  expect((await page.request.delete('/api/admin/seasons', { data: { id: season.id } })).status()).toBe(409);
  const preview = await page.request.post('/api/admin/deletions', {
    data: { mode: 'preview', kind: 'sports-season', id: season.id },
  });
  expect(preview.status()).toBe(200);
  const { confirmationToken, snapshot } = await preview.json();
  expect(snapshot.blocked).toEqual([]);
  const deleted = await page.request.post('/api/admin/deletions', {
    data: { mode: 'confirm', kind: 'sports-season', id: season.id, confirmation: 'ELIMINAR', confirmationToken },
  });
  expect(deleted.status()).toBe(200);
});

test('season mutations reject foreign origins and form-compatible content types', async ({ page }) => {
  await page.goto('/__test__/session?role=CLUB_MANAGER');
  const before = (await (await page.request.get('/api/admin/seasons')).json()).seasons;
  for (const method of ['POST', 'PATCH', 'DELETE']) {
    const data = { label: '2085/2086', id: 'foreign', isActive: true };
    expect((await page.request.fetch('/api/admin/seasons', { method, data, headers: { origin: 'https://attacker.invalid' } })).status()).toBe(403);
    expect((await page.request.fetch('/api/admin/seasons', { method, data: JSON.stringify(data), headers: { 'content-type': 'text/plain' } })).status()).toBe(415);
  }
  expect((await (await page.request.get('/api/admin/seasons')).json()).seasons).toEqual(before);
});
