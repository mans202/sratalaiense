export const tacticalPrinciples = [
  { key: 'offensiveOrganization', label: 'Organização ofensiva' },
  { key: 'defensiveTransition', label: 'Transição defensiva' },
  { key: 'defensiveOrganization', label: 'Organização defensiva' },
  { key: 'offensiveTransition', label: 'Transição ofensiva' },
  { key: 'offensiveSetPieces', label: 'Bolas paradas ofensivas' },
  { key: 'defensiveSetPieces', label: 'Bolas paradas defensivas' },
] as const;

export type TacticalPrincipleKey = typeof tacticalPrinciples[number]['key'];
export type TacticalPrinciple = {
  description: string;
  coachingPoints: string;
  drawing: Record<string, unknown>;
};
export type TacticalPrinciples = Record<TacticalPrincipleKey, TacticalPrinciple>;

export function emptyTacticalPrinciples(): TacticalPrinciples {
  return Object.fromEntries(tacticalPrinciples.map(({ key }) => [
    key, { description: '', coachingPoints: '', drawing: {} },
  ])) as TacticalPrinciples;
}

export function validateTacticalGameModel(input: unknown): string | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return 'Modelo inválido';
  const value = input as Record<string, unknown>;
  if (typeof value.name !== 'string' || !value.name.trim() || value.name.trim().length > 120) return 'O nome deve ter entre 1 e 120 caracteres';
  if (value.season !== undefined && value.season !== null && (typeof value.season !== 'string' || value.season.length > 30)) return 'Época inválida';
  if (value.description !== undefined && value.description !== null && (typeof value.description !== 'string' || value.description.length > 3000)) return 'Descrição inválida';
  const principles = value.principles;
  if (!principles || typeof principles !== 'object' || Array.isArray(principles)) return 'Os seis princípios são obrigatórios';
  for (const { key } of tacticalPrinciples) {
    const item = (principles as Record<string, unknown>)[key];
    if (!item || typeof item !== 'object' || Array.isArray(item)) return 'Configuração de princípio inválida';
    const fields = item as Record<string, unknown>;
    if (typeof fields.description !== 'string' || fields.description.length > 5000) return 'Descrição de princípio inválida';
    if (typeof fields.coachingPoints !== 'string' || fields.coachingPoints.length > 3000) return 'Pontos de treino inválidos';
    if (!fields.drawing || typeof fields.drawing !== 'object' || Array.isArray(fields.drawing)) return 'Desenho tático inválido';
  }
  try {
    if (JSON.stringify(principles).length > 120_000) return 'O conteúdo tático excede o limite permitido';
  } catch {
    return 'Conteúdo tático inválido';
  }
  return null;
}
