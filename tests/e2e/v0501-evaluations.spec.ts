import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.describe('v0.50.1 evaluation permissions and family visibility', () => {
  test('SUPER_ADMIN, coordinator and assigned coach have only their authorized evaluation scope', async ({ browser }) => {
    for (const role of ['SUPER_ADMIN', 'COORDINATOR', 'COACH'] as const) {
      const context = await browser.newContext();
      const page = await context.newPage();
      try {
        await page.goto('/__test__/session?role=' + role);
        const athletes = await page.request.get('/api/evaluation-athletes');
        const athleteBody = await athletes.text();
        expect(athletes.status(), role + ' athlete access: ' + athleteBody).toBe(200);
        const athletePayload = JSON.parse(athleteBody);
        expect(athletePayload.athletes.some((a: { id: string }) => a.id === 'athlete-a')).toBe(true);

        const ownClub = await page.request.get('/api/evaluations?athleteId=athlete-a');
        expect(ownClub.status(), role + ' evaluation access: ' + await ownClub.text()).toBe(200);
        const ownPayload = await ownClub.json();
        expect(ownPayload.canManage).toBe(role !== 'COACH');

        const otherAthlete = await page.request.get('/api/evaluations?athleteId=athlete-b');
        if (role === 'SUPER_ADMIN') expect(otherAthlete.status()).toBe(200);
        else expect(otherAthlete.status()).toBe(403);
      } finally {
        await context.close();
      }
    }

    const guardianContext = await browser.newContext();
    try {
      const guardianPage = await guardianContext.newPage();
      await guardianPage.goto('/__test__/session?role=GUARDIAN');
      expect((await guardianPage.request.get('/api/evaluation-athletes')).status()).toBe(403);
      expect((await guardianPage.request.get('/api/evaluations?athleteId=athlete-a')).status()).toBe(403);
    } finally {
      await guardianContext.close();
    }
  });

  test('coordinator creates, saves, edits and publishes an evaluation; guardian sees only the individual published report', async ({ page }, info) => {
    test.setTimeout(90000);
    const marker = 'QA-V0501-' + info.project.name;
    const internalNote = 'NOTA_INTERNA-' + info.project.name;

    await page.goto('/__test__/session?role=COORDINATOR');
    await page.goto('/avaliacoes');
    const coordinatorA11y = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(coordinatorA11y.violations, JSON.stringify(coordinatorA11y.violations)).toEqual([]);
    await page.getByRole('button', { name: 'Criar avaliação' }).click();
    await page.getByLabel('Jogador').selectOption('athlete-a');
    await page.getByLabel('Equipa e época').selectOption('team-a');
    const quarter = info.project.name === 'mobile' ? 3 : 2;
    await page.getByLabel('Trimestre').selectOption(String(quarter));
    await page.getByLabel('Ano').fill('2026');
    await page.getByRole('button', { name: 'Guardar rascunho' }).click();
    await expect(page.getByText('Rascunho guardado.')).toBeVisible();

    await page.getByRole('button', { name: 'Gerir avaliações' }).click();
    const management = page.locator('section[aria-label="Selecionar atleta para gestão"]');
    await management.locator('select').selectOption('athlete-a');
    const draftToEdit = page.locator('.evaluation-history article.card').filter({ hasText: `${quarter}.º trimestre de 2026` }).first();
    await expect(draftToEdit).toBeVisible();
    await draftToEdit.getByRole('button', { name: 'Editar rascunho' }).click();
    await expect(page.getByRole('heading', { name: 'Identificação' })).toBeVisible();
    await page.getByRole('button', { name: 'Continuar' }).click();

    for (let group = 0; group < 5; group++) {
      const criteria = page.locator('.evaluation-criterion');
      const count = await criteria.count();
      expect(count).toBeGreaterThan(0);
      for (let index = 0; index < count; index++) {
        await criteria.nth(index).locator('.rating-options label').nth(4).click();
      }
      await page.getByRole('button', { name: 'Continuar' }).click();
    }

    await page.getByLabel('Observação geral').fill(marker + ' — evolução técnica e comportamento.');
    await page.getByLabel('Pontos fortes').fill('Passe e comunicação.');
    await page.getByLabel('Pontos a melhorar').fill('Velocidade de decisão.');
    await page.getByLabel('Diretor técnico / responsável pela avaliação').fill(internalNote);
    await page.getByRole('button', { name: 'Continuar' }).click();
    await expect(page.getByText('26 de 26 critérios avaliados')).toBeVisible();
    await page.getByRole('button', { name: 'Guardar alterações' }).click();
    await expect(page.getByText('Rascunho guardado.')).toBeVisible();

    await page.getByRole('button', { name: 'Gerir avaliações' }).click();
    await management.locator('select').selectOption('athlete-a');
    const draft = page.locator('.evaluation-history article.card').filter({ hasText: marker });
    await expect(draft).toBeVisible();
    await expect(draft).toContainText('Rascunho');
    page.once('dialog', dialog => dialog.accept());
    await draft.getByRole('button', { name: 'Publicar avaliação' }).click();
    await expect(page.getByText('Avaliação publicada.')).toBeVisible();
    const evaluationListResponse = await page.request.get('/api/evaluations?athleteId=athlete-a');
    expect(evaluationListResponse.status()).toBe(200);
    const evaluationList = await evaluationListResponse.json();
    const publishedEvaluation = evaluationList.evaluations.find((item: { observation?: string }) => item.observation?.includes(marker));
    expect(publishedEvaluation?.id).toBeTruthy();

    const reportCard = page.locator('.evaluation-history article.card').filter({ hasText: marker });
    await reportCard.getByRole('button', { name: 'Ver ficha / Imprimir' }).click();
    const report = page.getByRole('dialog', { name: 'Ficha de avaliação do jogador' });
    await expect(report).toBeVisible();
    await expect(report.locator('.report-club-logo')).toHaveAttribute('src', /^data:image\/png;base64,/);
    await expect(report.locator('.report-athlete-photo')).toHaveAttribute('src', /^data:image\/png;base64,/);
    await expect(report.locator('.evaluation-radar')).toBeVisible();
    await expect(report.locator('.evaluation-radar polygon')).toHaveCount(6);
    const imageWidths = await report.locator('img').evaluateAll(images => images.map(image => (image as HTMLImageElement).naturalWidth));
    expect(imageWidths.length).toBe(2);
    expect(imageWidths.every(width => width > 0)).toBe(true);
    await page.evaluate(() => {
      Object.defineProperty(window, 'print', {
        configurable: true,
        value: () => { document.documentElement.dataset.printRequested = 'true'; },
      });
    });
    await page.getByRole('button', { name: 'Imprimir / Guardar PDF' }).click();
await expect(page.locator('html')).toHaveAttribute('data-print-requested', 'true');
    if (testInfo.project.name === 'desktop') {
      const pdf = await page.pdf({ format: 'A4', printBackground: true });
      expect(pdf.subarray(0, 5).toString('ascii')).toBe('%PDF-');
      expect(pdf.byteLength).toBeGreaterThan(1000);
    }
    await page.getByRole('button', { name: 'Fechar ficha' }).click();


    await page.goto('/__test__/session?role=GUARDIAN');
    const profileResponse = await page.request.get('/api/athletes/athlete-a/training-summary');
    expect(profileResponse.status(), await profileResponse.text()).toBe(200);
    const profile = await profileResponse.json();
    expect(profile.athlete.id).toBe('athlete-a');
    expect(profile.evaluations.every((item: { status?: string; deletedAt?: string | null }) => item.status === undefined && item.deletedAt === undefined)).toBe(true);
    expect(profile.history.every((item: { notes: string }) => item.notes === '')).toBe(true);

    const historyResponse = await page.request.get('/api/athlete-history?athleteId=athlete-a');
    expect(historyResponse.status(), await historyResponse.text()).toBe(200);
    const history = await historyResponse.json();
    expect(history.athlete.id).toBe('athlete-a');
    expect(history.evaluations.every((item: { status: string }) => item.status === 'PUBLISHED')).toBe(true);
    expect(history.evaluations.every((item: Record<string, unknown>) => !('technicalDirector' in item) && !('observation' in item))).toBe(true);
    expect([403, 404]).toContain((await page.request.get('/api/athlete-history?athleteId=athlete-b')).status());
    expect([403, 404]).toContain((await page.request.get('/api/athletes/athlete-b/training-summary')).status());

    await page.goto('/meus-atletas');
    const guardianA11y = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(guardianA11y.violations, JSON.stringify(guardianA11y.violations)).toEqual([]);
    await expect(page.getByText(marker)).toBeVisible();
    const familyReport = page.locator('.family-latest-evaluation').filter({ hasText: marker });
    await expect(familyReport).toHaveCount(1);
    await expect(familyReport.getByText('Pontos fortes:')).toBeVisible();
    await expect(page.getByText(internalNote)).toHaveCount(0);
    await expect(page.getByText('Análise coletiva')).toHaveCount(0);
    await expect(page.getByText('Estratégia de jogo')).toHaveCount(0);
    await expect(page.getByText('Atleta Sintético B')).toHaveCount(0);
    expect((await page.request.get('/api/evaluations?athleteId=athlete-a')).status()).toBe(403);

    await page.goto('/__test__/session?role=COORDINATOR');
    const reopened = await page.request.patch('/api/evaluations', { data: { id: publishedEvaluation.id, action: 'REOPEN' } });
    expect(reopened.status(), await reopened.text()).toBe(200);

    await page.goto('/__test__/session?role=GUARDIAN');
    await page.goto('/meus-atletas');
    await expect(page.getByText(marker)).toHaveCount(0);

    await page.goto('/__test__/session?role=COORDINATOR');
    const republished = await page.request.patch('/api/evaluations', { data: { id: publishedEvaluation.id, status: 'PUBLISHED' } });
    expect(republished.status(), await republished.text()).toBe(200);

    await page.goto('/__test__/session?role=GUARDIAN');
    await page.goto('/meus-atletas');
    await expect(page.getByText(marker)).toBeVisible();
  });
});
