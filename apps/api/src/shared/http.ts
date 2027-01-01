import { randomUUID } from 'node:crypto';

export function jsonResponse(body: unknown, status = 200): Response {
  return Response.json(body, { status });
}

/**
 * Correlation id for generic client errors: the client sees only a safe
 * message + this id, while the full error is logged server-side under it.
 * Never log upstream response bodies or secrets under either side.
 */
export function createCorrelationId(): string {
  return randomUUID();
}

export function logServerError(correlationId: string, context: string, err: unknown): void {
  console.error(
    `[${correlationId}] ${context}: ${err instanceof Error ? err.message : 'unknown error'}`,
  );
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
  // Bound growth: only sweep stale keys when the map gets large.
  if (publishRateLimits.size > 1000) {
    for (const [key, stamps] of publishRateLimits) {
      const fresh = stamps.filter((ts) => ts > cutoff);
      if (fresh.length === 0) publishRateLimits.delete(key);
      else publishRateLimits.set(key, fresh);
    }
  }
  const recent = (publishRateLimits.get(userKey) || []).filter((ts) => ts > cutoff);
  if (recent.length >= 10) {
    publishRateLimits.set(userKey, recent);
    return true;
  }
  recent.push(now);
  publishRateLimits.set(userKey, recent);
  return false;
}

function parseIpv4(hostname: string): number[] | null {
  const parts = hostname.split('.');
  if (parts.length !== 4) return null;
  const octets = parts.map((part) => (/^\d+$/.test(part) ? Number(part) : NaN));
  return octets.every((octet) => octet >= 0 && octet <= 255) ? octets : null;
}

function parseIpv6(hostname: string): number[] | null {
  // Expand an embedded IPv4 tail (::ffff:127.0.0.1) into two hextets.
  let addr = hostname;
  const ipv4Tail = addr.match(/(\d+\.\d+\.\d+\.\d+)$/);
  if (ipv4Tail) {
    const tail = ipv4Tail[1];
    if (!tail) return null;
    const octets = parseIpv4(tail);
    if (!octets || octets.length < 4) return null;
    const [o0 = 0, o1 = 0, o2 = 0, o3 = 0] = octets;
    const hi = ((o0 << 8) | o1).toString(16);
    const lo = ((o2 << 8) | o3).toString(16);
    // Head ends with ':' (or '::'), e.g. '::ffff:' + '127.0.0.1'.
    addr = `${hostname.slice(0, ipv4Tail.index)}${hi}:${lo}`;
  }
  const halves = addr.split('::');
  if (halves.length > 2) return null;
  const parseHextets = (side: string): number[] | null => {
    if (side === '') return [];
    const values = side.split(':').map((h) => (/^[0-9a-f]{1,4}$/.test(h) ? parseInt(h, 16) : NaN));
    return values.every((v) => !Number.isNaN(v)) ? values : null;
  };
  const left = parseHextets(halves[0] ?? '');
  const right = halves.length === 2 ? parseHextets(halves[1] ?? '') : [];
  if (left === null || right === null) return null;
  if (halves.length === 1) return left.length === 8 ? left : null;
  const missing = 8 - left.length - right.length;
  if (missing < 1) return null;
  return [...left, ...Array<number>(missing).fill(0), ...right];
}

function isPrivateIpv4(octets: number[]): boolean {
  const a = octets[0] ?? 0;
  const b = octets[1] ?? 0;
  return (
    a === 0 || // 0.0.0.0/8 "this host"
    a === 10 || // 10.0.0.0/8 private
    a === 127 || // 127.0.0.0/8 loopback
    (a === 172 && b >= 16 && b <= 31) || // 172.16.0.0/12 private
    (a === 192 && b === 168) || // 192.168.0.0/16 private
    (a === 169 && b === 254) || // 169.254.0.0/16 link-local
    (a === 100 && b >= 64 && b <= 127) // 100.64.0.0/10 CGNAT
  );
}

function isPrivateIpv6(hextets: number[]): boolean {
  if (hextets.every((h) => h === 0)) return true; // :: unspecified
  if (hextets.slice(0, 7).every((h) => h === 0) && hextets[7] === 1) return true; // ::1 loopback
  // IPv4-mapped ::ffff:a.b.c.d — the WHATWG parser rewrites the tail to hextets.
  if (hextets.slice(0, 5).every((h) => h === 0) && hextets[5] === 0xffff) {
    const h6 = hextets[6] ?? 0;
    const h7 = hextets[7] ?? 0;
    return isPrivateIpv4([h6 >> 8, h6 & 0xff, h7 >> 8, h7 & 0xff]);
  }
  const first = hextets[0] ?? 0;
  return (
    (first >> 6) === 0b1111111010 || // fe80::/10 link-local (fe80–febf)
    (first >> 9) === 0b1111110 // fc00::/7 unique-local (fc00–fdff)
  );
}

export function isBlockedUrl(urlString: string): { blocked: boolean; reason?: string } {
  try {
    const parsed = new URL(urlString);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { blocked: true, reason: 'Invalid protocol. Only HTTP and HTTPS are permitted.' };
    }
    // WHATWG URL keeps IPv6 brackets in hostname and normalizes odd IPv4 forms
    // (e.g. 2130706433, 0x7f000001) to dotted decimal, so literal checks suffice.
    const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '');
    if (hostname === '169.254.169.254' || hostname === 'metadata.google.internal') {
      return { blocked: true, reason: 'Access to cloud instance metadata is prohibited.' };
    }
    if (hostname === 'localhost' || hostname.endsWith('.localhost')) {
      return { blocked: true, reason: 'Access to localhost is prohibited.' };
    }
    // Literal-host checks only: no DNS resolution, so a public name resolving to a
    // private address (DNS rebinding) is not caught here — enforce at fetch time.
    const ipv4 = parseIpv4(hostname);
    if (ipv4 && isPrivateIpv4(ipv4)) {
      return { blocked: true, reason: 'Access to private or internal IP addresses is prohibited.' };
    }
    if (hostname.includes(':')) {
      const ipv6 = parseIpv6(hostname);
      if (ipv6 && isPrivateIpv6(ipv6)) {
        return { blocked: true, reason: 'Access to private or internal IP addresses is prohibited.' };
      }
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
