import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const page = readFileSync('app/financeiro/page.tsx', 'utf8');

test('finance API responses are parsed from text with explicit invalid JSON handling', () => {
  assert.match(page, /const raw = await response\.text\(\)/);
  assert.match(page, /JSON\.parse\(raw\)/);
  assert.match(page, /O servidor devolveu uma resposta inválida/);
  assert.doesNotMatch(page, /response\.json\(\)\.catch/);
});

test('finance API rejects empty successful bodies and preserves HTTP error messages', () => {
  assert.match(page, /if \(!response\.ok\)/);
  assert.match(page, /typeof body\.error === 'string'/);
  assert.match(page, /O servidor devolveu uma resposta vazia/);
});
