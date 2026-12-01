import { test, expect } from '@playwright/test';

test.describe('v0.54 — competições, jornadas e recintos', () => {
  test('cria competição, jornada e recinto com mapa sem chamadas a serviços externos de geocodificação', async ({ page }) => {
    test.setTimeout(90000);
    const competitions: any[] = [];
    const venues: any[] = [];
    await page.goto('/__test__/session?role=COORDINATOR');

    await page.route('**/api/competitions', async route => {
      if (route.request().method() === 'GET') {
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({
          competitions, venues, clubs: [], permissions: { create: true, update: true, delete: true },
        }) });
      }
      const body = route.request().postDataJSON();
      if (route.request().method() === 'POST' && body.action === 'createRound') {
        const competition = competitions.find(item => item.id === body.competitionId);
        competition.rounds.push({ id: 'round-e2e', number: Number(body.number), name: body.name, startsAt: body.startsAt, endsAt: body.endsAt });
        return route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ round: competition.rounds.at(-1) }) });
      }
      if (route.request().method() === 'POST') {
        const competition = { id: 'competition-e2e', clubId: 'club-e2e', ...body, isActive: true, rounds: [], _count: { matches: 0 } };
        competitions.push(competition);
        return route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ competition }) });
      }
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true }) });
    });
    await page.route('**/api/venues', async route => {
      if (route.request().method() === 'POST') {
        const body = route.request().postDataJSON();
        const venue = { id: 'venue-e2e', clubId: 'club-e2e', ...body, _count: { matches: 0 } };
        venues.push(venue);
        return route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ venue }) });
      }
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true }) });
    });

    await page.goto('/competicoes');
    await expect(page.getByRole('heading', { name: 'Competições, jornadas e locais' })).toBeVisible();
    await page.getByLabel('Nome', { exact: true }).fill('Liga Distrital E2E');
    await page.getByLabel('Época').fill('2026/2027');
    await page.getByLabel('Formato de jogo').selectOption('F7');
    await page.getByLabel('Duração por defeito (minutos)').fill('60');
    await page.getByRole('button', { name: 'Criar competição' }).click();
    await expect(page.getByText('Liga Distrital E2E')).toBeVisible();

    await page.getByRole('button', { name: 'Adicionar jornada' }).click();
    const roundForm = page.locator('form').filter({ has: page.getByRole('heading', { name: 'Nova jornada' }) });
    await roundForm.getByLabel('Número').fill('1');
    await roundForm.getByLabel('Nome').fill('Jornada 1');
    await roundForm.getByRole('button', { name: 'Guardar jornada' }).click();
    await expect(page.getByText('Jornada 1')).toBeVisible();

    await page.getByLabel('Nome do recinto').fill('Campo Municipal E2E');
    await page.getByLabel('Morada').fill('Rua do Desporto, Portugal');
    await page.getByLabel('Latitude').fill('38.642');
    await page.getByLabel('Longitude').fill('-9.102');
    await page.getByRole('button', { name: 'Criar local' }).click();
    await expect(page.getByText('Campo Municipal E2E')).toBeVisible();
    await expect(page.getByRole('application', { name: 'Mapa de Campo Municipal E2E' })).toBeVisible();
    await expect(page.getByText(/OpenStreetMap contributors/)).toBeVisible();
    expect(venues[0]).toMatchObject({ latitude: '38.642', longitude: '-9.102' });
  });
});
