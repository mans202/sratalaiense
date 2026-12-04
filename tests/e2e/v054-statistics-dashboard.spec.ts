import { test, expect } from '@playwright/test';

test.describe('v0.54 — dashboard de estatísticas', () => {
  test('filtra resultados e estatísticas individuais por equipa e competição', async ({ page }) => {
    test.setTimeout(90000);
    const requests: string[] = [];
    await page.goto('/__test__/session?role=COORDINATOR');
    await page.route('**/api/matches', route => route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ teams: [
        { id: 'team-a', clubId: 'club-a', name: 'Sub-15', season: '2026/2027' },
        { id: 'team-b', clubId: 'club-a', name: 'Sub-17', season: '2026/2027' },
      ], matches: [] }),
    }));
    await page.route('**/api/competitions', route => route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ competitions: [
        { id: 'comp-a', clubId: 'club-a', name: 'Liga Distrital', season: '2026/2027' },
        { id: 'comp-b', clubId: 'club-a', name: 'Taça', season: '2026/2027' },
        { id: 'comp-other', clubId: 'club-b', name: 'Outra Liga', season: '2026/2027' },
      ] }),
    }));
    await page.route('**/api/match-stats**', route => {
      const url = new URL(route.request().url());
      requests.push(url.searchParams.toString());
      return route.fulfill({
        status: 200, contentType: 'application/json',
        body: JSON.stringify({
          summary: { games: 4, wins: 3, draws: 0, losses: 1, goalsFor: 9, goalsAgainst: 4, goalDifference: 5, averageGoalsFor: 2.25, winRate: 75 },
          stats: [{ id: 'athlete-a', name: 'Atleta E2E', jerseyNumber: 8, games: 3, starts: 2, minutes: 180, goals: 4, assists: 2, averageRating: 7.5 }],
          results: [{ id: 'match-e2e', kickoff: '2026-11-20T15:00:00.000Z', opponent: 'Adversário E2E', isHome: true, goalsFor: 3, goalsAgainst: 1 }],
        }),
      });
    });

    await page.goto('/estatisticas');
    await expect(page.getByRole('heading', { name: 'Estatísticas', exact: true })).toBeVisible();
    await expect(page.getByText('Atleta E2E')).toBeVisible();
    await expect(page.getByText('75%')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Evolução de resultados' })).toBeVisible();
    await expect(page.getByText('Adversário E2E')).toBeVisible();
    await expect(page.getByText('3 – 1')).toBeVisible();
    const competition = page.getByLabel('Competição');
    await expect(competition.locator('option')).toHaveCount(3);
    await competition.selectOption('comp-a');
    await expect.poll(() => requests.some(query => query.includes('competitionId=comp-a'))).toBe(true);
    await expect(page.getByText('9', { exact: true })).toBeVisible();
  });
});
