import assert from 'node:assert/strict';
import test from 'node:test';
import { canAccessDashboard, canAccessAthlete, canSeeAthleteDraft } from '../lib/sports-policy';
import { authorsNotices, managesNotices } from '../lib/announcement-policy';
import { canManageTeam } from '../lib/training-policy';
import { canSeeEvaluation, canPublishEvaluation } from '../lib/evaluation-policy';
import { resolveClubMembership } from '../lib/tenant-policy';

for (const role of ['SUPER_ADMIN', 'CLUB_MANAGER']) {
  test(role + ' retains sports and communications actions after tenant authorization', () => {
    const actor = { id: 'reviewed-actor', role };
    assert.equal(canAccessDashboard(actor), true);
    assert.equal(canAccessAthlete(actor, []), true);
    assert.equal(canSeeAthleteDraft(actor, 'another-author', []), true);
    assert.equal(canManageTeam(role, actor.id, []), true);
    assert.equal(authorsNotices(role), true);
    assert.equal(managesNotices(role), true);
    assert.equal(canSeeEvaluation(actor, { authorId: 'another-author', status: 'DRAFT' }, false), true);
    assert.equal(canPublishEvaluation(actor, { authorId: 'another-author', status: 'DRAFT' }, false), true);
  });
}
test('a membership cannot confer the global SUPER_ADMIN role', () => {
  assert.equal(resolveClubMembership('local-user', 'club-a', [
    { userId: 'local-user', clubId: 'club-a', role: 'SUPER_ADMIN', isActive: true },
  ]), null);
});
