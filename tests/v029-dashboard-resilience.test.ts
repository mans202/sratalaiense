import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const page = readFileSync('app/dashboard/page.tsx', 'utf8');

test('dashboard parses API text defensively and validates required fields', () => {
  assert.match(page, /await r\.text\(\)/);
  assert.match(page, /JSON\.parse\(raw\)/);
  assert.match(page, /Array\.isArray\(body\.availableSeasons\)/);
  assert.doesNotMatch(page, /await r\.json\(\)/);
});

test('dashboard clears stale results when loading a new season', () => {
  assert.match(page, /setLoading\(true\);setMessage\(''\);setData\(null\)/);
  assert.match(page, /controller\.abort\(\)/);
});
