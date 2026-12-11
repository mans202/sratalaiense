import { test, expect } from '@playwright/test';

const principles = {
  offensiveOrganization: { description: 'Criar largura e linhas de passe.', coachingPoints: 'Ocupar os corredores.' , drawing: { drawings: [{ kind: 'line', x1: 10, y1: 20, x2: 90, y2: 20, label: 'Linha de construção' }] } },
  defensiveTransition: { description: 'Reagir à perda.', coachingPoints: 'Pressão imediata.', drawing: {} },
  defensiveOrganization: { description: 'Fechar o corredor central.', coachingPoints: 'Manter compactação.', drawing: {} },
  offensiveTransition: { description: 'Progredir rapidamente.', coachingPoints: 'Atacar espaço livre.', drawing: {} },
  offensiveSetPieces: { description: 'Atacar primeiro poste.', coachingPoints: 'Tempos de entrada.', drawing: {} },
  defensiveSetPieces: { description: 'Defender zona.', coachingPoints: 'Atacar a bola.', drawing: {} },
};

test.describe('v0.53 — preparação e estratégia de jogo', () => {
  test('importa o modelo, monta titulares, desenha uma seta e guarda estratégia e convocatória', async ({ page }, testInfo) => {
    test.setTimeout(90000);
    let savedStrategy: any = null;
    let strategyCalls = 0;
    let sourceTeamIds: Record<string, string> = {};
    const matchPayload = {
      matches: [{
        id: 'match-v053', teamId: 'team-v053', opponent: 'Adversário E2E',
        kickoff: '2026-11-30T15:00:00.000Z', status: 'SCHEDULED', strategy: null, players: [],
        team: { id: 'team-v053', name: 'Sub-15', season: '2026/2027' },
      }],
      teams: [{ id: 'team-v053', clubId: 'club-v053', name: 'Sub-15', season: '2026/2027', clubName: 'Clube E2E' }],
      athletes: [
        { id: 'athlete-v053', name: 'Atleta Teste', jerseyNumber: 7, isActive: true, memberships: [{ teamId: 'team-v053', team: { id: 'team-v053', name: 'Sub-15', season: '2026/2027', clubId: 'club-v053' } }] },
        { id: 'athlete-juliao', name: 'Julio Apelido Oficial', displayName: 'Julião', fullName: 'Julio Apelido Oficial', jerseyNumber: 10, isActive: true, memberships: [{ teamId: 'team-iniciados', team: { id: 'team-iniciados', name: 'Iniciados A', season: '2026/2027', clubId: 'club-v053' } }] },
        { id: 'athlete-second', name: 'Segundo Atleta', jerseyNumber: 8, isActive: true, memberships: [{ teamId: 'team-v053', team: { id: 'team-v053', name: 'Sub-15', season: '2026/2027', clubId: 'club-v053' } }] },
      ],
    };

    await page.goto('/__test__/session?role=COORDINATOR');
    await page.route('**/api/matches*', async route => {
      if (route.request().method() === 'GET') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ...matchPayload, matches: matchPayload.matches.map(match => ({ ...match, strategy: savedStrategy || match.strategy })) }) });
      const body = route.request().postDataJSON();
      if (body.action === 'strategy') { savedStrategy = body.strategy; sourceTeamIds = body.sourceTeamIds; strategyCalls += 1; }
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ match: { id: 'match-v053' }, player: body }) });
    });
    await page.route('**/api/admin/game-models', route => route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ models: [{ id: 'model-v053', clubId: 'club-v053', name: 'Modelo 4-3-3', season: '2026/2027', principles }], isGlobal: false, canEdit: true }),
    }));

    await page.goto('/jogos/estrategia');
    await expect(page.getByRole('heading', { name: 'Estratégia de jogo' })).toBeVisible();
    await page.getByLabel('Modelo de Jogo').selectOption('model-v053');
    await expect(page.locator('.strategy-principles textarea').first()).toHaveValue('Criar largura e linhas de passe.\n\nOcupar os corredores.');
    await page.getByRole('button', { name: 'Importar desenhos do modelo' }).click();
    await expect(page.locator('.strategy-drawing-layer line')).toHaveCount(1);

    await page.getByLabel('Pesquisar atleta').fill('Julião');
    const crossTeamRow = page.locator('.strategy-roster-row').filter({ hasText: 'Julião' });
    await expect(crossTeamRow).toHaveCount(1);
    await expect(crossTeamRow).toContainText('Iniciados A');
    await page.getByLabel('Pesquisar atleta').fill('');
    const row = page.locator('.strategy-roster-row').first();
    await row.getByRole('checkbox').nth(0).check();
    await crossTeamRow.getByRole('checkbox').first().check();
    await row.getByLabel('Papel de Atleta Teste').selectOption('starter');
    const secondRow = page.locator('.strategy-roster-row').filter({ hasText: 'Segundo Atleta' });
    await secondRow.getByRole('checkbox').first().check();
    await secondRow.getByLabel('Papel de Segundo Atleta').selectOption('starter');
    const formationSelect = page.getByLabel('Sistema tático');
    await formationSelect.selectOption('4-2-3-1');
    await expect(formationSelect).toHaveValue('4-2-3-1');
    const stablePlayerPositions = await page.locator('.strategy-player').evaluateAll(nodes => nodes.map(node => node.getAttribute('aria-label')));
    for (const formation of ['4-4-2', '3-5-2', '5-3-2', '4-2-3-1']) {
      await formationSelect.selectOption(formation);
      await expect(formationSelect).toHaveValue(formation);
      await expect.poll(() => page.locator('.strategy-player').evaluateAll(nodes => nodes.map(node => node.getAttribute('aria-label')))).toEqual(stablePlayerPositions);
    }
    for (const [formation, expectedX, expectedY] of [['4-4-2', 20, 67], ['3-5-2', 25, 67], ['5-3-2', 17, 67]] as const) {
      await formationSelect.selectOption(formation);
      await expect(formationSelect).toHaveValue(formation);
      await expect(page.locator('.strategy-player').nth(1)).toHaveAttribute('aria-label', new RegExp('posição ' + expectedX + ', ' + expectedY));
    }
    await formationSelect.selectOption('4-2-3-1');
    await expect(formationSelect).toHaveValue('4-2-3-1');
    await expect(page.locator('.strategy-player').nth(1)).toHaveAttribute('aria-label', /posição/);
    await page.getByRole('button', { name: 'Adicionar adversário' }).click();
    await expect(page.locator('.strategy-opponent')).toHaveCount(1);
    await expect(page.locator('.strategy-player')).toHaveCount(2);
    await expect(page.locator('.strategy-bench-player')).toHaveCount(1);

    await page.getByRole('button', { name: 'Adicionar seta tática' }).click();
    const pitch = page.locator('.strategy-pitch');
    await pitch.click({ position: { x: 105, y: 115 } });
    await pitch.click({ position: { x: 185, y: 245 } });
    await expect(page.getByText('Seta tática adicionada. Guarda a estratégia para a manter.')).toBeVisible();
    await expect(page.locator('.strategy-drawing-layer line')).toHaveCount(2);

    const opponent = page.locator('.strategy-opponent');
    const before = await opponent.boundingBox();
    if (!before) throw new Error('Marcador adversário sem posição visível');
    const startPoint = { x: before.x + before.width / 2, y: before.y + before.height / 2 };
    const endPoint = { x: before.x + 82, y: before.y + 104 };
    if (/mobile|tablet/i.test(testInfo.project.name)) {
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...startPoint, id: 1 }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...endPoint, id: 1 }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await cdp.detach();
    } else {
      await page.mouse.move(startPoint.x, startPoint.y);
      await page.mouse.down();
      await page.mouse.move(endPoint.x, endPoint.y, { steps: 8 });
      await page.mouse.up();
    }
    await expect(opponent).not.toHaveAttribute('aria-label', /posição 14, 13/);
    const movedLabel = await opponent.getAttribute('aria-label');
    await page.getByRole('button', { name: 'Guardar estratégia e convocatória' }).click();
    await expect(page.getByText('Estratégia, posicionamentos e convocatória guardados.')).toBeVisible();
    expect(savedStrategy.opponentPositions[0]).toMatchObject({ x: expect.any(Number), y: expect.any(Number) });
    await page.reload();
    await expect(page.locator('.strategy-opponent')).toHaveAttribute('aria-label', movedLabel || '');
    expect(savedStrategy).toMatchObject({
      tacticalGameModelId: 'model-v053',
      formation: '4-2-3-1',
      calledUpAthleteIds: ['athlete-v053', 'athlete-juliao', 'athlete-second'],
      startingAthleteIds: ['athlete-v053', 'athlete-second'],
    });
    expect(savedStrategy.principles.offensiveOrganization).toContain('Criar largura');
    expect(savedStrategy.positions).toHaveLength(2);
    expect(savedStrategy.opponentPositions).toHaveLength(1);
    expect(savedStrategy.drawings).toHaveLength(2);
    expect(strategyCalls).toBe(1);
    expect(sourceTeamIds).toMatchObject({ 'athlete-v053': 'team-v053', 'athlete-juliao': 'team-iniciados' });
  });
});
