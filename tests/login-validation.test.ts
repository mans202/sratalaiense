import assert from 'node:assert/strict';
import test from 'node:test';
import { parseLoginCredentials } from '../lib/login-validation';

test('normaliza email e preserva a palavra-passe', () => {
  assert.deepEqual(parseLoginCredentials({ email: ' USER@Example.COM ', password: ' pass ' }), { email: 'user@example.com', password: ' pass ' });
});

test('rejeita corpos e tipos inválidos', () => {
  for (const body of [null, [], '', {}, { email: 2, password: 'ok' }, { email: 'a@b.pt', password: 2 }]) {
    assert.equal(parseLoginCredentials(body), null);
  }
});

test('rejeita credenciais vazias e acima dos limites', () => {
  for (const body of [{ email: ' ', password: 'ok' }, { email: 'a@b.pt', password: '' }, { email: 'x'.repeat(255), password: 'ok' }, { email: 'a@b.pt', password: 'x'.repeat(1025) }]) {
    assert.equal(parseLoginCredentials(body), null);
  }
});
