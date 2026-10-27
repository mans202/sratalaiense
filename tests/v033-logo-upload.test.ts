import assert from 'node:assert/strict';
import test from 'node:test';
import { uploadClubLogo } from '../lib/club-logo-upload';

test('valid logo upload uses mocked public Blob and persists returned URL', async () => {
  const saved: string[] = [];
  let calls = 0;
  const url = await uploadClubLogo({
    clubId: 'synthetic-club', bytes: Uint8Array.from([137,80,78,71,13,10,26,10]),
    mime: 'image/png', ext: 'png', token: 'synthetic-token',
    putBlob: async (path, payload, options) => {
      calls++;
      assert.match(path, /^clubs\/synthetic-club\/logos\/[\w-]+\.png$/);
      assert.equal(payload.length, 8);
      assert.deepEqual(options, { access: 'public', token: 'synthetic-token', contentType: 'image/png', addRandomSuffix: false, allowOverwrite: false });
      return { url: 'https://mock-blob.example/clubs/synthetic-club/logo.png' };
    },
    saveUrl: async value => { saved.push(value); },
  });
  assert.equal(calls, 1);
  assert.equal(url, 'https://mock-blob.example/clubs/synthetic-club/logo.png');
  assert.deepEqual(saved, [url]);
});

test('mocked Blob failure never persists URL', async () => {
  let persisted = false;
  await assert.rejects(uploadClubLogo({
    clubId: 'synthetic-club', bytes: Uint8Array.from([1]), mime: 'image/png', ext: 'png', token: 'synthetic-token',
    putBlob: async () => { throw new Error('mock storage unavailable'); },
    saveUrl: async () => { persisted = true; },
  }), /mock storage unavailable/);
  assert.equal(persisted, false);
});

test('persistence error is propagated rather than claiming success', async () => {
  await assert.rejects(uploadClubLogo({
    clubId: 'synthetic-club', bytes: Uint8Array.from([1]), mime: 'image/png', ext: 'png', token: 'synthetic-token',
    putBlob: async () => ({ url: 'https://mock-blob.example/test.png' }),
    saveUrl: async () => { throw new Error('mock database unavailable'); },
  }), /mock database unavailable/);
});
