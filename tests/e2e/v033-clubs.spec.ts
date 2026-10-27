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
    await expect(page.getByText('Acesso reservado ao administrador global.')).toBeVisible();
    await expect(page.getByText('Não existem clubes registados.')).not.toBeVisible();
  });
});
