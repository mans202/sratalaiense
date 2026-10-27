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
  test('legacy ADMIN cannot create clubs globally', async ({ page }) => {
    await page.goto('/__test__/session?role=ADMIN');
    const created = await page.request.post('/api/clubs', { data: { name: 'Forbidden', slug: 'legacy-admin-forbidden' } });
    expect(created.status()).toBe(403);
  });

  test('coach cannot create clubs and cannot enumerate other club memberships', async ({ page }) => {
    await page.goto('/__test__/session?role=COACH');
    const response = await page.request.get('/api/clubs');
    expect(response.status()).toBe(200);
    const clubs = (await response.json()).clubs as { memberships: { userId: string }[] }[];
    expect(clubs.every(club => club.memberships.length <= 1)).toBe(true);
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
