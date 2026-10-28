import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const page = readFileSync('app/area-reservada/page.tsx', 'utf8');

test('sports roles have a direct link to games', () => {
  assert.match(page, /sport\?\[\{href:'\/jogos'/);
  assert.match(page, /title:'Jogos e resultados'/);
});

test('finance navigation is restricted to authorized management roles', () => {
  assert.match(page, /\['SUPER_ADMIN','CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE'\]\.includes\(user\.role\)\?\[\{href:'\/financeiro'/);
  assert.doesNotMatch(page, /sport\?\[\{href:'\/financeiro'/);
});

test('existing dashboard, training and admin destinations remain accessible', () => {
  for (const route of ['/dashboard', '/treinos', '/admin/desporto']) {
    assert.ok(page.includes("href:'" + route + "'"), route);
  }
});

test('guardian receives payment navigation while management-only finance card remains restricted', () => {
  assert.match(page, /title:'Os meus pagamentos'/);
  assert.match(page, /user\.role==='GUARDIAN'\?\[/);
  assert.match(page, /href:'\/financeiro',icon:'€',title:'Os meus pagamentos'/);
});
