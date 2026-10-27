import assert from "node:assert/strict";
import test from "node:test";
import { canAccessClub, sameClub, type TenantActor } from "../lib/club-authorization-v034";
const actor: TenantActor = { id:"u1", role:"CLUB_MANAGER", isActive:true, memberships:[{clubId:"club-a",role:"CLUB_MANAGER",isActive:true}] };
test("club manager can manage own club but never another",()=>{
  assert.equal(canAccessClub(actor,"club-a","manage_members"),true);
  assert.equal(canAccessClub(actor,"club-b","manage_members"),false);
  assert.equal(canAccessClub(actor,undefined,"read"),false);
});
test("inactive membership and user are denied",()=>{
  assert.equal(canAccessClub({...actor,isActive:false},"club-a","read"),false);
  assert.equal(canAccessClub({...actor,memberships:[{clubId:"club-a",role:"CLUB_MANAGER",isActive:false}]},"club-a","read"),false);
});
test("global super-admin can manage clubs but not unscoped resources",()=>{
  assert.equal(canAccessClub({...actor,role:"SUPER_ADMIN",memberships:[]},"club-b","manage_brand"),true);
  assert.equal(canAccessClub({...actor,role:"SUPER_ADMIN",memberships:[]},null,"manage"),false);
});
test("coach cannot manage members or finance; guardians read only",()=>{
  const coach={...actor,memberships:[{clubId:"club-a",role:"COACH" as const,isActive:true}]};
  assert.equal(canAccessClub(coach,"club-a","evaluate"),true);
  assert.equal(canAccessClub(coach,"club-a","finance"),false);
  assert.equal(canAccessClub(coach,"club-a","manage_members"),false);
});
test("linked athlete/team/coach/guardian must share the same club",()=>{
  assert.equal(sameClub("club-a","club-a","club-a"),true);
  assert.equal(sameClub("club-a","club-a","club-b"),false);
  assert.equal(sameClub("club-a","club-a",null),false);
});

test("legacy ADMIN membership cannot administer club or escalate privileges",()=>{
  const legacy={...actor,memberships:[{clubId:"club-a",role:"ADMIN" as const,isActive:true}]};
  assert.equal(canAccessClub(legacy,"club-a","manage_members"),false);
  assert.equal(canAccessClub(legacy,"club-a","manage_brand"),false);
  assert.equal(canAccessClub(legacy,"club-a","read"),true);
});
test("membership role never grants global SUPER_ADMIN privileges",()=>{
  const spoofed={...actor,memberships:[{clubId:"club-a",role:"SUPER_ADMIN" as const,isActive:true}]};
  assert.equal(canAccessClub(spoofed,"club-a","manage"),false);
});
