import assert from 'node:assert/strict';
import test from 'node:test';
import { canSeeEvaluation, canPublishEvaluation } from '../lib/evaluation-policy';
import { canCreateEvaluationInTeam } from '../lib/evaluation-team-policy';

const ownDraft = { authorId: 'coach-1', status: 'DRAFT' };
const otherDraft = { authorId: 'coach-2', status: 'DRAFT' };
const published = { authorId: 'coach-2', status: 'PUBLISHED' };

test('encarregados não consultam nem publicam avaliações nesta API', () => {
  const guardian = { id: 'guardian-1', role: 'GUARDIAN' };
  assert.equal(canSeeEvaluation(guardian, published, true), false);
  assert.equal(canPublishEvaluation(guardian, ownDraft, true), false);
});

test('treinador só consulta rascunho próprio e avaliações publicadas quando associado', () => {
  const coach = { id: 'coach-1', role: 'COACH' };
  assert.equal(canSeeEvaluation(coach, ownDraft, true), true);
  assert.equal(canSeeEvaluation(coach, otherDraft, true), false);
  assert.equal(canSeeEvaluation(coach, published, true), true);
  assert.equal(canSeeEvaluation(coach, published, false), false);
});

test('publicação exige rascunho e autoria para treinadores', () => {
  const coach = { id: 'coach-1', role: 'COACH' };
  assert.equal(canPublishEvaluation(coach, ownDraft, true), true);
  assert.equal(canPublishEvaluation(coach, ownDraft, false), false);
  assert.equal(canPublishEvaluation(coach, otherDraft, true), false);
  assert.equal(canPublishEvaluation(coach, published, true), false);
});

test('administradores e coordenadores podem publicar rascunhos, não publicados', () => {
  for (const role of ['ADMIN', 'COORDINATOR']) {
    const actor = { id: 'staff', role };
    assert.equal(canPublishEvaluation(actor, ownDraft, false), true);
    assert.equal(canPublishEvaluation(actor, published, true), false);
  }
});

test('criação de avaliação respeita equipa associada', () => {
  const team = { id: 't', name: 'A', season: '2026', coachIds: ['coach-1'] };
  assert.equal(canCreateEvaluationInTeam({ id: 'coach-1', role: 'COACH' }, team), true);
  assert.equal(canCreateEvaluationInTeam({ id: 'coach-2', role: 'COACH' }, team), false);
  assert.equal(canCreateEvaluationInTeam({ id: 'guardian', role: 'GUARDIAN' }, team), false);
  assert.equal(canCreateEvaluationInTeam({ id: 'admin', role: 'ADMIN' }, team), true);
});
