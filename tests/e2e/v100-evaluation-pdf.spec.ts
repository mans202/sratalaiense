import { expect, test } from '@playwright/test';
import { evaluationCriteria } from '../../lib/evaluation-criteria';

test.skip(process.env.SRA_EVALUATION_PDF_E2E !== 'true', 'Dedicated isolated PDF fixture is enabled by the CI workflow');

test('Chromium generates an intact A4 evaluation PDF with the correct club and athlete images', async ({ page, browser }) => {
  await page.goto('/__test__/session?role=COORDINATOR&club=A');

  const createdResponse = await page.request.post('/api/evaluations', {
    data: {
      athleteId: 'athlete-a',
      teamId: 'team-a',
      periodYear: 2026,
      periodQuarter: 4,
      birthDate: '2014-04-15',
      position: '',
      observation: 'PDF-REPORT-CONTENT — avaliação sintética para verificar a exportação.',
      strengths: 'Passe, receção e comunicação.',
      improvements: 'Velocidade de decisão.',
      technicalDirector: 'QA PDF New Game',
      scores: evaluationCriteria.map(criterion => ({ criterion, score: 4 })),
    },
  });
  expect(createdResponse.status(), await createdResponse.text()).toBe(201);
  const created = await createdResponse.json();

  const publishedResponse = await page.request.patch('/api/evaluations', {
    data: { id: created.evaluation.id, status: 'PUBLISHED' },
  });
  expect(publishedResponse.status(), await publishedResponse.text()).toBe(200);

  await page.goto('/avaliacoes');
  const management = page.locator('section[aria-label="Selecionar atleta para gestão"]');
  await management.locator('select').selectOption('athlete-a');

  const card = page.locator('.evaluation-history article.card').filter({ hasText: 'PDF-REPORT-CONTENT' });
  await expect(card).toBeVisible();
  await card.getByRole('button', { name: 'Ver ficha / Imprimir' }).click();

  const report = page.locator('#evaluation-print');
  await expect(report).toBeVisible();
  await expect(report).toContainText('Ficha de avaliação do jogador');
  await expect(report).toContainText('Atleta Sintético A');
  await expect(report).toContainText('PDF-REPORT-CONTENT');
  await expect(report.locator('.report-club-brand .eyebrow')).not.toContainText('Clube não identificado');

  await expect(report.locator('.report-club-logo')).toHaveAttribute('src', /^data:image\/svg\+xml;base64,/);
  await expect(report.locator('.report-athlete-photo')).toHaveAttribute('src', /^data:image\/svg\+xml;base64,/);
  await expect(report.locator('.evaluation-radar polygon')).toHaveCount(6);

  await page.evaluate(() => {
    window.print = () => { document.documentElement.dataset.printRequested = 'true'; };
  });
  await page.getByRole('button', { name: 'Imprimir / Guardar PDF' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-print-requested', 'true');

  const images = report.locator('img');
  await expect(images).toHaveCount(2);
  for (let index = 0; index < await images.count(); index++) {
    const image = images.nth(index);
    await expect.poll(() => image.evaluate(node => (node as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    await expect.poll(() => image.evaluate(node => (node as HTMLImageElement).naturalHeight)).toBeGreaterThan(0);
  }

  const pdf = await page.pdf({ format: 'A4', printBackground: true, preferCSSPageSize: true });
  expect(pdf.subarray(0, 5).toString('ascii')).toBe('%PDF-');
  expect(pdf.byteLength).toBeGreaterThan(5_000);
  const pdfStructure = pdf.toString('latin1');
  expect(pdfStructure).toContain('%%EOF');
  expect((pdfStructure.match(/\/Type\s*\/Page\b/g) || []).length).toBeGreaterThan(0);


  const guardianContext = await browser.newContext({ baseURL: 'http://127.0.0.1:3101' });
  try {
    const guardianPage = await guardianContext.newPage();
    await guardianPage.goto('/__test__/session?role=GUARDIAN&club=A');

    const ownHistoryResponse = await guardianPage.request.get('/api/athlete-history?athleteId=athlete-a');
    expect(ownHistoryResponse.status(), await ownHistoryResponse.text()).toBe(200);
    const ownHistory = await ownHistoryResponse.json();
    expect(ownHistory.evaluations.some((item: { id: string }) => item.id === created.evaluation.id)).toBe(true);

    const otherHistoryResponse = await guardianPage.request.get('/api/athlete-history?athleteId=athlete-b');
    expect([403, 404]).toContain(otherHistoryResponse.status());

    const managementResponse = await guardianPage.request.get('/api/evaluations?athleteId=athlete-a');
    expect(managementResponse.status()).toBe(403);
  } finally {
    await guardianContext.close();
  }
});
