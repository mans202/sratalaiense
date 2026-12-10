import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultFormationForTeamFormat, formationsForTeamFormat, maxStartersForTeamFormat } from '../lib/match-formations';
test('only exposes formations for the selected football format',()=>{
 assert.deepEqual(formationsForTeamFormat('F5'),['1-2-1','2-1-1','1-1-2','2-2']);
 assert.ok(formationsForTeamFormat('F7').includes('2-3-1'));
 assert.ok(formationsForTeamFormat('F11').includes('4-3-3'));
 assert.ok(!formationsForTeamFormat('F7').includes('4-3-3'));
 assert.ok(!formationsForTeamFormat('F5').includes('2-3-1'));
});
test('returns default formations and starter limits per format',()=>{
 assert.equal(defaultFormationForTeamFormat('F5'),'1-2-1');
 assert.equal(defaultFormationForTeamFormat('F7'),'2-3-1');
 assert.equal(defaultFormationForTeamFormat('F11'),'4-3-3');
 assert.equal(maxStartersForTeamFormat('F5'),5);
 assert.equal(maxStartersForTeamFormat('F7'),7);
 assert.equal(maxStartersForTeamFormat('F11'),11);
});
