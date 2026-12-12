import assert from 'node:assert/strict';
import test from 'node:test';
import { isAllowedTurnstileHostname, verifyTurnstile } from '../lib/turnstile';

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

async function withTurnstileEnvironment(
  values: Record<string, string | undefined>,
  run: () => Promise<void>,
) {
  const previous = new Map<string, string | undefined>();
  for (const [key, value] of Object.entries(values)) {
    previous.set(key, process.env[key]);
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  const originalFetch = globalThis.fetch;
  try {
    await run();
  } finally {
    globalThis.fetch = originalFetch;
    for (const [key, value] of previous) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

function mockSiteverify(
  payload: Record<string, unknown>,
  status = 200,
  onRequest?: (input: RequestInfo | URL, init?: RequestInit) => void,
) {
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    onRequest?.(input, init);
    return new Response(JSON.stringify(payload), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;
}

const validResponse = {
  success: true,
  hostname: 'www.newgameacademy.app',
  action: 'login',
};

test('fails closed when the secret or token is missing/invalid', async () => {
  await withTurnstileEnvironment(
    {
      TURNSTILE_SECRET_KEY: undefined,
      TURNSTILE_ALLOWED_HOSTNAMES: 'www.newgameacademy.app',
      TURNSTILE_ALLOWED_HOSTNAME: undefined,
    },
    async () => {
      let calls = 0;
      globalThis.fetch = (async () => {
        calls += 1;
        return new Response('{}');
      }) as typeof fetch;
      assert.equal(await verifyTurnstile('a-valid-looking-token', 'login'), false);
      process.env.TURNSTILE_SECRET_KEY = 'test-secret';
      assert.equal(await verifyTurnstile('', 'login'), false);
      assert.equal(await verifyTurnstile('x'.repeat(2049), 'login'), false);
      assert.equal(calls, 0);
    },
  );
});

test('sends a no-store Siteverify POST and accepts a matching action and hostname', async () => {
  await withTurnstileEnvironment(
    {
      TURNSTILE_SECRET_KEY: 'test-secret',
      TURNSTILE_ALLOWED_HOSTNAMES: 'newgameacademy.app, www.newgameacademy.app',
      TURNSTILE_ALLOWED_HOSTNAME: undefined,
    },
    async () => {
      let requestUrl = '';
      let requestInit: RequestInit | undefined;
      mockSiteverify(validResponse, 200, (input, init) => {
        requestUrl = String(input);
        requestInit = init;
      });

      assert.equal(await verifyTurnstile('valid-token-value', 'login', '203.0.113.10'), true);
      assert.equal(requestUrl, 'https://challenges.cloudflare.com/turnstile/v0/siteverify');
      assert.equal(requestInit?.method, 'POST');
      assert.equal(requestInit?.cache, 'no-store');
      assert.equal(requestInit?.headers && (requestInit.headers as Record<string, string>)['Content-Type'], 'application/x-www-form-urlencoded');
      const body = new URLSearchParams(String(requestInit?.body));
      assert.equal(body.get('secret'), 'test-secret');
      assert.equal(body.get('response'), 'valid-token-value');
      assert.equal(body.get('remoteip'), '203.0.113.10');
    },
  );
});

test('rejects provider failure, wrong action and unlisted hostname', async () => {
  await withTurnstileEnvironment(
    {
      TURNSTILE_SECRET_KEY: 'test-secret',
      TURNSTILE_ALLOWED_HOSTNAMES: 'www.newgameacademy.app',
      TURNSTILE_ALLOWED_HOSTNAME: undefined,
    },
    async () => {
      mockSiteverify({ ...validResponse, success: false });
      assert.equal(await verifyTurnstile('valid-token-value', 'login'), false);

      mockSiteverify({ ...validResponse, action: 'password_reset' });
      assert.equal(await verifyTurnstile('valid-token-value', 'login'), false);

      mockSiteverify({ ...validResponse, hostname: 'attacker.example' });
      assert.equal(await verifyTurnstile('valid-token-value', 'login'), false);
    },
  );
});

test('rejects non-success HTTP responses and provider/network exceptions', async () => {
  await withTurnstileEnvironment(
    {
      TURNSTILE_SECRET_KEY: 'test-secret',
      TURNSTILE_ALLOWED_HOSTNAMES: 'www.newgameacademy.app',
      TURNSTILE_ALLOWED_HOSTNAME: undefined,
    },
    async () => {
      mockSiteverify(validResponse, 503);
      assert.equal(await verifyTurnstile('valid-token-value', 'login'), false);

      globalThis.fetch = (async () => {
        throw new Error('network unavailable');
      }) as typeof fetch;
      assert.equal(await verifyTurnstile('valid-token-value', 'login'), false);
    },
  );
});

test('supports the legacy hostname variable when the plural variable is absent', async () => {
  await withTurnstileEnvironment(
    {
      TURNSTILE_SECRET_KEY: 'test-secret',
      TURNSTILE_ALLOWED_HOSTNAMES: undefined,
      TURNSTILE_ALLOWED_HOSTNAME: 'www.newgameacademy.app',
    },
    async () => {
      mockSiteverify(validResponse);
      assert.equal(await verifyTurnstile('valid-token-value', 'login'), true);
    },
  );
});
