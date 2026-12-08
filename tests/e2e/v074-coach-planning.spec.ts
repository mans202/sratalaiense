import { expect, test } from '@playwright/test';

test.describe('v0.74 — autonomia do treinador no planeamento', () => {
  test('treinador elimina microciclos vazios e não elimina ciclos com dependências', async ({ page }) => {
    await page.goto('/__test__/session?role=COACH&club=A');
    page.on('dialog', dialog => dialog.accept());

    const team = { id: 'team-v074', name: 'Iniciados A', season: '2026/2027', clubName: 'Clube QA' };
    let cycles: any[] = [
      { id: 'macro-v074', kind: 'MACRO', name: 'Época 2026/2027', startsAt: '2026-09-01T00:00:00.000Z', endsAt: '2027-06-30T00:00:00.000Z', parentId: null, objectives: null, trainingCount: 0, trainings: [] },
      { id: 'meso-v074', kind: 'MESO', name: 'Preparação', startsAt: '2026-09-01T00:00:00.000Z', endsAt: '2026-10-31T00:00:00.000Z', parentId: 'macro-v074', objectives: null, trainingCount: 0, trainings: [] },
      { id: 'micro-v074', kind: 'MICRO', name: 'Semana sem treinos', startsAt: '2026-09-14T00:00:00.000Z', endsAt: '2026-09-20T00:00:00.000Z', parentId: 'meso-v074', objectives: null, trainingCount: 0, trainings: [] },
    ];

    await page.route('**/api/admin/teams*', route => route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ teams: [team] }),
    }));
    await page.route('**/api/admin/planning*', async route => {
      if (route.request().method() === 'GET') {
        await route.fulfill({
          status: 200, contentType: 'application/json',
          body: JSON.stringify({ canWrite: true, canDelete: true, cycles }),
        });
        return;
      }
      if (route.request().method() === 'DELETE') {
        const { id } = route.request().postDataJSON();
        cycles = cycles.filter(cycle => cycle.id !== id);
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true }) });
        return;
      }
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ cycle: {} }) });
    });
    await page.route('**/api/trainings*', route => route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ sessions: [], games: [], teams: [team], athletes: [] }),
    }));

    await page.goto('/admin/desporto/planeamento');
    const macro = page.locator('.planning-macro-node').filter({ hasText: 'Época 2026/2027' });
    const meso = page.locator('.planning-meso-node').filter({ hasText: 'Preparação' });
    const micro = page.locator('.planning-cycle--micro').filter({ hasText: 'Semana sem treinos' });
    await expect(macro.getByRole('button', { name: 'Eliminar ciclo' }).first()).toBeDisabled();
    await expect(meso.getByRole('button', { name: 'Eliminar ciclo' }).first()).toBeDisabled();
    await expect(micro.getByRole('button', { name: 'Eliminar ciclo' }).first()).toBeEnabled();

    await micro.getByRole('button', { name: 'Eliminar ciclo' }).click();
    await expect(page.locator('.planning-cycle--micro')).toHaveCount(0);
    await expect(page.getByText('Semana sem treinos')).toHaveCount(0);
  });

  test('treinador cria e elimina treinos e microciclos através das APIs reais', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop');
    test.setTimeout(90000);
    await page.goto('/__test__/session?role=COACH&club=A');

    const training = await page.request.post('/api/trainings', {
      data: {
        teamId: 'team-a',
        startsAt: '2026-12-17T17:00:00.000Z',
        durationMinutes: 90,
        location: 'Campo QA v0.74',
        objectives: 'Treino de validação',
        equipment: '',
        volumeUnit: 'min',
        volumeValue: null,
        status: 'PLANNED',
        planningCycleId: null,
      },
    });
    expect(training.status(), await training.text()).toBe(201);
    const trainingId = (await training.json()).session.id as string;
    const deletedTraining = await page.request.delete('/api/trainings', { data: { id: trainingId } });
    expect(deletedTraining.status(), await deletedTraining.text()).toBe(200);

    const cycle = await page.request.post('/api/admin/planning', {
      data: {
        teamId: 'team-a',
        kind: 'MACRO',
        name: 'Macrociclo API QA v0.74',
        startsAt: '2026-01-01',
        endsAt: '2026-12-31',
        parentId: null,
        objectives: 'Validação de permissões',
      },
    });
    expect(cycle.status(), await cycle.text()).toBe(201);
    const cycleId = (await cycle.json()).cycle.id as string;
    const deletedCycle = await page.request.delete('/api/admin/planning', { data: { id: cycleId } });
    expect(deletedCycle.status(), await deletedCycle.text()).toBe(200);
  });

});
