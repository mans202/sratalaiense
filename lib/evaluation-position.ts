import { fieldPositions } from './evaluation-criteria';

export const evaluationFieldFormats = ['FUTEBOL_11','FUTEBOL_7','FUTEBOL_5'] as const;
export type EvaluationFieldFormat = typeof evaluationFieldFormats[number];
export type EvaluationPositionValue = { positions: string[]; fieldFormat: EvaluationFieldFormat };

const defaultFieldFormat: EvaluationFieldFormat = 'FUTEBOL_11';

export function parseEvaluationPosition(value: unknown): EvaluationPositionValue {
  if (typeof value !== 'string' || value.trim() === '') return { positions: [], fieldFormat: defaultFieldFormat };
  try {
    const parsed: unknown = JSON.parse(value);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const record = parsed as Record<string, unknown>;
      const positions = Array.isArray(record.positions)
        ? [...new Set(record.positions.filter((item): item is string => typeof item === 'string' && fieldPositions.some(position => position === item)))]
        : [];
      const fieldFormat = evaluationFieldFormats.includes(record.fieldFormat as EvaluationFieldFormat)
        ? record.fieldFormat as EvaluationFieldFormat
        : defaultFieldFormat;
      if (record.version === 1) return { positions, fieldFormat };
    }
  } catch {
    // Existing evaluations store one position as plain text; keep reading them.
  }
  return fieldPositions.some(position => position === value)
    ? { positions: [value], fieldFormat: defaultFieldFormat }
    : { positions: [], fieldFormat: defaultFieldFormat };
}

export function serializeEvaluationPosition(value: unknown): string | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const input = value as Record<string, unknown>;
  if (!Array.isArray(input.positions) || input.positions.length > fieldPositions.length ||
      input.positions.some(position => typeof position !== 'string' || !fieldPositions.some(valid => valid === position)) ||
      !evaluationFieldFormats.includes(input.fieldFormat as EvaluationFieldFormat)) {
    throw new Error('Seleciona posições e um modelo de campo válidos.');
  }
  const positions = [...new Set(input.positions as string[])];
  return JSON.stringify({ version: 1, positions, fieldFormat: input.fieldFormat });
}

export function formatEvaluationPositions(value: unknown): string {
  const parsed = parseEvaluationPosition(value);
  return parsed.positions.length ? parsed.positions.join(', ') : 'Não indicada';
}

export function evaluationFieldFormatLabel(value: unknown): string {
  const parsed = parseEvaluationPosition(value);
  return parsed.fieldFormat === 'FUTEBOL_5' ? 'Futebol 5' : parsed.fieldFormat === 'FUTEBOL_7' ? 'Futebol 7' : 'Futebol 11';
}

export function isValidEvaluationPosition(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  if (value === '') return true;
  try {
    const parsed: unknown = JSON.parse(value);
    if (!parsed || typeof parsed !== 'object' || (parsed as Record<string, unknown>).version !== 1) return false;
    serializeEvaluationPosition(parsed);
    return true;
  } catch {
    return fieldPositions.some(position => position === value);
  }
}
