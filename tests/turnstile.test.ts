import assert from 'node:assert/strict';
import test from 'node:test';
import { isAllowedTurnstileHostname } from '../lib/turnstile';

test('accepts the legacy single-host configuration', () => {
  assert.equal(isAllowedTurnstileHostname('sratalaiense.vercel.app', 'sratalaiense.vercel.app'), true);
});

test('accepts any explicitly configured hostname', () => {
  const configured = 'sratalaiense.vercel.app, newgameacademy.app, www.newgameacademy.app';
  assert.equal(isAllowedTurnstileHostname('www.newgameacademy.app', configured), true);
  assert.equal(isAllowedTurnstileHostname('newgameacademy.app', configured), true);
});

test('normalizes case and whitespace but rejects unlisted hosts', () => {
  assert.equal(isAllowedTurnstileHostname('WWW.NEWGAMEACADEMY.APP', ' www.newgameacademy.app '), true);
  assert.equal(isAllowedTurnstileHostname('attacker.example', 'newgameacademy.app,www.newgameacademy.app'), false);
  assert.equal(isAllowedTurnstileHostname('www.newgameacademy.app', undefined), false);
});
