import assert from 'node:assert/strict';
import test from 'node:test';
import { canSeeEvaluation, canPublishEvaluation } from '../lib/evaluation-policy';

const admin={id:'admin',role:'ADMIN'};
const coordinator={id:'coordinator',role:'COORDINATOR'};
const coach={id:'coach-a',role:'COACH'};
const other={id:'coach-b',role:'COACH'};
const guardian={id:'guardian',role:'GUARDIAN'};
const draft={authorId:'coach-a',status:'DRAFT'};
const published={authorId:'coach-a',status:'PUBLISHED'};

test('admin can see and publish drafts',()=>{
 assert.equal(canSeeEvaluation(admin,draft,false),true);
 assert.equal(canPublishEvaluation(admin,draft,false),true);
});
test('coordinator can see and publish any draft',()=>{
 assert.equal(canSeeEvaluation(coordinator,draft,false),true);
 assert.equal(canPublishEvaluation(coordinator,draft,false),true);
 assert.equal(canPublishEvaluation(coordinator,published,false),false);
});
test('assigned coach sees own draft and published evaluation',()=>{
 assert.equal(canSeeEvaluation(coach,draft,true),true);
 assert.equal(canSeeEvaluation(coach,published,true),true);
 assert.equal(canPublishEvaluation(coach,draft,true),true);
});
test('assigned coach cannot see or publish other coach draft',()=>{
 assert.equal(canSeeEvaluation(other,draft,true),false);
 assert.equal(canPublishEvaluation(other,draft,true),false);
 assert.equal(canSeeEvaluation(other,published,true),true);
});
test('unassigned coach cannot see or publish evaluations',()=>{
 assert.equal(canSeeEvaluation(coach,draft,false),false);
 assert.equal(canSeeEvaluation(coach,published,false),false);
 assert.equal(canPublishEvaluation(coach,draft,false),false);
});
test('guardian cannot see or publish',()=>{
 assert.equal(canSeeEvaluation(guardian,published,true),false);
 assert.equal(canPublishEvaluation(guardian,draft,true),false);
});
test('published evaluation cannot be published twice',()=>{
 assert.equal(canPublishEvaluation(coach,published,true),false);
 assert.equal(canPublishEvaluation(admin,published,true),false);
});
