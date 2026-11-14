export function isAllowedTurnstileHostname(hostname: unknown, configured: string | undefined): boolean {
  if (typeof hostname !== 'string' || !configured) return false;
  const allowed = configured
    .split(',')
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
  return allowed.includes(hostname.trim().toLowerCase());
}

export async function verifyTurnstile(token: unknown, expectedAction: string, ip?: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret || typeof token !== 'string' || token.length < 10 || token.length > 2048) return false;

  try {
    const params = new URLSearchParams({ secret, response: token });
    if (ip && ip !== 'unknown') params.set('remoteip', ip);
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params,
      signal: AbortSignal.timeout(5000),
      cache: 'no-store',
    });
    if (!response.ok) return false;

    const result = await response.json() as { success?: boolean; hostname?: string; action?: string };
    const configuredHosts = process.env.TURNSTILE_ALLOWED_HOSTNAMES ?? process.env.TURNSTILE_ALLOWED_HOSTNAME;
    return result.success === true
      && result.action === expectedAction
      && isAllowedTurnstileHostname(result.hostname, configuredHosts);
  } catch {
    return false;
  }
}
