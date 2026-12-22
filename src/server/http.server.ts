export function jsonResponse(body: unknown, status = 200): Response {
  return Response.json(body, { status });
}

export function clientIp(request: Request): string {
  return (
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    'unknown'
  );
}

const publishRateLimits = new Map<string, number[]>();

export function isRateLimited(userKey: string): boolean {
  const now = Date.now();
  const cutoff = now - 60_000;
  const recent = (publishRateLimits.get(userKey) || []).filter((ts) => ts > cutoff);
  if (recent.length >= 10) {
    publishRateLimits.set(userKey, recent);
    return true;
  }
  recent.push(now);
  publishRateLimits.set(userKey, recent);
  return false;
}

export function isBlockedUrl(urlString: string): { blocked: boolean; reason?: string } {
  try {
    const parsed = new URL(urlString);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { blocked: true, reason: 'Invalid protocol. Only HTTP and HTTPS are permitted.' };
    }
    const hostname = parsed.hostname.toLowerCase();
    if (hostname === '169.254.169.254' || hostname === 'metadata.google.internal') {
      return { blocked: true, reason: 'Access to cloud instance metadata is prohibited.' };
    }
    return { blocked: false };
  } catch {
    return { blocked: true, reason: 'Malformed URL provided.' };
  }
}

export function isPlaceholderServerKey(val: unknown): boolean {
  if (typeof val !== 'string') return true;
  const trimmed = val.trim();
  if (trimmed.length < 8) return true;
  const lower = trimmed.toLowerCase();
  return (
    trimmed === 'sk_live_demo_init_0942_unlocked' ||
    trimmed === 'AIzaSyA891283jkl-9831kl98a83210-PROD' ||
    lower.includes('sample') ||
    lower.includes('demo_init') ||
    lower.includes('placeholder')
  );
}
