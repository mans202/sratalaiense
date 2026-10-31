import test from 'node:test';
import assert from 'node:assert/strict';
import { validatePlanningCycle, canWritePlanning, canReadPlanning } from '../lib/sports-planning';

const macro = { kind: 'MACRO' as const, startsAt: new Date('2026-07-01'), endsAt: new Date('2027-06-30') };
test('planning hierarchy and date containment', () => {
  assert.equal(validatePlanningCycle({kind:'MACRO',name:'Época',startsAt:macro.startsAt,endsAt:macro.endsAt}), null);
  assert.equal(validatePlanningCycle({kind:'MESO',name:'Preparação',startsAt:new Date('2026-08-01'),endsAt:new Date('2026-09-30'),parent:macro}), null);
  assert.match(validatePlanningCycle({kind:'MICRO',name:'Semana',startsAt:new Date('2026-08-01'),endsAt:new Date('2026-08-07'),parent:macro})!, /Hierarquia/);
  assert.match(validatePlanningCycle({kind:'MESO',name:'Fora da época',startsAt:new Date('2025-01-01'),endsAt:new Date('2025-02-01'),parent:macro})!, /dentro das datas/);
});
test('planning RBAC separates read-only and coach assignment', () => {
  for (const role of ['SUPER_ADMIN','CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE']) assert.equal(canWritePlanning(role,false),true);
  assert.equal(canWritePlanning('COACH',false),false);
  assert.equal(canWritePlanning('COACH',true),true);
  assert.equal(canWritePlanning('GUARDIAN',false),false);
  assert.equal(canReadPlanning('GUARDIAN',false),true);
});
