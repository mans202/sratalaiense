export function financeOriginAllowed(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  const url = new URL(request.url);
  // The browser-facing Host may differ from the internal Next.js port behind a proxy.
  const host = request.headers.get('host') || url.host;
  return origin === url.protocol + '//' + host;
}
