import { expect, test } from '@playwright/test';

test.describe('v0.74 — autonomia do treinador no planeamento', () => {
  test('treinador elimina microciclos vazios e não elimina ciclos com dependências', async ({ page }) => {
    await page.goto('/__test__/session?role=COACH&club=A');
    page.on('dialog', dialog => dialog.accept());

    const team = { id: 'team-v073', name: 'Iniciados A', season: '2026/2027', clubName: 'Clube QA' };
    let cycles: any[] = [
      { id: 'macro-v073', kind: 'MACRO', name: 'Época 2026/2027', startsAt: '2026-09-01T00:00:00.000Z', endsAt: '2027-06-30T00:00:00.000Z', parentId: null, objectives: null, trainingCount: 0, trainings: [] },
      { id: 'meso-v073', kind: 'MESO', name: 'Preparação', startsAt: '2026-09-01T00:00:00.000Z', endsAt: '2026-10-31T00:00:00.000Z', parentId: 'macro-v073', objectives: null, trainingCount: 0, trainings: [] },
      { id: 'micro-v073', kind: 'MICRO', name: 'Semana sem treinos', startsAt: '2026-09-14T00:00:00.000Z', endsAt: '2026-09-20T00:00:00.000Z', parentId: 'meso-v073', objectives: null, trainingCount: 0, trainings: [] },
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
    await expect(macro.getByRole('button', { name: 'Eliminar ciclo' })).toBeDisabled();
    await expect(meso.getByRole('button', { name: 'Eliminar ciclo' })).toBeDisabled();
    await expect(micro.getByRole('button', { name: 'Eliminar ciclo' })).toBeEnabled();

    await micro.getByRole('button', { name: 'Eliminar ciclo' }).click();
    await expect(page.locator('.planning-cycle--micro')).toHaveCount(0);
    await expect(page.getByText('Semana sem treinos')).toHaveCount(0);
  });
});
