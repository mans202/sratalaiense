import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('athlete history exposes completed-match appearances and minutes', () => {
  const api = readFileSync('app/api/athlete-history/route.ts', 'utf8');
  const page = readFileSync('app/historico-atletas/page.tsx', 'utf8');
  assert.match(api, /matchPlayerStat\.findMany/);
  assert.match(api, /played\s*:\s*true/);
  assert.match(api, /status\s*:\s*'COMPLETED'/);
  assert.match(api, /matchStats/);
  assert.match(page, /Presenças e minutos nos jogos/);
  assert.match(page, /Minutos jogados/);
  assert.match(page, /visibleMatchStats/);
});
