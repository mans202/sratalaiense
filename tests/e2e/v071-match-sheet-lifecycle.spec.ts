import { expect, test } from '@playwright/test';

const team = { id: 'team-v071', name: 'Iniciados A', season: '2026/2027', clubId: 'club-v071', clubName: 'Clube QA', clubLogoUrl: null };
const initialMatch = {
  id: 'match-v071', teamId: team.id, opponent: 'Adversário v071', opponentClubId: null,
  competitionId: null, roundId: null, durationMinutes: 90, ownGoalsFor: 0,
  competition: null, round: null, venue: null, kickoff: '2026-12-10T10:00:00.000Z',
  isHome: true, status: 'SCHEDULED', goalsFor: null, goalsAgainst: null,
  sheetStatus: 'OPEN', archivedAt: null, materialChecklist: null, collectiveReport: null,
  strategy: null, canManageReport: true, players: [],
};

test.describe('v0.71 — ciclo de vida da ficha de jogo', () => {
  test('fecha, arquiva, recupera e reabre sem perder o jogo', async ({ page }) => {
    await page.goto('/__test__/session?role=COORDINATOR&club=A');
    let match: any = { ...initialMatch };
    let archived: any[] = [];
    const permissions = { close: true, reopen: true, archive: true, restore: true };

    await page.route('**/api/matches**', async route => {
      if (route.request().method() === 'GET') {
        await route.fulfill({
          status: 200, contentType: 'application/json',
          body: JSON.stringify({ matches: archived.length ? [] : [match], archivedMatches: archived, teams: [team], athletes: [], lifecyclePermissions: permissions }),
        });
        return;
      }
      const body = route.request().postDataJSON();
      if (body.action === 'closeSheet') match = { ...match, sheetStatus: 'CLOSED' };
      if (body.action === 'reopenSheet') match = { ...match, sheetStatus: 'OPEN' };
      if (body.action === 'archive') {
        match = { ...match, sheetStatus: 'CLOSED', archivedAt: '2026-12-05T22:00:00.000Z' };
        archived = [match];
      }
      if (body.action === 'restore') {
        match = { ...match, archivedAt: null, sheetStatus: 'CLOSED' };
        archived = [];
      }
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ match }) });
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
    await page.getByRole('button', { name: /Adversário v071/ }).click();
    await page.getByLabel('Motivo da operação (obrigatório)').fill('Ficha validada pela coordenação');
    await page.getByRole('button', { name: 'Fechar ficha' }).click();
    await expect(page.getByText(/Ficha fechada — todos os dados/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Guardar jogo' })).toBeDisabled();

    await page.getByLabel('Motivo da operação (obrigatório)').fill('Jogo retirado do calendário');
    await page.getByRole('button', { name: 'Eliminar jogo' }).click();
    await expect(page.getByText('Jogo eliminado (arquivado para preservar o histórico) — apenas leitura.')).toBeVisible();

    await page.getByLabel('Motivo da operação (obrigatório)').fill('Jogo reposto no calendário');
    await page.getByRole('button', { name: 'Recuperar jogo' }).click();
    await expect(page.getByText(/Ficha fechada — todos os dados/)).toBeVisible();

    await page.getByLabel('Motivo da operação (obrigatório)').fill('Correção autorizada');
    await page.getByRole('button', { name: 'Reabrir ficha' }).click();
    await expect(page.getByText(/Ficha aberta — edição disponível/)).toBeVisible();
    expect(match.sheetStatus).toBe('OPEN');
    expect(match.archivedAt).toBeNull();
  });
});
