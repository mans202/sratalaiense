import { test, expect } from '@playwright/test';

function matchFixture(canManageAnalysis: boolean) {
  return {
    matches: [{
      id: 'match-v054', teamId: 'team-v054', opponent: 'Adversário v0.54',
      kickoff: '2026-11-20T15:00:00.000Z', status: 'COMPLETED', goalsFor: 3, goalsAgainst: 1,
      strategy: null, materialChecklist: canManageAnalysis ? ['Coletes'] : null,
      collectiveReport: canManageAnalysis ? { offensiveOrganization: 'Criámos superioridade', defensiveTransition: '', defensiveOrganization: '', offensiveTransition: '', defensiveSetPieces: '', offensiveSetPieces: '', statistics: '8 remates' } : null,
      players: [{ athleteId: 'athlete-v054', calledUp: true, played: true, starter: true, minutes: 70, goals: 1, assists: 1, rating: 8, notes: null }],
      team: { id: 'team-v054', name: 'Sub-15', season: '2026/2027' },
    }],
    teams: [{ id: 'team-v054', clubId: 'club-v054', name: 'Sub-15', season: '2026/2027', clubName: 'Clube E2E', clubLogoUrl: null }],
    athletes: [{ id: 'athlete-v054', name: 'Atleta Teste', jerseyNumber: 7, memberships: [{ teamId: 'team-v054' }] }],
    canManageAnalysis,
  };
}

test.describe('v0.54 — pós-jogo e estatísticas', () => {
  test('apresenta resultados coletivos, convocatórias e participação individual', async ({ page }) => {
    test.setTimeout(90000);
    let savedReport: any = null;
    const payload = matchFixture(true);
    await page.goto('/__test__/session?role=COORDINATOR');
    await page.route('**/api/matches', async route => {
      if (route.request().method() === 'GET') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(payload) });
      const body = route.request().postDataJSON();
      if (body.action === 'report') savedReport = body;
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ match: payload.matches[0] }) });
    });
    await page.route('**/api/match-stats**', route => route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({
        summary: { games: 1, wins: 1, draws: 0, losses: 0, goalsFor: 3, goalsAgainst: 1, goalDifference: 2 },
        stats: [{ id: 'athlete-v054', name: 'Atleta Teste', jerseyNumber: 7, callups: 1, games: 1, starts: 1, minutes: 70, goals: 1, assists: 1, averageRating: 8 }],
      }),
    }));
    await page.route('**/api/opponent-clubs', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ clubs: [], canManage: false }) }));
    await page.goto('/jogos');
    await expect(page.getByText('Vitórias')).toBeVisible();
    await expect(page.getByText('Golos marcados')).toBeVisible();
    await expect(page.getByRole('columnheader', { name: 'Convocatórias' })).toBeVisible();
    await expect(page.getByText('Atleta Teste')).toBeVisible();
    await page.getByRole('button', { name: /Adversário v0\.54/ }).click();
    await expect(page.getByRole('heading', { name: /Ficha e relatório coletivo/ })).toBeVisible();
    await page.getByLabel('Organização ofensiva').fill('Pressão e largura após recuperação');
    await page.getByRole('button', { name: 'Guardar ficha e relatório' }).click();
    await expect.poll(() => savedReport?.collectiveReport?.offensiveOrganization).toBe('Pressão e largura após recuperação');
  });

  test('não apresenta análise coletiva a utilizadores administrativos não técnicos', async ({ page }) => {
    const payload = matchFixture(false);
    await page.goto('/__test__/session?role=ADMINISTRATIVE');
    await page.route('**/api/matches', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(payload) }));
    await page.route('**/api/match-stats**', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ summary: { games: 1, wins: 1, draws: 0, losses: 0, goalsFor: 3, goalsAgainst: 1 }, stats: [] }) }));
    await page.route('**/api/opponent-clubs', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ clubs: [], canManage: false }) }));
    await page.goto('/jogos');
    await page.getByRole('button', { name: /Adversário v0\.54/ }).click();
    await expect(page.getByRole('heading', { name: /Ficha e relatório coletivo/ })).toHaveCount(0);
  });
});
