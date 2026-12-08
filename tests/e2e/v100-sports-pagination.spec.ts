import { expect, test } from '@playwright/test';

const team = {
  id: 'team-pagination-a',
  name: 'Iniciados A',
  season: '2026/2027',
  clubName: 'Clube E2E',
  _count: { members: 1, coaches: 1 },
};

const athlete = {
  id: 'athlete-pagination-a',
  name: 'Atleta Paginação A',
  fullName: 'Atleta Paginação A',
  displayName: null,
  isActive: true,
  memberships: [{
    teamId: team.id,
    team: { name: team.name, season: team.season, clubName: team.clubName },
  }],
};

const pagination = (page: number) => ({
  page,
  pageSize: 10,
  total: 11,
  totalPages: 2,
  hasPrevious: page > 1,
  hasNext: page < 2,
});

test.describe('v1.0 sports administration server pagination', () => {
  test('athlete and team APIs enforce bounded page sizes and return metadata', async ({ page }) => {
    await page.goto('/__test__/session?role=SUPER_ADMIN&club=A');

    const athletesResponse = await page.request.get('/api/admin/athletes?page=1&pageSize=1000');
    expect(athletesResponse.status(), await athletesResponse.text()).toBe(200);
    const athletes = await athletesResponse.json();
    expect(athletes.pagination.pageSize).toBe(100);
    expect(athletes.pagination.page).toBe(1);
    expect(athletes.athletes.length).toBeLessThanOrEqual(100);

    const teamsResponse = await page.request.get('/api/admin/teams?page=1&pageSize=1000');
    expect(teamsResponse.status(), await teamsResponse.text()).toBe(200);
    const teams = await teamsResponse.json();
    expect(teams.pagination.pageSize).toBe(100);
    expect(teams.pagination.page).toBe(1);
    expect(teams.teams.length).toBeLessThanOrEqual(100);
  });

  test('the administration UI requests the next server page for athletes and teams', async ({ page }) => {
    await page.goto('/__test__/session?role=SUPER_ADMIN&club=A');
    const athletePages: string[] = [];
    const teamPages: string[] = [];

    await page.route('**/api/admin/athletes**', async route => {
      const url = new URL(route.request().url());
      if (url.searchParams.get('mode') === 'options') {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ athletes: [] }) });
        return;
      }
      const currentPage = url.searchParams.get('page') || '1';
      athletePages.push(currentPage);
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          athletes: [{ ...athlete, id: 'athlete-pagination-' + currentPage, name: 'Atleta Página ' + currentPage }],
          guardians: [],
          role: 'SUPER_ADMIN',
          canCreate: true,
          canEdit: true,
          canDelete: true,
          stats: { total: 11, active: 11, inactive: 0 },
          pagination: pagination(Number(currentPage)),
        }),
      });
    });

    await page.route('**/api/admin/teams**', async route => {
      const url = new URL(route.request().url());
      if (url.searchParams.get('mode') === 'options') {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ teams: [team] }) });
        return;
      }
      const currentPage = url.searchParams.get('page') || '1';
      teamPages.push(currentPage);
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          teams: [{ ...team, id: 'team-pagination-' + currentPage, name: 'Equipa Página ' + currentPage }],
          canEdit: true,
          canCreate: true,
          canDelete: true,
          stats: { total: 11 },
          pagination: pagination(Number(currentPage)),
        }),
      });
    });

    await page.route('**/api/admin/assignments', route => route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ memberships: [], coaches: [], users: [], canCreate: true, canDelete: true }),
    }));

    await page.goto('/admin/desporto');
    await expect(page.getByRole('heading', { name: 'Atletas e equipas' })).toBeVisible();
    await expect(page.getByText('Atleta Página 1')).toBeVisible();
    await page.getByRole('button', { name: 'Seguinte' }).first().click();
    await expect(page.getByText('Atleta Página 2')).toBeVisible();
    await expect.poll(() => athletePages).toContain('2');

    await page.getByRole('tab', { name: 'Equipas' }).click();
    await expect(page.getByText('Equipa Página 1')).toBeVisible();
    await page.getByRole('button', { name: 'Seguinte' }).last().click();
    await expect(page.getByText('Equipa Página 2')).toBeVisible();
    await expect.poll(() => teamPages).toContain('2');
  });
});
