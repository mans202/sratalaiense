import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultPermission } from '../lib/club-permissions';

test('coordinator has the expected club-management and technical permissions', () => {
  assert.equal(defaultPermission('COORDINATOR', 'USERS', 'VIEW'), true);
  assert.equal(defaultPermission('COORDINATOR', 'USERS', 'CREATE'), true);
  assert.equal(defaultPermission('COORDINATOR', 'USERS', 'MANAGE'), true);
  assert.equal(defaultPermission('COORDINATOR', 'ATHLETES', 'UPDATE'), true);
  assert.equal(defaultPermission('COORDINATOR', 'TEAMS', 'UPDATE'), true);
  assert.equal(defaultPermission('COORDINATOR', 'PLANNING', 'MANAGE'), true);
  assert.equal(defaultPermission('COORDINATOR', 'TRAINING', 'DELETE'), true);
  assert.equal(defaultPermission('COORDINATOR', 'EVALUATIONS', 'PUBLISH'), true);
});

test('coach can perform day-to-day work without receiving club administration', () => {
  assert.equal(defaultPermission('COACH', 'ATHLETES', 'VIEW'), true);
  assert.equal(defaultPermission('COACH', 'ATHLETES', 'CREATE'), true);
  assert.equal(defaultPermission('COACH', 'ATHLETES', 'UPDATE'), true);
  assert.equal(defaultPermission('COACH', 'TRAINING', 'CREATE'), true);
  assert.equal(defaultPermission('COACH', 'MATCHES', 'UPDATE'), true);
  assert.equal(defaultPermission('COACH', 'EVALUATIONS', 'CREATE'), true);
  assert.equal(defaultPermission('COACH', 'FINANCE', 'VIEW'), false);
  assert.equal(defaultPermission('COACH', 'USERS', 'MANAGE'), false);
  assert.equal(defaultPermission('COACH', 'TEAMS', 'DELETE'), false);
});
