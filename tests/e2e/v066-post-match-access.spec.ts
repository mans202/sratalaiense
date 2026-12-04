import { expect, test } from '@playwright/test';

test.describe('v0.66 — autorização real da análise pós-jogo', () => {
  test('apenas treinador atribuído consulta e guarda relatório coletivo', async ({ page }) => {
    test.setTimeout(90000);
    await page.goto('/__test__/session?role=COACH&club=A');

    const created = await page.request.post('/api/matches', {
      data: {
        teamId: 'team-a',
        opponent: 'Adversário sintético v0.66',
        kickoff: '2026-11-25T15:00:00.000Z',
        status: 'COMPLETED',
        goalsFor: 2,
        goalsAgainst: 1,
        isHome: true,
      },
    });
    expect(created.status()).toBe(201);
    const matchId = (await created.json()).match.id as string;

    const reportBody = {
      id: matchId,
      action: 'report',
      materialChecklist: ['Coletes'],
      collectiveReport: {
        offensiveOrganization: 'Análise sintética',
        defensiveTransition: '',
        defensiveOrganization: '',
        offensiveTransition: '',
        defensiveSetPieces: '',
        offensiveSetPieces: '',
        statistics: 'Dois golos marcados',
      },
    };
    const saved = await page.request.patch('/api/matches', { data: reportBody });
    expect(saved.status()).toBe(200);

    for (const role of ['CLUB_MANAGER', 'ADMIN', 'ADMINISTRATIVE']) {
      await page.goto('/__test__/session?role=' + role + '&club=A');
      const response = await page.request.get('/api/matches');
      expect(response.status(), role + ' GET /api/matches').toBe(200);
      const payload = await response.json();
      const match = payload.matches.find((item: { id: string }) => item.id === matchId);
      expect(match, role + ' match visibility').toBeTruthy();
      expect(match.canManageReport, role + ' report capability').toBe(false);
      expect(match.collectiveReport, role + ' report redaction').toBeNull();
      expect(match.materialChecklist, role + ' checklist redaction').toBeNull();
      const write = await page.request.patch('/api/matches', { data: reportBody });
      expect(write.status(), role + ' report write').toBe(403);
    }

    await page.goto('/__test__/session?role=GUARDIAN&club=A');
    expect((await page.request.get('/api/matches')).status()).toBe(403);
    expect((await page.request.patch('/api/matches', { data: reportBody })).status()).toBe(403);
  });
});
