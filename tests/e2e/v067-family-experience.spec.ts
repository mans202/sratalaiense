import { expect, test } from '@playwright/test';

test.describe('v0.67 — experiência do atleta e da família', () => {
  test('Guardian encontra os percursos familiares na área reservada', async ({ page }) => {
    await page.goto('/__test__/session?role=GUARDIAN');
    await page.goto('/area-reservada');

    const quickLinks = page.locator('.private-card-grid');
    await expect(quickLinks.getByRole('link', { name: /Os meus atletas/ })).toBeVisible();
    await expect(quickLinks.getByRole('link', { name: /Notificações/ })).toBeVisible();
    await expect(quickLinks.getByRole('link', { name: /Inscrições e documentos/ })).toBeVisible();
    await expect(quickLinks.getByRole('link', { name: /Os meus pagamentos/ })).toBeVisible();
    await expect(page.locator('a[href^="/admin/desporto"]')).toHaveCount(0);
  });

  test('Guardian consulta o diretório sem controlos interativos aninhados em ligações', async ({ page }) => {
    await page.goto('/__test__/session?role=GUARDIAN');
    await page.goto('/meus-atletas');

    await expect(page.getByRole('heading', { name: 'Os meus atletas' })).toBeVisible();
    const cards = page.locator('.family-athlete-card');
    for (let index = 0; index < await cards.count(); index++) {
      const card = cards.nth(index);
      await expect(card.locator('a.family-athlete-card-link')).toHaveCount(1);
      await expect(card.locator('a.family-athlete-card-cta')).toHaveCount(1);
      await expect(card.locator('a details')).toHaveCount(0);
      await expect(card.locator('a a')).toHaveCount(0);
    }
  });

  test('Guardian consulta o atleta associado, mas não outro atleta nem outro clube', async ({ page }) => {
    await page.goto('/__test__/session?role=GUARDIAN&club=A');

    const linkedHistory = await page.request.get('/api/athlete-history?athleteId=athlete-a');
    expect(linkedHistory.status()).toBe(200);
    const linkedTraining = await page.request.get('/api/athletes/athlete-a/training-summary');
    expect(linkedTraining.status()).toBe(200);

    await page.goto('/__test__/session?role=GUARDIAN_OTHER&club=A');
    const unlinkedHistory = await page.request.get('/api/athlete-history?athleteId=athlete-a');
    expect(unlinkedHistory.status()).toBe(403);
    const unlinkedTraining = await page.request.get('/api/athletes/athlete-a/training-summary');
    expect(unlinkedTraining.status()).toBe(403);

    await page.goto('/__test__/session?role=GUARDIAN&club=A');
    const crossClubHistory = await page.request.get('/api/athlete-history?athleteId=athlete-b');
    expect(crossClubHistory.status()).toBe(404);
    const crossClubTraining = await page.request.get('/api/athletes/athlete-b/training-summary');
    expect(crossClubTraining.status()).toBe(404);
  });


  test('Perfil do atleta oferece navegação direta para avaliações e evolução', async ({ page }) => {
    await page.goto('/__test__/session?role=GUARDIAN&club=A');
    await page.goto('/atleta/athlete-a/treinos');

    await expect(page.getByRole('heading', { name: 'Atleta Sintético A' })).toBeVisible();
    const profileNav = page.getByRole('navigation', { name: 'Navegação do perfil do atleta' });
    await expect(profileNav.getByRole('link', { name: 'Resumo' })).toHaveAttribute('href', '#athlete-summary');
    await expect(profileNav.getByRole('link', { name: 'Jogos' })).toHaveAttribute('href', '#athlete-matches');
    await expect(profileNav.getByRole('link', { name: 'Avaliações' })).toHaveAttribute('href', '#athlete-evaluations');
    await expect(profileNav.getByRole('link', { name: 'Evolução' })).toHaveAttribute('href', '#athlete-evolution');
    await expect(profileNav.getByRole('link', { name: 'Treinos' })).toHaveAttribute('href', '#athlete-training-history');
    await expect(profileNav.getByRole('link', { name: 'Avaliações' })).toHaveCSS('min-height', '44px');
    await expect(page.locator('#athlete-summary')).toBeVisible();
    await expect(page.locator('#athlete-matches')).toBeVisible();
    await expect(page.locator('#athlete-evaluations')).toBeVisible();
    await expect(page.locator('#athlete-evolution')).toBeVisible();
    await expect(page.locator('#athlete-training-history')).toBeVisible();
  });

  test('Navegação familiar permanece utilizável em ecrãs móveis', async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile');
    await page.goto('/__test__/session?role=GUARDIAN');
    await page.goto('/area-reservada');
    await page.getByRole('button', { name: 'Abrir menu' }).click();
    const sidebar = page.locator('#sra-mobile-navigation');
    await expect(sidebar.getByRole('link', { name: 'Os meus atletas' })).toBeVisible();
    await expect(sidebar.getByRole('link', { name: 'Notificações' })).toBeVisible();
    await expect(sidebar.getByRole('link', { name: 'Inscrições e documentos' })).toBeVisible();
    await expect(sidebar.locator('a[href^="/admin/desporto"]')).toHaveCount(0);
  });
});
