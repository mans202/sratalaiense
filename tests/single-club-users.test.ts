import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveClubMembership } from '../lib/tenant-policy';
import { canAccessClub, type ClubRole } from '../lib/club-authorization-v034';
for (const role of ['CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE','COACH','GUARDIAN'] as ClubRole[]) {
 test(role + ' only reads its unique club; ambiguous associations deny both clubs', () => {
  const a={clubId:'a',userId:'u',role,isActive:true};
  const b={...a,clubId:'b'};
  assert.ok(resolveClubMembership('u','a',[a]));
  assert.equal(resolveClubMembership('u','b',[a]),null);
  assert.equal(resolveClubMembership('u','a',[a,b]),null);
  assert.equal(resolveClubMembership('u','b',[a,{...b,isActive:false}]),null);
  const actor={id:'u',role,isActive:true,memberships:[a]};
  assert.equal(canAccessClub(actor,'a','read'),true);
  assert.equal(canAccessClub(actor,'b','read'),false);
  assert.equal(canAccessClub({...actor,memberships:[a,b]},'a','read'),false);
 });
}
test('SUPER_ADMIN retains global club access',()=>{
 assert.equal(canAccessClub({id:'s',role:'SUPER_ADMIN',isActive:true,memberships:[]},'b','manage'),true);
});
