import { expect, test } from '@playwright/test';

test.describe('v0.74 — convocatórias inter-escalões', () => {
  test('permite convocar um atleta de outro escalão do mesmo clube sem alterar a origem', async ({ page }) => {
    await page.goto('/__test__/session?role=COACH&club=A');

    const team = {
      id: 'team-infantis', name: 'Infantis A', season: '2026/2027',
      clubId: 'club-a', clubName: 'SR Atalaiense', clubLogoUrl: null,
    };
    const match = {
      id: 'match-infantis', teamId: team.id, opponent: 'Adversário',
      opponentClubId: null, competitionId: null, roundId: null, durationMinutes: 90,
      ownGoalsFor: 0, competition: null, round: null, venue: null,
      kickoff: '2026-12-10T10:00:00.000Z', isHome: true, status: 'SCHEDULED',
      goalsFor: null, goalsAgainst: null, sheetStatus: 'OPEN', archivedAt: null,
      materialChecklist: null, collectiveReport: null, strategy: null,
      canManageReport: true, players: [],
    };
    const athlete = {
      id: 'athlete-juliao', name: 'Julio Apelido Oficial', fullName: 'Julio Apelido Oficial', displayName: 'Julião',
      jerseyNumber: 8, isActive: true,
      memberships: [{
        teamId: 'team-benjamins-a',
        team: { id: 'team-benjamins-a', name: 'Benjamins A', season: '2026/2027', clubId: 'club-a' },
      }],
    };
    let saved: Record<string, unknown> | null = null;

    await page.route('**/api/matches**', async route => {
      if (route.request().method() === 'GET') {
        await route.fulfill({
          status: 200, contentType: 'application/json',
          body: JSON.stringify({
            matches: [match], archivedMatches: [], teams: [team], athletes: [athlete],
            lifecyclePermissions: { close: true, reopen: true, archive: true, restore: true },
          }),
        });
        return;
      }
      saved = route.request().postDataJSON();
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ player: saved }) });
    });
    await page.route('**/api/competitions', route => route.fulfill({
      status: 200, contentType: 'application/json', body: JSON.stringify({ competitions: [], venues: [] }),
    }));
    await page.route('**/api/opponent-clubs', route => route.fulfill({
      status: 200, contentType: 'application/json', body: JSON.stringify({ clubs: [] }),
    }));
    await page.route('**/api/match-stats**', route => route.fulfill({
      status: 200, contentType: 'application/json', body: JSON.stringify({ stats: [], summary: null }),
    }));

    await page.goto('/jogos');
    await page.getByRole('button', { name: /Adversário/ }).click();
    await page.getByRole('button', { name: 'Convocatória e registos' }).click();

    const player = page.locator('form.matches-player-editor').filter({ hasText: 'Julião' });
    await expect(player).toContainText('Julião');
    await expect(player.getByLabel('Escalão de origem')).toHaveValue('team-benjamins-a');
    await expect(player.getByLabel('Escalão de origem')).toContainText('Benjamins A');
    await player.getByLabel('Convocado').check();
    await player.getByRole('button', { name: 'Guardar' }).click();

    await expect.poll(() => saved).toMatchObject({
      id: 'match-infantis',
      action: 'player',
      athleteId: 'athlete-juliao',
      sourceTeamId: 'team-benjamins-a',
      calledUp: true,
    });
  });
});
