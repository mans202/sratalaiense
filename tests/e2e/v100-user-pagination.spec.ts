import { expect, test } from '@playwright/test';

test.describe('v1.0 user administration server pagination', () => {
  test('SUPER_ADMIN receives stable pages, bounded sizes and server-side filters', async ({ page }) => {
    await page.goto('/__test__/session?role=SUPER_ADMIN&club=A');

    const firstResponse = await page.request.get('/api/admin/users?page=1&pageSize=2&q=QA');
    expect(firstResponse.status(), await firstResponse.text()).toBe(200);
    const first = await firstResponse.json();
    expect(first.users).toHaveLength(2);
    expect(first.pagination).toMatchObject({ page: 1, pageSize: 2, totalPages: expect.any(Number), hasNext: true });
    expect(first.stats.total).toBeGreaterThanOrEqual(first.pagination.total);

    const secondResponse = await page.request.get('/api/admin/users?page=2&pageSize=2&q=QA');
    expect(secondResponse.status()).toBe(200);
    const second = await secondResponse.json();
    const firstIds = new Set(first.users.map((user: { id: string }) => user.id));
    expect(second.users.every((user: { id: string }) => !firstIds.has(user.id))).toBe(true);

    const filteredResponse = await page.request.get('/api/admin/users?page=1&pageSize=1000&role=COACH&status=active&q=QA');
    expect(filteredResponse.status()).toBe(200);
    const filtered = await filteredResponse.json();
    expect(filtered.pagination.pageSize).toBe(100);
    expect(filtered.users.length).toBeGreaterThan(0);
    expect(filtered.users.every((user: { role: string; isActive: boolean; name: string | null; email: string }) =>
      user.role === 'COACH' && user.isActive && ((user.name || '') + ' ' + user.email).toLowerCase().includes('qa'))).toBe(true);

    await page.goto('/admin/utilizadores');
    const rows = page.locator('.users-table-scroll tbody tr');
    await expect(page.getByRole('heading', { name: 'Gestão de utilizadores' })).toBeVisible();
    await page.getByLabel('Por página').selectOption('10');
    await expect(rows).toHaveCount(10);
    await page.getByRole('button', { name: 'Seguinte' }).click();
    await expect(rows).toHaveCount(10);
    await page.getByPlaceholder('Nome ou email…').fill('QA Paginação 01');
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText('QA Paginação 01');
  });

  test('club manager pagination and filters never expose another club user', async ({ page }) => {
    await page.goto('/__test__/session?role=CLUB_MANAGER&club=A');
    const response = await page.request.get('/api/admin/users?page=1&pageSize=100');
    expect(response.status(), await response.text()).toBe(200);
    const data = await response.json();
    expect(data.users.length).toBeGreaterThan(0);
    expect(data.users.every((user: { clubMemberships: { clubId: string }[] }) =>
      user.clubMemberships.every(membership => membership.clubId === 'sra-legacy-club'))).toBe(true);
    expect(data.users.some((user: { email: string }) => user.email === 'guardian-b@example.invalid')).toBe(false);
  });
});
