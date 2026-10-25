export const MAX_FINANCE_RECEIPT_BYTES = 5 * 1024 * 1024;

export type ReceiptMime = 'application/pdf' | 'image/png' | 'image/jpeg' | 'image/webp';

export function detectReceiptMime(bytes: Uint8Array): ReceiptMime | null {
  if (bytes.length >= 5 && String.fromCharCode(...bytes.subarray(0, 5)) === '%PDF-') return 'application/pdf';
  if (bytes.length >= 8 && [137,80,78,71,13,10,26,10].every((v,i) => bytes[i] === v)) return 'image/png';
  if (bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return 'image/jpeg';
  if (bytes.length >= 12 && String.fromCharCode(...bytes.subarray(0,4)) === 'RIFF' && String.fromCharCode(...bytes.subarray(8,12)) === 'WEBP') return 'image/webp';
  return null;
}

export function receiptExtension(mime: ReceiptMime): string {
  return ({'application/pdf':'pdf','image/png':'png','image/jpeg':'jpg','image/webp':'webp'} as const)[mime];
}
