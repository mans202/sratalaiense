import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readJsonResponse } from '../lib/api-response';

const page = readFileSync('app/financeiro/page.tsx', 'utf8');

test('finance uses shared HTTP response parser', () => {
  assert.match(page, /readJsonResponse<Record<string, any>>\(response\)/);
});

test('finance accepts valid JSON responses', async () => {
  const result = await readJsonResponse<{ charges: unknown[] }>(new Response(JSON.stringify({charges:[]}), {status:200}));
  assert.deepEqual(result, {charges:[]});
});

test('finance reports malformed JSON', async () => {
  await assert.rejects(readJsonResponse(new Response('<html>broken</html>', {status:502})), /interpretar a resposta/);
});

test('finance rejects empty success body', async () => {
  await assert.rejects(readJsonResponse(new Response('', {status:200})), /Não foi possível carregar os dados/);
});

test('finance preserves HTTP 403 server error', async () => {
  await assert.rejects(readJsonResponse(new Response(JSON.stringify({error:'Acesso negado.'}), {status:403})), /Acesso negado/);
});

test('finance handles HTTP 503 with non-specific JSON error', async () => {
  await assert.rejects(readJsonResponse(new Response('{}', {status:503})), /Não foi possível concluir o pedido/);
});
