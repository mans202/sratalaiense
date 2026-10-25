import test from 'node:test';
import assert from 'node:assert/strict';
import { canViewAthlete } from '../lib/permissions';
import { canAccessAthlete, canAccessDashboard, canSeeAthleteDraft } from '../lib/sports-policy';
import { canManageTeam } from '../lib/training-policy';
import { canSeeEvaluation, canPublishEvaluation } from '../lib/evaluation-policy';
import { canCreateEvaluationInTeam } from '../lib/evaluation-team-policy';
import { managesNotices, canPublish, canEditNotice } from '../lib/announcement-policy';
import { canManageUser, canAssignRole } from '../lib/user-admin-policy';

test('administrative retains coordinator permissions across existing sports and communications', () => {
  const actor = { id: 'staff', role: 'ADMINISTRATIVE' };
  assert.equal(canViewAthlete('ADMINISTRATIVE', actor.id, [], []), true);
  assert.equal(canAccessAthlete(actor, []), true);
  assert.equal(canAccessDashboard(actor), true);
  assert.equal(canSeeAthleteDraft(actor, 'other', []), true);
  assert.equal(canManageTeam(actor.role, actor.id, []), true);
  assert.equal(canSeeEvaluation(actor, { authorId: 'other', status: 'DRAFT' }, false), true);
  assert.equal(canPublishEvaluation(actor, { authorId: 'other', status: 'DRAFT' }, false), true);
  assert.equal(canCreateEvaluationInTeam(actor, { id: 'team', season: '2026', name: 'Team', coachIds: [] }), true);
  assert.equal(managesNotices(actor.role), true);
  assert.equal(canPublish(actor.role, 'ALL', false), true);
  assert.equal(canEditNotice(actor, { authorId: 'other', status: 'PUBLISHED' }, false), true);
});
test('administrative cannot manage or assign administrators', () => {
  assert.equal(canManageUser('ADMINISTRATIVE', 'ADMIN'), false);
  assert.equal(canAssignRole('ADMINISTRATIVE', 'ADMIN'), false);
  assert.equal(canManageUser('ADMINISTRATIVE', 'COACH'), true);
  assert.equal(canAssignRole('ADMINISTRATIVE', 'GUARDIAN'), true);
  assert.equal(canManageTeam('GUARDIAN', 'guardian', []), false);
  assert.equal(managesNotices('GUARDIAN'), false);
});
