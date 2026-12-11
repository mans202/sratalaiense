import { expect, test } from '@playwright/test';

const competition = {
  id: 'competition-v070', clubId: 'club-v070', name: 'Liga Sub-15',
  season: '2026/2027', category: 'Iniciados', format: 'Liga',
  gameFormat: 'F11', durationMinutes: 90, startsAt: null, endsAt: null,
  isActive: true, _count: { matches: 1 },
  rounds: [{
    id: 'round-v070', competitionId: 'competition-v070', clubId: 'club-v070',
    number: 1, name: 'Jornada 1', startsAt: null, endsAt: null,
    scheduledAt: '2026-09-12T14:30:00.000Z', _count: { matches: 1 },
  }],
};
const match = {
  id: 'match-v070', teamId: 'team-v070', competitionId: 'competition-v070',
  roundId: 'round-v070', opponent: 'Atlético E2E', kickoff: '2026-09-12T15:00:00.000Z',
  isHome: true, status: 'SCHEDULED', goalsFor: null, goalsAgainst: null, players: [],
  team: { id: 'team-v070', name: 'Iniciados A', season: '2026/2027' },
};

test.describe('v0.70 — competições, jornadas e jogos integrados', () => {
  test('apresenta os jogos dentro da jornada e permite abrir a ficha', async ({ page }, info) => {
    await page.goto('/__test__/session?role=CLUB_MANAGER&club=A');
    await page.route('**/api/competitions**', route => route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ competitions: [competition], venues: [], clubs: [], permissions: { create: true, update: true, delete: true } }),
    }));
    await page.route('**/api/matches**', route => route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ matches: [match], teams: [], athletes: [] }),
    }));
    await page.route('**/api/opponent-clubs', route => route.fulfill({
      status: 200, contentType: 'application/json', body: JSON.stringify({ clubs: [] }),
    }));

    await page.goto('/competicoes');
    await expect(page.getByRole('heading', { name: 'Competições, jornadas e locais' })).toBeVisible();
    if (info.project.name === 'mobile') await page.getByRole('button', { name: 'Abrir menu' }).click();
    await expect(page.getByRole('link', { name: 'Competições' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Jogos e resultados' })).toHaveAttribute('href', '/jogos');
    await expect(page.getByText('Jornada 1', { exact: true })).toBeVisible();
    await expect(page.getByText('Atlético E2E')).toBeVisible();
    await expect(page.getByRole('link', { name: /Casa · Atlético E2E/ })).toHaveAttribute('href', '/jogos?matchId=match-v070');
  });

  test('cria uma jornada com seleção numérica e horário, sem campo Nome/Data de fim', async ({ page }) => {
    await page.goto('/__test__/session?role=CLUB_MANAGER&club=A');
    let submitted: any = null;
    await page.route('**/api/competitions**', async route => {
      if (route.request().method() === 'POST') {
        submitted = route.request().postDataJSON();
        await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ round: { id: 'round-v070-new' } }) });
        return;
      }
      await route.fulfill({
        status: 200, contentType: 'application/json',
        body: JSON.stringify({ competitions: [competition], venues: [], clubs: [], permissions: { create: true, update: true, delete: true } }),
      });
    });
    await page.route('**/api/matches**', route => route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ matches: [match], teams: [], athletes: [] }),
    }));
    await page.route('**/api/opponent-clubs', route => route.fulfill({
      status: 200, contentType: 'application/json', body: JSON.stringify({ clubs: [] }),
    }));

    await page.goto('/competicoes');
    await page.getByRole('button', { name: 'Adicionar jornada' }).click();
    const roundForm = page.locator('form').filter({ has: page.getByRole('heading', { name: 'Nova jornada' }) });
    const roundSelect = roundForm.locator('select');
    const scheduledAt = roundForm.locator('input[type="datetime-local"]');
    await expect(roundSelect).toBeVisible();
    await expect(scheduledAt).toBeVisible();
    await expect(roundForm.getByLabel('Nome', { exact: true })).toHaveCount(0);
    await expect(roundForm.getByLabel('Data de fim', { exact: true })).toHaveCount(0);
    await roundSelect.selectOption('2');
    await scheduledAt.fill('2026-09-19T14:30');
    await page.getByRole('button', { name: 'Guardar jornada' }).click();

    expect(submitted).toMatchObject({ action: 'createRound', competitionId: 'competition-v070', number: '2' });
    expect(Date.parse(submitted.scheduledAt)).not.toBeNaN();
    expect(submitted.scheduledAt).toContain('2026-09-19T');
  });

  test('a ligação direta à ficha seleciona o jogo pedido', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop');
    await page.goto('/__test__/session?role=CLUB_MANAGER&club=A');
    await page.route('**/api/matches**', route => route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ matches: [match], teams: [{ id: 'team-v070', name: 'Iniciados A', season: '2026/2027', clubName: 'Clube E2E' }], athletes: [] }),
    }));
    await page.route('**/api/competitions**', route => route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ competitions: [{ ...competition, rounds: [{ id: 'round-v070', name: 'Jornada 1', number: 1 }] }], venues: [] }),
    }));
    await page.route('**/api/opponent-clubs', route => route.fulfill({
      status: 200, contentType: 'application/json', body: JSON.stringify({ clubs: [] }),
    }));

    await page.goto('/jogos?matchId=match-v070');
    await expect(page.getByRole('heading', { name: 'Editar jogo' })).toBeVisible();
    await expect(page.locator('form.matches-form').getByPlaceholder('Adversário')).toHaveValue('Atlético E2E');
  });
});
