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

test('SUPER_ADMIN can transfer a user to another club and the editor reflects the active membership', async ({ page }) => {
  test.skip(process.env.SRA_MULTICLUB_ENABLED !== 'true', 'Requires two isolated clubs');
  await page.goto('/__test__/session?role=SUPER_ADMIN');
  try {
    await page.goto('/admin/utilizadores');

    const coachRow = page.getByRole('row').filter({ hasText: 'coach@example.invalid' });
    await coachRow.getByRole('button', { name: 'Editar', exact: true }).click();
    const clubSelect = page.locator('.users-edit').getByRole('combobox', { name: 'Alterar clube principal' });
    await expect(clubSelect).toBeVisible();
    await clubSelect.selectOption('synthetic-club-b');
    await page.getByRole('button', { name: 'Guardar alterações', exact: true }).click();
    await expect(page.getByText('Utilizador atualizado.')).toBeVisible();

    const usersResponse = await page.request.get('/api/admin/users');
    expect(usersResponse.status()).toBe(200);
    const { users } = await usersResponse.json();
    const transferred = users.find((user: { id: string }) => user.id === 'test-coach');
    expect(transferred.clubMemberships.map((membership: { clubId: string }) => membership.clubId)).toEqual(['synthetic-club-b']);
  } finally {
    // This test shares the synthetic database with later opt-in suites. Restore
    // the coach to club A even when an assertion above fails, so no later test
    // inherits a changed tenant membership.
    const restored = await page.request.patch('/api/admin/users/test-coach', {
      data: { clubId: 'sra-legacy-club' },
    });
    expect(restored.status()).toBe(200);
    const usersResponse = await page.request.get('/api/admin/users');
    expect(usersResponse.status()).toBe(200);
    const { users } = await usersResponse.json();
    const coach = users.find((user: { id: string }) => user.id === 'test-coach');
    expect(coach.clubMemberships.map((membership: { clubId: string }) => membership.clubId)).toEqual(['sra-legacy-club']);
  }
});
