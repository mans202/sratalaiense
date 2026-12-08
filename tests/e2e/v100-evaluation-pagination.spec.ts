import { expect, test } from '@playwright/test';

const athlete = {
  id: 'athlete-a',
  name: 'Atleta QA',
  fullName: 'Atleta QA',
  displayName: null,
  birthDate: '2012-01-10T00:00:00.000Z',
  teams: [{ id: 'team-a', name: 'Benjamins A', season: '2026/2027' }],
};

const evaluation = (page: number) => ({
  id: 'evaluation-page-' + page,
  status: 'DRAFT',
  createdAt: '2026-12-0' + page + 'T10:00:00.000Z',
  canReopen: false,
  auditHistory: [],
  athlete: { id: athlete.id, name: athlete.name },
  athletePhotoDataUrl: null,
  club: { name: 'Clube E2E', logoUrl: null },
  team: { id: 'team-a', name: 'Benjamins A', season: '2026/2027' },
  author: { name: 'Treinador E2E' },
  observation: 'Avaliação página ' + page,
  strengths: null,
  improvements: null,
  position: null,
  technicalDirector: null,
  birthDate: athlete.birthDate,
  periodYear: 2026,
  periodQuarter: page,
  scores: [
    { criterion: 'Velocidade', score: 4 },
    { criterion: 'Coordenação motora', score: 3 },
  ],
});

test.describe('v1.0 evaluation history server pagination', () => {
  test('evaluation API enforces bounded page sizes', async ({ page }) => {
    await page.goto('/__test__/session?role=SUPER_ADMIN&club=A');
    const response = await page.request.get('/api/evaluations?athleteId=athlete-a&page=1&pageSize=1000');
    expect(response.status(), await response.text()).toBe(200);
    const data = await response.json();
    expect(data.pagination).toMatchObject({ page: 1, pageSize: 100, totalPages: expect.any(Number) });
    expect(data.evaluations.length).toBeLessThanOrEqual(100);
  });

  test('athlete history API paginates evaluation records and bounds page size', async ({ page }) => {
    await page.goto('/__test__/session?role=SUPER_ADMIN&club=A');
    const response = await page.request.get('/api/athlete-history?athleteId=athlete-a&evaluationPage=1&evaluationPageSize=1000');
    expect(response.status(), await response.text()).toBe(200);
    const data = await response.json();
    expect(data.evaluationPagination).toMatchObject({ page: 1, pageSize: 100, totalPages: expect.any(Number) });
    expect(data.evaluations.length).toBeLessThanOrEqual(100);
  });

  test('athlete history UI requests the next evaluation page from the server', async ({ page }) => {
    await page.goto('/__test__/session?role=SUPER_ADMIN&club=A');
    const requestedPages: string[] = [];
    await page.route('**/api/evaluation-athletes', route => route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ athletes: [athlete] }),
    }));
    await page.route('**/api/athlete-history**', async route => {
      const url = new URL(route.request().url());
      const currentPage = Number(url.searchParams.get('evaluationPage') || '1');
      requestedPages.push(String(currentPage));
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          athlete: { id: athlete.id, name: athlete.name, fullName: athlete.fullName, displayName: null, photoDataUrl: null },
          matchStats: [],
          seasons: [],
          evaluations: [{
            id: 'history-page-' + currentPage,
            status: 'DRAFT',
            createdAt: '2026-12-0' + currentPage + 'T10:00:00.000Z',
            team: { name: 'Equipa Página ' + currentPage, season: '2026/2027' },
            scores: [],
          }],
          evaluationPagination: {
            page: currentPage, pageSize: 10, total: 11, totalPages: 2,
            hasPrevious: currentPage > 1, hasNext: currentPage < 2,
          },
          evaluationStats: { total: 11, published: 0, criteriaCount: 0 },
          evaluationSeasons: ['2026/2027'],
          latestPublished: null,
          previousPublished: null,
          evolution: [],
          evolutionTruncated: false,
        }),
      });
    });

    await page.goto('/historico-atletas');
    await page.locator('.history-selectors select').first().selectOption(athlete.id);
    await expect(page.getByRole('heading', { name: 'Registos de avaliação' })).toBeVisible();
    await expect(page.getByText('Equipa Página 1')).toBeVisible();
    await page.getByRole('button', { name: 'Seguinte' }).click();
    await expect(page.getByText('Equipa Página 2')).toBeVisible();
    await expect.poll(() => requestedPages).toContain('2');
  });

  test('evaluation history UI loads the next page from the server', async ({ page }) => {
    await page.goto('/__test__/session?role=SUPER_ADMIN&club=A');
    const requestedPages: string[] = [];
    await page.route('**/api/evaluation-athletes', route => route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ athletes: [athlete] }),
    }));
    await page.route('**/api/evaluations**', async route => {
      const url = new URL(route.request().url());
      const currentPage = url.searchParams.get('page') || '1';
      requestedPages.push(currentPage);
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          evaluations: [evaluation(Number(currentPage))],
          canManage: true,
          canDeletePermanently: true,
          pagination: {
            page: Number(currentPage),
            pageSize: 10,
            total: 11,
            totalPages: 2,
            hasPrevious: currentPage !== '1',
            hasNext: currentPage === '1',
          },
        }),
      });
    });

    await page.goto('/avaliacoes');
    await page.locator('.evaluation-athlete-filter select').selectOption(athlete.id);
    await expect(page.getByRole('heading', { name: 'Histórico de avaliações' })).toBeVisible();
    await expect(page.getByText('Avaliação página 1')).toBeVisible();
    await page.getByRole('button', { name: 'Seguinte' }).click();
    await expect(page.getByText('Avaliação página 2')).toBeVisible();
    await expect.poll(() => requestedPages).toContain('2');
  });
});
