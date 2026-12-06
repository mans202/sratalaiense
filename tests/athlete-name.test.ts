import test from 'node:test';
import assert from 'node:assert/strict';
import { athleteDisplayName, athleteOfficialName } from '../lib/athlete-name';

test('display name falls back to the official full name when empty', () => {
  assert.equal(athleteDisplayName({ fullName: '  Maria José Silva  ', displayName: '  ' }), 'Maria José Silva');
});

test('display name is preferred for everyday presentation', () => {
  assert.equal(athleteDisplayName({ fullName: 'Maria José Silva', displayName: 'Mimi' }), 'Mimi');
});

test('official documents always prefer full name', () => {
  assert.equal(athleteOfficialName({ fullName: 'Maria José Silva', displayName: 'Mimi', name: 'Mimi' }), 'Maria José Silva');
});

test('legacy records remain readable during compatibility transition', () => {
  assert.equal(athleteDisplayName({ name: 'João da Silva' }), 'João da Silva');
  assert.equal(athleteOfficialName({ name: 'João da Silva' }), 'João da Silva');
});
