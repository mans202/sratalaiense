import { test, expect } from '@playwright/test';

test.describe('v0.56 — dashboard por escalão', () => {
  test('aplica filtros e apresenta indicadores de treino, jogo e atletas', async ({ page }) => {
    const requests: string[] = [];
    await page.goto('/__test__/session?role=COORDINATOR');
    await page.route('**/api/dashboard**', async (route) => {
      requests.push(new URL(route.request().url()).searchParams.toString());
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          version: '0.56',
          filters: { selectedSeason: '', selectedTeamId: '', from: null, to: null },
          availableSeasons: ['2026/2027', '2025/2026'],
          seasons: [{ season: '2026/2027', teams: 2, athletes: 24 }],
          availableTeams: [
            { id: 'team-a', name: 'Benjamins A', season: '2026/2027' },
            { id: 'team-b', name: 'Infantis A', season: '2026/2027' },
          ],
          scope: 'CLUB',
          permissions: { teams: true, athletes: true, evaluations: true, training: true, matches: true, playerStats: true },
          counts: { teams: 2, athletes: 24, coaches: 3, evaluations: 12, published: 10, drafts: 2 },
          average: 3.8,
          training: { sessions: 18, planned: 2, completed: 16, cancelled: 0, recorded: 180, attended: 153, rate: 85 },
          attendanceTrend: [{ month: '2026-09', recorded: 80, attended: 68, rate: 85 }, { month: '2026-10', recorded: 100, attended: 85, rate: 85 }],
          evaluationTrend: [{ month: '2026-09', evaluations: 4, average: 3.8 }],
          criterionEvolution: [{ teamId: 'team-a', season: '2026/2027', criterion: 'Velocidade', evaluations: 5, average: 4.2 }],
          matches: { total: 8, scheduled: 2, completed: 6, wins: 4, draws: 1, losses: 1, goalsFor: 14, goalsAgainst: 7, goalDifference: 7, winRate: 66.7 },
          playerLeaders: [{ teamId: 'team-a', athleteId: 'athlete-a', name: 'Atleta Dashboard', jerseyNumber: 9, minutes: 420, goals: 6, assists: 3 }],
          teams: [
            { id: 'team-a', name: 'Benjamins A', season: '2026/2027', athletes: 12, trainings: { sessions: 9, planned: 1, completed: 8, cancelled: 0, recorded: 90, attended: 78, rate: 86.7 }, matches: { total: 4, scheduled: 1, completed: 3, wins: 2, draws: 1, losses: 0, goalsFor: 8, goalsAgainst: 3, goalDifference: 5, winRate: 66.7 }, evaluations: { total: 6, published: 5, drafts: 1, average: 3.9 }, playerLeaders: [] },
            { id: 'team-b', name: 'Infantis A', season: '2026/2027', athletes: 12, trainings: { sessions: 9, planned: 1, completed: 8, cancelled: 0, recorded: 90, attended: 75, rate: 83.3 }, matches: { total: 4, scheduled: 1, completed: 3, wins: 2, draws: 0, losses: 1, goalsFor: 6, goalsAgainst: 4, goalDifference: 2, winRate: 66.7 }, evaluations: { total: 6, published: 5, drafts: 1, average: 3.7 }, playerLeaders: [] },
          ],
          recent: [{ id: 'evaluation-a', athleteId: 'athlete-a', status: 'PUBLISHED', date: '2026-10-12T10:00:00.000Z' }],
        }),
      });
    });

    await page.goto('/dashboard');
    await expect(page.getByRole('heading', { name: 'Dashboard e relatórios desportivos' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Exportar CSV' })).toHaveAttribute('href', '/api/dashboard?format=csv');
    await expect(page.getByRole('button', { name: 'Guardar PDF / Imprimir' })).toBeVisible();
    await expect(page.getByText('Atletas ativos')).toBeVisible();
    await expect(page.getByText('24', { exact: true })).toBeVisible();
    await expect(page.getByText('Atleta Dashboard')).toBeVisible();
    await expect(page.getByText('Resultados dos jogos')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Evolução por critério e época' })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'Velocidade' })).toBeVisible();

    await page.getByLabel('Época desportiva').selectOption('2026/2027');
    await page.getByLabel('Escalão / equipa').selectOption('team-a');
    await page.getByLabel('De', { exact: true }).fill('2026-09-01');
    await page.getByLabel('Até', { exact: true }).fill('2026-10-31');

    await expect.poll(() => requests.some((query) =>
      query.includes('season=2026%2F2027') &&
      query.includes('teamId=team-a') &&
      query.includes('from=2026-09-01') &&
      query.includes('to=2026-10-31'),
    )).toBe(true);
  });

  test('mantém o dashboard utilizável em ecrãs móveis', async ({ page }) => {
    await page.goto('/__test__/session?role=COACH');
    await page.route('**/api/dashboard**', route => route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        version: '0.56',
        filters: { selectedSeason: '', selectedTeamId: '', from: null, to: null },
        availableSeasons: ['2026/2027'],
        seasons: [{ season: '2026/2027', teams: 1, athletes: 12 }],
        availableTeams: [{ id: 'assigned-team', name: 'Infantis B', season: '2026/2027' }],
        scope: 'ASSIGNED_TEAMS',
        permissions: { teams: true, athletes: true, evaluations: true, training: true, matches: true, playerStats: true },
        counts: { teams: 1, athletes: 12, coaches: 1, evaluations: 4, published: 3, drafts: 1 },
        average: 3.5,
        training: { sessions: 4, planned: 1, completed: 3, cancelled: 0, recorded: 36, attended: 30, rate: 83.3 },
        attendanceTrend: [],
        evaluationTrend: [{ month: '2026-09', evaluations: 2, average: 3.5 }],
        criterionEvolution: [],
        matches: { total: 2, scheduled: 1, completed: 1, wins: 1, draws: 0, losses: 0, goalsFor: 2, goalsAgainst: 0, goalDifference: 2, winRate: 100 },
        playerLeaders: [],
        teams: [{ id: 'assigned-team', name: 'Infantis B', season: '2026/2027', athletes: 12, trainings: { sessions: 4, planned: 1, completed: 3, cancelled: 0, recorded: 36, attended: 30, rate: 83.3 }, matches: { total: 2, scheduled: 1, completed: 1, wins: 1, draws: 0, losses: 0, goalsFor: 2, goalsAgainst: 0, goalDifference: 2, winRate: 100 }, evaluations: { total: 4, published: 3, drafts: 1, average: 3.5 }, playerLeaders: [] }],
        recent: [],
      }),
    }));
    await page.goto('/dashboard');
    await expect(page.getByRole('heading', { name: 'Dashboard e relatórios desportivos' })).toBeVisible();
    await expect(page.locator('.dashboard-team-row').getByText('Infantis B', { exact: true })).toBeVisible();
    const dimensions = await page.evaluate(() => ({ width: window.innerWidth, scroll: document.documentElement.scrollWidth }));
    expect(dimensions.scroll).toBeLessThanOrEqual(dimensions.width + 1);
  });
});
