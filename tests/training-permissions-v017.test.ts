import test from 'node:test';
import assert from 'node:assert/strict';
import {canManageTeam} from '../lib/training-policy';
test('ADMIN and COORDINATOR can manage team dashboards',()=>{
 assert.equal(canManageTeam('ADMIN','admin',[]),true);
 assert.equal(canManageTeam('COORDINATOR','coordinator',[]),true);
});
test('COACH can manage only assigned teams',()=>{
 assert.equal(canManageTeam('COACH','coach',['coach']),true);
 assert.equal(canManageTeam('COACH','coach',['other']),false);
});
test('GUARDIAN and unknown roles cannot manage team dashboards',()=>{
 assert.equal(canManageTeam('GUARDIAN','guardian',['guardian']),false);
 assert.equal(canManageTeam('UNKNOWN','unknown',['unknown']),false);
});
