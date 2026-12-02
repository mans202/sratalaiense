export type TacticalStrategyDrawing = {
  kind: 'arrow' | 'line';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  label: string;
};

/**
 * Model drawings use { drawings: [...] } inside each principle's JSON payload.
 * Invalid legacy JSON entries are ignored rather than blocking match preparation.
 */
export function extractTacticalStrategyDrawings(input: unknown): TacticalStrategyDrawing[] {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return [];
  const rows = (input as Record<string, unknown>).drawings;
  if (!Array.isArray(rows)) return [];
  return rows.filter((value): value is TacticalStrategyDrawing => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
    const item = value as Record<string, unknown>;
    return (item.kind === 'arrow' || item.kind === 'line') &&
      ['x1', 'y1', 'x2', 'y2'].every(key =>
        typeof item[key] === 'number' && Number.isFinite(item[key]) &&
        (item[key] as number) >= 0 && (item[key] as number) <= 100
      ) &&
      (item.label === undefined || (typeof item.label === 'string' && item.label.length <= 120));
  }).slice(0, 40).map(item => ({ ...item, label: item.label || '' }));
}
