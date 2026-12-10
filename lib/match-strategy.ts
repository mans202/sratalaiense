export const matchStrategyPrinciples = [
  'offensiveOrganization',
  'defensiveTransition',
  'defensiveOrganization',
  'offensiveTransition',
  'offensiveSetPieces',
  'defensiveSetPieces',
] as const;

export type MatchStrategyPrinciple = typeof matchStrategyPrinciples[number];
export type MatchStrategyPosition = { athleteId: string; x: number; y: number };
export type MatchStrategyOpponentPosition = { id: string; x: number; y: number };
export type MatchStrategyDrawing = { kind: 'arrow' | 'line'; x1: number; y1: number; x2: number; y2: number; label: string };
export type MatchStrategy = {
  tacticalGameModelId: string | null;
  formation: string;
  notes: string;
  principles: Record<MatchStrategyPrinciple, string>;
  calledUpAthleteIds: string[];
  startingAthleteIds: string[];
  positions: MatchStrategyPosition[];
  opponentPositions?: MatchStrategyOpponentPosition[];
  drawings: MatchStrategyDrawing[];
};

import { formationsForTeamFormat, type TeamGameFormat } from './match-formations';

export function validateMatchStrategy(input: unknown, maxStarters = 11, gameFormat: TeamGameFormat = 'F11'): string | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return 'Estratégia inválida';
  const value = input as Record<string, unknown>;
  if (value.tacticalGameModelId !== null && value.tacticalGameModelId !== undefined &&
      (typeof value.tacticalGameModelId !== 'string' || value.tacticalGameModelId.length > 64)) return 'Modelo de jogo inválido';
  if (typeof value.formation !== 'string' || !formationsForTeamFormat(gameFormat).includes(value.formation)) return 'Sistema tático incompatível com o formato de jogo da equipa';
  if (typeof value.notes !== 'string' || value.notes.length > 3000) return 'As notas da estratégia excedem o limite permitido';
  if (!value.principles || typeof value.principles !== 'object' || Array.isArray(value.principles)) return 'Os seis princípios são obrigatórios';
  const principles = value.principles as Record<string, unknown>;
  for (const key of matchStrategyPrinciples) {
    if (typeof principles[key] !== 'string' || (principles[key] as string).length > 3000) return 'Conteúdo de princípio inválido';
  }
  for (const field of ['calledUpAthleteIds', 'startingAthleteIds'] as const) {
    if (!Array.isArray(value[field]) || value[field].length > 30 || value[field].some(id => typeof id !== 'string' || !id || id.length > 64) || new Set(value[field]).size !== value[field].length) return 'Convocatória ou titulares inválidos';
  }
  if ((value.startingAthleteIds as string[]).length > maxStarters) return 'A equipa titular não pode exceder ' + maxStarters + ' atletas';
  if (!(value.startingAthleteIds as string[]).every(id => (value.calledUpAthleteIds as string[]).includes(id))) return 'Todos os titulares têm de estar convocados';
  if (!Array.isArray(value.positions) || value.positions.length > 30) return 'Posicionamentos inválidos';
  const ids = new Set<string>();
  for (const position of value.positions) {
    if (!position || typeof position !== 'object' || Array.isArray(position)) return 'Posicionamento inválido';
    const item = position as Record<string, unknown>;
    if (typeof item.athleteId !== 'string' || !item.athleteId || item.athleteId.length > 64 || ids.has(item.athleteId)) return 'Atleta duplicado ou inválido no quadro tático';
    if (typeof item.x !== 'number' || !Number.isFinite(item.x) || item.x < 0 || item.x > 100 ||
        typeof item.y !== 'number' || !Number.isFinite(item.y) || item.y < 0 || item.y > 100) return 'Coordenadas táticas inválidas';
    if (!(value.calledUpAthleteIds as string[]).includes(item.athleteId)) return 'Só os atletas convocados podem ter posição no quadro tático';
    ids.add(item.athleteId);
  }
  if (value.opponentPositions !== undefined) {
    if (!Array.isArray(value.opponentPositions)) return 'Posicionamentos adversários inválidos';
    if (value.opponentPositions.length > 11) return 'Não podes representar mais de 11 jogadores adversários';
    const opponentIds = new Set<string>();
    for (const opponent of value.opponentPositions) {
      if (!opponent || typeof opponent !== 'object' || Array.isArray(opponent)) return 'Posicionamento adversário inválido';
      const item = opponent as Record<string, unknown>;
      if (typeof item.id !== 'string' || !item.id || item.id.length > 64 || opponentIds.has(item.id)) return 'Identificador adversário inválido ou duplicado';
      if (typeof item.x !== 'number' || !Number.isFinite(item.x) || item.x < 0 || item.x > 100 || typeof item.y !== 'number' || !Number.isFinite(item.y) || item.y < 0 || item.y > 100) return 'Coordenadas adversárias inválidas';
      opponentIds.add(item.id);
    }
  }
  if (!Array.isArray(value.drawings) || value.drawings.length > 40) return 'Desenhos táticos inválidos';
  for (const drawing of value.drawings) {
    if (!drawing || typeof drawing !== 'object' || Array.isArray(drawing)) return 'Desenho tático inválido';
    const item = drawing as Record<string, unknown>;
    if (item.kind !== 'arrow' && item.kind !== 'line') return 'Tipo de desenho tático inválido';
    for (const coordinate of ['x1', 'y1', 'x2', 'y2']) {
      const number = item[coordinate];
      if (typeof number !== 'number' || !Number.isFinite(number) || number < 0 || number > 100) return 'Coordenadas do desenho tático inválidas';
    }
    if (typeof item.label !== 'string' || item.label.length > 120) return 'Legenda do desenho tático inválida';
  }
  try {
    if (JSON.stringify(value).length > 40_000) return 'A estratégia excede o limite permitido';
  } catch {
    return 'Estratégia inválida';
  }
  return null;
}

export function moveStrategyPosition(
  positions: readonly MatchStrategyPosition[],
  athleteId: string,
  x: number,
  y: number,
): MatchStrategyPosition[] {
  const next = positions.filter(position => position.athleteId !== athleteId);
  next.push({ athleteId, x: Math.round(Math.min(100, Math.max(0, x))), y: Math.round(Math.min(100, Math.max(0, y))) });
  return next;
}
