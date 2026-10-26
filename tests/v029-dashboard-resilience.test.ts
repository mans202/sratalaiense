import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readDashboardResponse } from '../lib/api-response';

const page = readFileSync('app/dashboard/page.tsx', 'utf8');

test('dashboard uses shared validated HTTP parser', () => {
  assert.match(page, /readDashboardResponse<Dashboard>\(r\)/);
  assert.match(page, /setLoading\(true\);setMessage\(''\);setData\(null\)/);
  assert.match(page, /controller\.abort\(\)/);
});

test('dashboard accepts valid API payload', async () => {
  const payload={counts:{athletes:2},availableSeasons:[],seasons:[],recent:[]};
  assert.deepEqual(await readDashboardResponse(new Response(JSON.stringify(payload),{status:200})),payload);
});

test('dashboard rejects malformed JSON and empty HTTP success', async () => {
  await assert.rejects(readDashboardResponse(new Response('bad json',{status:200})),/interpretar a resposta/);
  await assert.rejects(readDashboardResponse(new Response('',{status:200})),/Não foi possível carregar os dados/);
});

test('dashboard rejects missing required fields', async () => {
  await assert.rejects(readDashboardResponse(new Response(JSON.stringify({counts:{},availableSeasons:[]}),{status:200})),/incompletos/);
});

test('dashboard preserves HTTP 403 errors', async () => {
  await assert.rejects(readDashboardResponse(new Response(JSON.stringify({error:'Acesso negado'}),{status:403})),/Acesso negado/);
});
