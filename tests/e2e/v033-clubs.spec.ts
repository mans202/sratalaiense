import { test, expect } from '@playwright/test';

test.describe('v0.33 club management security', () => {
  test('anonymous clients cannot read or mutate clubs or upload logos', async ({ request }) => {
    const base = '/api/clubs';
    for (const [method, url, data] of [
      ['GET', base, undefined],
      ['POST', base, { name: 'Forged club', slug: 'forged-club' }],
      ['PATCH', base, { id: 'sra-legacy-club', isActive: false }],
      ['PUT', base, { clubId: 'sra-legacy-club', userId: 'test-admin', role: 'ADMIN' }],
    ] as const) {
      const response = await request.fetch(url, { method, ...(data ? { data } : {}) });
      expect(response.status(), method + ' ' + url).toBe(403);
    }
    const upload = await request.post('/api/clubs/logo', {
      multipart: {
        clubId: 'sra-legacy-club',
        file: { name: 'logo.png', mimeType: 'image/png', buffer: Buffer.from([137,80,78,71,13,10,26,10]) },
      },
    });
    expect(upload.status()).toBe(403);
  });

  test('unauthenticated administration route does not expose club records', async ({ page }) => {
    await page.goto('/admin/clubes');
    await expect(page).toHaveURL(/\/login(?:\?|$)/);
    await expect(page.getByText('Não existem clubes registados.')).not.toBeVisible();
  });
});

test.describe('v0.33 authenticated club management (synthetic E2E database)', () => {
  test('global ADMIN can create, update and list clubs, and manage memberships', async ({ page }) => {
    await page.goto('/__test__/session?role=ADMIN');
    const slug = 'qa-v033-' + Math.random().toString(36).slice(2, 10);
    const created = await page.request.post('/api/clubs', { data: { name: 'QA Club', slug } });
    expect(created.status()).toBe(201);
    const club = (await created.json()).club;
    const edited = await page.request.patch('/api/clubs', { data: { id: club.id, name: 'QA Club Updated', address: 'Test address' } });
    expect(edited.status()).toBe(200);
    const listed = await page.request.get('/api/clubs');
    expect((await listed.json()).clubs.some((item: { id: string; name: string }) => item.id === club.id && item.name === 'QA Club Updated')).toBe(true);
    const member = await page.request.put('/api/clubs', { data: { clubId: club.id, userId: 'test-admin', role: 'ADMIN' } });
    expect(member.status()).toBe(200);
    const lastAdmin = await page.request.put('/api/clubs', { data: { clubId: club.id, userId: 'test-admin', role: 'GUARDIAN' } });
    expect(lastAdmin.status()).toBe(409);
    const forgedLogo = await page.request.patch('/api/clubs', { data: { id: club.id, logoUrl: 'https://evil.example/logo.png' } });
    expect(forgedLogo.status()).not.toBe(200);
    const invalidLogo = await page.request.post('/api/clubs/logo', {
      multipart: { clubId: club.id, file: { name: 'logo.png', mimeType: 'image/png', buffer: Buffer.from('not an image') } },
    });
    expect([400, 503]).toContain(invalidLogo.status());
  });

  test('non-admin and impersonated sessions cannot manage clubs', async ({ page }) => {
    await page.goto('/__test__/session?role=COACH');
    expect((await page.request.get('/api/clubs')).status()).toBe(403);
    expect((await page.request.post('/api/clubs', { data: { name: 'Forbidden', slug: 'forbidden' } })).status()).toBe(403);
  });

  test('global ADMIN rejects cross-origin mutations', async ({ page }) => {
    await page.goto('/__test__/session?role=ADMIN');
    const response = await page.request.post('/api/clubs', {
      headers: { origin: 'https://untrusted.example' },
      data: { name: 'Forged', slug: 'forged' },
    });
    expect(response.status()).toBe(403);
  });
});
