import { expect, test } from '@playwright/test';

test.describe('v0.68 — hierarquia do planeamento desportivo', () => {
  test('apresenta macrociclos, mesociclos e microciclos em árvore com treinos associados', async ({ page }) => {
    await page.goto('/__test__/session?role=COORDINATOR&club=A');

    await page.route('**/api/admin/teams*', route => route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ teams: [{ id: 'team-v068', name: 'Sub-15', season: '2026/2027', clubName: 'Clube E2E' }] }),
    }));
    await page.route('**/api/admin/planning*', route => route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        canWrite: true,
        canDelete: true,
        cycles: [
          { id: 'macro-v068', kind: 'MACRO', name: 'Época 2026/2027', startsAt: '2026-09-01T00:00:00.000Z', endsAt: '2027-06-30T00:00:00.000Z', parentId: null, objectives: 'Desenvolvimento global', trainings: [] },
          { id: 'meso-v068', kind: 'MESO', name: 'Preparação', startsAt: '2026-09-01T00:00:00.000Z', endsAt: '2026-10-31T00:00:00.000Z', parentId: 'macro-v068', objectives: 'Condição física', trainings: [] },
          { id: 'micro-v068', kind: 'MICRO', name: 'Semana 1', startsAt: '2026-09-14T00:00:00.000Z', endsAt: '2026-09-20T00:00:00.000Z', parentId: 'meso-v068', objectives: 'Passe e receção', trainings: [
            { id: 'training-v068', startsAt: '2026-09-15T17:00:00.000Z', durationMinutes: 90, status: 'PLANNED' },
          ] },
          { id: 'micro-empty-v068', kind: 'MICRO', name: 'Semana 2', startsAt: '2026-09-21T00:00:00.000Z', endsAt: '2026-09-27T00:00:00.000Z', parentId: 'meso-v068', objectives: null, trainings: [] },
        ],
      }),
    }));
    await page.route('**/api/trainings*', route => route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ sessions: [], games: [] }),
    }));

    await page.goto('/admin/desporto/planeamento');
    await expect(page.getByRole('heading', { name: 'Ciclos da equipa' })).toBeVisible();

    const macro = page.locator('.planning-macro-node').filter({ hasText: 'Época 2026/2027' });
    await expect(macro).toHaveCount(1);
    const meso = macro.locator('.planning-meso-node').filter({ hasText: 'Preparação' });
    await expect(meso).toHaveCount(1);
    const micro = meso.locator('.planning-cycle--micro').filter({ hasText: 'Semana 1' });
    await expect(micro).toHaveCount(1);
    await expect(micro).toContainText('1 treino associado');
    await expect(micro).toContainText('90 min');
    await expect(micro).toContainText('Planeado');

    const emptyMicro = meso.locator('.planning-cycle--micro').filter({ hasText: 'Semana 2' });
    await expect(emptyMicro).toContainText('0 treinos associados');
    await expect(macro.getByRole('button', { name: 'Eliminar ciclo' }).first()).toBeDisabled();
    await expect(meso.getByRole('button', { name: 'Eliminar ciclo' }).first()).toBeDisabled();
    await expect(micro.getByRole('button', { name: 'Eliminar ciclo' }).first()).toBeDisabled();
    await expect(emptyMicro.getByRole('button', { name: 'Eliminar ciclo' }).first()).toBeEnabled();
  });

  test('a hierarquia e os cartões de microciclo permanecem utilizáveis em mobile', async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile');
    await page.goto('/__test__/session?role=COORDINATOR&club=A');
    await page.route('**/api/admin/teams*', route => route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ teams: [{ id: 'team-v068', name: 'Sub-15', season: '2026/2027', clubName: 'Clube E2E' }] }),
    }));
    await page.route('**/api/admin/planning*', route => route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ canWrite: false, cycles: [
        { id: 'macro-v068', kind: 'MACRO', name: 'Época', startsAt: '2026-09-01T00:00:00.000Z', endsAt: '2027-06-30T00:00:00.000Z', parentId: null, objectives: null, trainings: [] },
        { id: 'meso-v068', kind: 'MESO', name: 'Preparação', startsAt: '2026-09-01T00:00:00.000Z', endsAt: '2026-10-31T00:00:00.000Z', parentId: 'macro-v068', objectives: null, trainings: [] },
        { id: 'micro-v068', kind: 'MICRO', name: 'Semana 1', startsAt: '2026-09-14T00:00:00.000Z', endsAt: '2026-09-20T00:00:00.000Z', parentId: 'meso-v068', objectives: null, trainings: [] },
      ] }),
    }));
    await page.route('**/api/trainings*', route => route.fulfill({
      status: 200, contentType: 'application/json', body: JSON.stringify({ sessions: [], games: [] }),
    }));
    await page.goto('/admin/desporto/planeamento');
    await expect(page.locator('.planning-cycle-tree')).toBeVisible();
    await expect(page.locator('.planning-cycle--micro').getByRole('heading', { name: 'Semana 1' })).toBeVisible();
    const overflow = await page.locator('.planning-page').evaluate(element => element.scrollWidth > element.clientWidth);
    expect(overflow).toBe(false);
  });
});
