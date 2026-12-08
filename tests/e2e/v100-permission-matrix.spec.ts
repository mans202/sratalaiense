import { expect, test } from '@playwright/test';

test.describe('v1.0 ADMINISTRATIVE team API permissions', () => {
  test('ADMINISTRATIVE can read own-club teams, respects DELETE override and cannot edit another club', async ({ page }) => {
    await page.goto('/__test__/session?role=ADMINISTRATIVE&club=A');

    const response = await page.request.get('/api/admin/teams');
    expect(response.status(), await response.text()).toBe(200);
    const data = await response.json();
    expect(data.teams.some((team: { id: string }) => team.id === 'team-a')).toBe(true);
    expect(data.teams.some((team: { id: string }) => team.id === 'team-b')).toBe(false);

    const deniedDelete = await page.request.delete('/api/admin/teams', { data: { id: 'team-a' } });
    expect(deniedDelete.status(), await deniedDelete.text()).toBe(403);

    const crossClubUpdate = await page.request.patch('/api/admin/teams', {
      data: { id: 'team-b', name: 'Tentativa de alteração', season: '2026/2027' },
    });
    expect(crossClubUpdate.status(), await crossClubUpdate.text()).toBe(404);

    const after = await page.request.get('/api/admin/teams');
    expect(after.status()).toBe(200);
    const afterData = await after.json();
    expect(afterData.teams.some((team: { id: string }) => team.id === 'team-a')).toBe(true);
  });

  test('COACH team enumeration remains limited to assigned teams', async ({ page }) => {
    await page.goto('/__test__/session?role=COACH&club=A');
    const response = await page.request.get('/api/admin/teams');
    expect(response.status(), await response.text()).toBe(200);
    const data = await response.json();
    expect(data.teams.some((team: { id: string }) => team.id === 'team-a')).toBe(true);
    expect(data.teams.some((team: { id: string }) => team.id === 'team-b')).toBe(false);
  });
});
