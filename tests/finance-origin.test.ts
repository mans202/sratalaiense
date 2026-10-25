import test from 'node:test';
import assert from 'node:assert/strict';
import { financeOriginAllowed } from '../lib/finance-origin';

test('finance same-origin check uses public Host behind a reverse proxy', () => {
  const proxy = new Request('http://127.0.0.1:3100/api/finance', {
    headers: { host: '127.0.0.1:3101', origin: 'http://127.0.0.1:3101' },
  });
  assert.equal(financeOriginAllowed(proxy), true);
  const malicious = new Request('http://127.0.0.1:3100/api/finance', {
    headers: { host: '127.0.0.1:3101', origin: 'https://evil.example' },
  });
  assert.equal(financeOriginAllowed(malicious), false);
  const nonBrowser = new Request('https://sratalaiense.vercel.app/api/finance');
  assert.equal(financeOriginAllowed(nonBrowser), true);
});
