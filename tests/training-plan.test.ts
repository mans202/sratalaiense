import assert from 'node:assert/strict';
import test from 'node:test';
import { trainingPlanSchema } from '../lib/training-plan';

const exercise = {
  id: 'exercise-1',
  title: 'Saída sob pressão',
  category: 'Jogo reduzido',
  theme: 'Progressão',
  primaryContent: 'Apoio e mobilidade',
  secondaryContent: '',
  offensiveActions: 'Criar linhas de passe',
  defensiveActions: 'Pressionar após perda',
  primaryObjective: 'Progredir com bola',
  secondaryObjective: '',
  series: 3,
  durationMinutes: 8,
  restMinutes: 2,
  scale: 'GROUP',
  format: 'GR+4x3+2 apoios',
  goalkeepersAttack: 1,
  attackers: 4,
  defenders: 3,
  goalkeepersDefense: 0,
  jokers: 2,
  supportPlayers: 0,
  widthMeters: 24,
  lengthMeters: 32,
  description: '',
  rules: '',
  coachingTasks: '',
  equipment: '',
  diagram: { elements: [{ id: 'arrow-1', type: 'arrow', x: 45, y: 132, tx: 55, ty: 140 }] },
};

test('accepts a complete training plan and tactical elements on the full pitch', () => {
  const result = trainingPlanSchema.safeParse({ version: 1, availableAthleteIds: ['athlete-1'], exercises: [exercise] });
  assert.equal(result.success, true);
});

test('rejects unsupported versions, excessive exercises, and out-of-bounds diagram elements', () => {
  assert.equal(trainingPlanSchema.safeParse({ version: 2, availableAthleteIds: [], exercises: [] }).success, false);
  assert.equal(trainingPlanSchema.safeParse({ version: 1, availableAthleteIds: [], exercises: Array(13).fill(exercise) }).success, false);
  assert.equal(trainingPlanSchema.safeParse({ version: 1, availableAthleteIds: [], exercises: [{ ...exercise, diagram: { elements: [{ id: 'bad', type: 'player', x: 10, y: 146 }] } }] }).success, false);
});
