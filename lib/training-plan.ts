import { z } from 'zod';

const boundedText = (max: number) => z.string().max(max);
const diagramElement = z.object({
  id: z.string().min(1).max(80),
  type: z.enum(['player', 'goalkeeper', 'ball', 'cone', 'goal', 'mannequin', 'zone', 'arrow']),
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
  tx: z.number().min(0).max(100).optional(),
  ty: z.number().min(0).max(100).optional(),
  rx: z.number().min(1).max(50).optional(),
  ry: z.number().min(1).max(50).optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  label: z.string().max(30).optional(),
});
export const exerciseBlockSchema = z.object({
  id: z.string().min(1).max(80),
  libraryId: z.string().max(80).optional(),
  title: boundedText(160),
  category: boundedText(80),
  theme: boundedText(120),
  primaryContent: boundedText(240),
  secondaryContent: boundedText(240),
  offensiveActions: boundedText(500),
  defensiveActions: boundedText(500),
  primaryObjective: boundedText(500),
  secondaryObjective: boundedText(500),
  series: z.number().int().min(1).max(100),
  durationMinutes: z.number().min(0).max(240),
  restMinutes: z.number().min(0).max(120),
  scale: z.enum(['INDIVIDUAL', 'GROUP', 'SECTOR', 'INTERSECTOR', 'TEAM']),
  format: boundedText(80),
  goalkeepersAttack: z.number().int().min(0).max(30),
  attackers: z.number().int().min(0).max(60),
  defenders: z.number().int().min(0).max(60),
  goalkeepersDefense: z.number().int().min(0).max(30),
  jokers: z.number().int().min(0).max(30),
  supportPlayers: z.number().int().min(0).max(30),
  widthMeters: z.number().min(0).max(120),
  lengthMeters: z.number().min(0).max(120),
  description: boundedText(5000),
  rules: boundedText(3000),
  coachingTasks: boundedText(3000),
  equipment: boundedText(1000),
  diagram: z.object({ elements: z.array(diagramElement).max(100) }),
});
export const trainingPlanSchema = z.object({
  version: z.literal(1),
  availableAthleteIds: z.array(z.string().min(1).max(80)).max(200),
  exercises: z.array(exerciseBlockSchema).max(12),
});
export type ExerciseBlock = z.infer<typeof exerciseBlockSchema>;
export type TrainingPlan = z.infer<typeof trainingPlanSchema>;
