import test from 'node:test';
import assert from 'node:assert/strict';
import { guardianCanReadProfiles, guardianCanAccessAthlete } from '../lib/guardian-access';

test('anonymous users cannot access guardian profiles',()=>assert.equal(guardianCanReadProfiles(null),false));
test('guardians can read their linked profiles',()=>assert.equal(guardianCanReadProfiles('GUARDIAN'),true));
for(const role of ['ADMIN','COORDINATOR','COACH'])test(role+' cannot use guardian-only API',()=>assert.equal(guardianCanReadProfiles(role),false));

test('linked guardian can read athlete',()=>assert.equal(guardianCanAccessAthlete('guardian-1',[{userId:'guardian-1'}]),true));
test('unlinked guardian cannot read athlete',()=>assert.equal(guardianCanAccessAthlete('guardian-2',[{userId:'guardian-1'}]),false));
test('empty user id cannot read athlete',()=>assert.equal(guardianCanAccessAthlete('',[{userId:''}]),false));
