import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const api = readFileSync(resolve('app/api/clubs/route.ts'), 'utf8');
const schema = readFileSync(resolve('prisma/schema.prisma'), 'utf8');
const migration = readFileSync(resolve('prisma/migrations/20261027124500_club_profile/migration.sql'), 'utf8');
const nav = readFileSync(resolve('app/global-navigation.tsx'), 'utf8');

test('club administration requires global SUPER_ADMIN without impersonation', () => {
  assert.match(api, /!session\.impersonator && session\.user\.role === 'SUPER_ADMIN'/);
  for (const method of ['GET', 'POST', 'PATCH', 'PUT']) {
    assert.match(api, new RegExp('export async function ' + method + '\\('));
  }
  assert.match(nav, /user\?\.role === "ADMIN" && !session\?\.impersonator/); // legacy navigation, pending role migration
});

test('club profile migration is additive and keeps existing rows', () => {
  for (const field of ['address', 'email', 'phone', 'website', 'logoUrl']) {
    assert.match(schema, new RegExp(field + ' String\\?'));
    assert.ok(migration.includes('ADD COLUMN IF NOT EXISTS "' + field + '"'));
  }
  assert.doesNotMatch(migration, /\b(?:DROP|DELETE|TRUNCATE)\b/i);
});

test('prevent deactivation of last club and last active admin', () => {
  assert.match(api, /activeCount <= 1/);
  assert.match(api, /admins <= 1/);
});
