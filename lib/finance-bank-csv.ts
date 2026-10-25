/** Safe, read-only CSV statement preview. No payments are confirmed by importing a file. */
export type BankStatementRow = { date: string; reference: string; amountCents: number; duplicate?: boolean };
export type BankStatementPreview = { rows: BankStatementRow[]; rejected: number };
const MAX_ROWS = 2000;
const MAX_BYTES = 512_000;

function parseCsvLine(line: string, delimiter: string): string[] | null {
  const cells: string[] = [];
  let cell = '', quoted = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (quoted && line[i + 1] === '"') { cell += '"'; i++; }
      else if (!quoted && cell.length === 0) quoted = true;
      else if (quoted) quoted = false;
      else return null;
    } else if (char === delimiter && !quoted) { cells.push(cell.trim()); cell = ''; }
    else cell += char;
  }
  if (quoted) return null;
  cells.push(cell.trim());
  return cells;
}
function parseCents(raw: string): number | null {
  const value = raw.trim().replace(/\s/g, '');
  if (!/^[+]?(?:\d{1,9})(?:[.,]\d{1,2})?$/.test(value)) return null;
  const [whole, fraction = ''] = value.replace('+', '').replace(',', '.').split('.');
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return Number.isSafeInteger(cents) && cents > 0 && cents <= 100_000_000 ? cents : null;
}
function validCalendarDate(date: string): boolean {
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(date)) return false;
  const parsed = new Date(date + 'T00:00:00Z');
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
}
export function previewBankStatementCsv(input: string): BankStatementPreview {
  if (new TextEncoder().encode(input).byteLength > MAX_BYTES) throw new Error('CSV_TOO_LARGE');
  const lines = input.replace(/^\uFEFF/, '').split(/\r?\n/).filter(line => line.trim());
  if (lines.length < 2 || lines.length > MAX_ROWS + 1) throw new Error('INVALID_CSV_SIZE');
  const delimiter = (lines[0].match(/;/g) || []).length >= (lines[0].match(/,/g) || []).length ? ';' : ',';
  const headers = parseCsvLine(lines[0], delimiter)?.map(v => v.toLowerCase());
  if (!headers) throw new Error('INVALID_CSV_HEADER');
  const dateIndex = headers.indexOf('data'), refIndex = headers.indexOf('referencia'), amountIndex = headers.indexOf('valor');
  if ([dateIndex, refIndex, amountIndex].some(i => i < 0) || new Set(headers).size !== headers.length) throw new Error('INVALID_CSV_HEADER');
  const rows: BankStatementRow[] = [];
  let rejected = 0;
  const seen = new Set<string>();
  for (const line of lines.slice(1)) {
    const cells = parseCsvLine(line, delimiter);
    if (!cells || cells.length !== headers.length) { rejected++; continue; }
    const date = cells[dateIndex], reference = cells[refIndex].toUpperCase().replace(/\s+/g, ' ').trim();
    const amountCents = parseCents(cells[amountIndex]);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !validCalendarDate(date) ||
        !/^[A-Z0-9 ._/-]{6,120}$/.test(reference) || amountCents === null) { rejected++; continue; }
    const fingerprint = `${date}|${reference}|${amountCents}`;
    const duplicate = seen.has(fingerprint);
    seen.add(fingerprint);
    rows.push({ date, reference, amountCents, ...(duplicate ? { duplicate: true } : {}) });
  }
  return { rows, rejected };
}
