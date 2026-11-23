import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const principleKeys = [
  'offensiveOrganization',
  'defensiveTransition',
  'defensiveOrganization',
  'offensiveTransition',
  'offensiveSetPieces',
  'defensiveSetPieces',
] as const;

function modelPayload(name: string) {
  return {
    name,
    season: '2026/2027',
    description: 'Modelo sintético de validação v0.52',
    principles: Object.fromEntries(principleKeys.map(key => [
      key,
      { description: 'Comportamentos definidos', coachingPoints: 'Observar e corrigir', drawing: {} },
    ])),
  };
}

test.describe('v0.52 — biblioteca de modelos de jogo', () => {
  test('gestor cria, edita, consulta e arquiva um modelo pela interface', async ({ page }, info) => {
    test.setTimeout(90000);
    const name = 'E2E V052 ' + info.project.name + ' ' + Date.now();
    await page.goto('/__test__/session?role=CLUB_MANAGER');
    await page.goto('/admin/desporto/modelo-jogo');

    await expect(page.getByRole('heading', { name: 'Modelo de jogo' })).toBeVisible();
    for (const label of [
      'Organização ofensiva',
      'Transição defensiva',
      'Organização defensiva',
      'Transição ofensiva',
      'Bolas paradas ofensivas',
      'Bolas paradas defensivas',
    ]) await expect(page.getByRole('heading', { name: label })).toBeVisible();

    const accessibility = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(accessibility.violations, JSON.stringify(accessibility.violations)).toEqual([]);

    await page.getByLabel('Nome do modelo').fill(name);
    await page.getByLabel('Época').fill('2026/2027');
    await page.locator('.game-model-description textarea').fill('Modelo criado no teste E2E v0.52.');
    await page.getByLabel('Descrição e comportamentos').nth(0).fill('Construção apoiada e ocupação racional.');
    await page.getByLabel('Pontos de treino e critérios de sucesso').nth(0).fill('Criar linhas de passe.');
    await page.getByRole('button', { name: 'Guardar novo modelo' }).click();
    await expect(page.getByText('Modelo de jogo guardado com sucesso.')).toBeVisible();
    await expect(page.getByLabel('Modelo existente')).toContainText(name);

    // Creating a second model must not let the refresh auto-select the existing one.
    await page.getByRole('button', { name: 'Criar modelo' }).click();
    await expect(page.getByLabel('Nome do modelo')).toHaveValue('');
    await page.getByLabel('Modelo existente').selectOption({ label: name + ' · 2026/2027' });
    await expect(page.getByLabel('Nome do modelo')).toHaveValue(name);

    await page.locator('.game-model-description textarea').fill('Descrição atualizada pelo teste E2E.');
    await page.getByRole('button', { name: 'Guardar alterações' }).click();
    await expect(page.getByText('Modelo de jogo guardado com sucesso.')).toBeVisible();

    page.once('dialog', dialog => dialog.accept());
    await page.getByRole('button', { name: 'Arquivar modelo' }).click();
    await expect(page.getByText('Modelo arquivado.')).toBeVisible();
    await expect(page.getByLabel('Modelo existente')).not.toContainText(name);
  });

  test('API aplica permissões de leitura e escrita por perfil', async ({ page }) => {
    await page.goto('/__test__/session?role=CLUB_MANAGER');
    const managerList = await page.request.get('/api/admin/game-models');
    expect(managerList.status()).toBe(200);

    await page.goto('/__test__/session?role=COACH');
    expect((await page.request.get('/api/admin/game-models')).status()).toBe(200);
    const coachWrite = await page.request.post('/api/admin/game-models', { data: modelPayload('Coach sem permissão') });
    expect(coachWrite.status()).toBe(403);

    await page.goto('/__test__/session?role=GUARDIAN');
    expect((await page.request.get('/api/admin/game-models')).status()).toBe(403);
    const guardianWrite = await page.request.post('/api/admin/game-models', { data: modelPayload('Encarregado sem permissão') });
    expect(guardianWrite.status()).toBe(403);

    await page.goto('/__test__/session?role=COORDINATOR');
    const coordinatorCreate = await page.request.post('/api/admin/game-models', { data: modelPayload('E2E v052 permissões ' + Date.now()) });
    expect(coordinatorCreate.status()).toBe(201);
    const created = (await coordinatorCreate.json()).model;
    try {
      expect(created.clubId).toBeTruthy();
      expect((await page.request.get('/api/admin/game-models')).status()).toBe(200);
    } finally {
      expect((await page.request.patch('/api/admin/game-models', { data: { id: created.id, isActive: false } })).status()).toBe(200);
    }
  });

  test('gestor/coordenador do clube A não enumera nem altera modelos do clube B', async ({ page }) => {
    test.skip(process.env.SRA_MULTICLUB_ENABLED !== 'true', 'Requires isolated two-club fixture');
    await page.goto('/__test__/session?role=COORDINATOR&club=A');

    const ownScope = await page.request.get('/api/admin/game-models');
    expect(ownScope.status()).toBe(200);
    const ownData = await ownScope.json();
    expect(ownData.models.some((model: { id: string }) => model.id === 'game-model-b')).toBe(false);

    // A non-global user cannot widen the tenant scope by supplying another clubId.
    const forgedScope = await page.request.get('/api/admin/game-models?clubId=synthetic-club-b');
    expect(forgedScope.status()).toBe(200);
    const forgedData = await forgedScope.json();
    expect(forgedData.models.some((model: { id: string }) => model.id === 'game-model-b')).toBe(false);

    const crossClubEdit = await page.request.patch('/api/admin/game-models', {
      data: { id: 'game-model-b', isActive: false },
    });
    expect(crossClubEdit.status()).toBe(404);
  });

  test('treinador consulta o modelo sem controlos de edição', async ({ page }) => {
    await page.goto('/__test__/session?role=COACH', { waitUntil: 'domcontentloaded' });
    await page.goto('/admin/desporto/modelo-jogo', { waitUntil: 'domcontentloaded' });

    await expect(page.getByRole('heading', { name: 'Modelo de jogo' })).toBeVisible();
    await expect(page.getByText('Modo de consulta: não tens permissões para alterar modelos de jogo.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Criar modelo' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Guardar alterações' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Arquivar modelo' })).toHaveCount(0);
    await expect(page.getByLabel('Nome do modelo')).toBeDisabled();
    await expect(page.getByLabel('Época')).toBeDisabled();
    await expect(page.locator('.game-model-description textarea')).toBeDisabled();
    await expect(page.getByLabel('Descrição e comportamentos').first()).toBeDisabled();
    await expect(page.getByLabel('Pontos de treino e critérios de sucesso').first()).toBeDisabled();
  });

});
