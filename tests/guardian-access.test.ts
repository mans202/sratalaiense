import test from 'node:test';
import assert from 'node:assert/strict';
import { guardianCanReadProfiles } from '../lib/guardian-access';

test('anonymous users cannot access guardian profiles',()=>assert.equal(guardianCanReadProfiles(null),false));
test('guardians can read their linked profiles',()=>assert.equal(guardianCanReadProfiles('GUARDIAN'),true));
for(const role of ['ADMIN','COORDINATOR','COACH'])test(role+' cannot use guardian-only API',()=>assert.equal(guardianCanReadProfiles(role),false));
