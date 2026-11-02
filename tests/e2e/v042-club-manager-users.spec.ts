import { test, expect } from '@playwright/test';

test('club manager can assign local account roles while cross-club and global roles stay blocked', async ({ page }) => {
  await page.goto('/__test__/session?role=CLUB_MANAGER');
  await page.goto('/admin/utilizadores');

  await expect(page.getByRole('heading', { name: 'Novo utilizador' })).toBeVisible();
  const roleValues = await page.getByLabel('Perfil de acesso').locator('option').evaluateAll(options =>
    options.map(option => (option as HTMLOptionElement).value)
  );
  expect(roleValues).toEqual(['ADMIN', 'COORDINATOR', 'ADMINISTRATIVE', 'COACH', 'GUARDIAN']);

  const ownClub = { clubId: 'sra-legacy-club' };
  const foreignClub = { clubId: 'synthetic-club-b' };
  const base = { email: 'synthetic-manager@example.invalid', name: 'Synthetic Manager User' };

  const permittedRole = await page.request.post('/api/admin/users', {
    data: { ...base, ...ownClub, role: 'ADMIN' },
  });
  // CI disables email. The endpoint reaches invitation and rolls back the synthetic user.
  expect(permittedRole.status()).toBe(503);
  expect((await permittedRole.json()).error).toBe('Não foi possível enviar o convite');

  const crossClub = await page.request.post('/api/admin/users', {
    data: { ...base, ...foreignClub, role: 'COACH' },
  });
  expect(crossClub.status()).toBe(403);

  const globalRole = await page.request.post('/api/admin/users', {
    data: { ...base, ...ownClub, role: 'SUPER_ADMIN' },
  });
  expect(globalRole.status()).toBe(400);

  const peerManager = await page.request.post('/api/admin/users', {
    data: { ...base, ...ownClub, role: 'CLUB_MANAGER' },
  });
  expect(peerManager.status()).toBe(400);
});
