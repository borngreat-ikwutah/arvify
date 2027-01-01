/**
 * Short-lived realtime tickets (PR7). Browsers cannot set Authorization
 * on a WebSocket and the api session cookie does not reliably ride a
 * cross-site upgrade, so the ticket POST (authenticated, membership
 * checked) mints a 60s HMAC-SHA256 token bound to workspace + user.
 * The upgrade endpoint verifies signature + expiry, then re-checks
 * membership before handing off to the Durable Object.
 */

export interface RealtimeTicketPayload {
  ws: string;
  uid: string;
  name?: string;
  email?: string;
  exp: number;
}

export const REALTIME_TICKET_TTL_MS = 60_000;

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(value: string): Uint8Array {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(value.length / 4) * 4, '=');
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function hmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

export async function signRealtimeTicket(
  secret: string,
  input: { workspaceId: string; uid: string; name?: string; email?: string },
  now = Date.now()
): Promise<{ ticket: string; expiresAt: string }> {
  const payload: RealtimeTicketPayload = {
    ws: input.workspaceId,
    uid: input.uid,
    ...(input.name ? { name: input.name } : {}),
    ...(input.email ? { email: input.email } : {}),
    exp: now + REALTIME_TICKET_TTL_MS
  };
  const payloadPart = bytesToBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const key = await hmacKey(secret);
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payloadPart));
  return {
    ticket: `${payloadPart}.${bytesToBase64Url(new Uint8Array(signature))}`,
    expiresAt: new Date(payload.exp).toISOString()
  };
}

/** Returns the payload only for a well-signed, unexpired ticket for this workspace. */
export async function verifyRealtimeTicket(
  secret: string,
  ticket: string,
  workspaceId: string,
  now = Date.now()
): Promise<RealtimeTicketPayload | null> {
  const dot = ticket.indexOf('.');
  if (dot <= 0) return null;
  const payloadPart = ticket.slice(0, dot);
  const signaturePart = ticket.slice(dot + 1);
  if (!signaturePart || signaturePart.includes('.')) return null;
  let payload: unknown;
  try {
    payload = JSON.parse(new TextDecoder().decode(base64UrlToBytes(payloadPart))) as unknown;
  } catch {
    return null;
  }
  if (!payload || typeof payload !== 'object') return null;
  const candidate = payload as Partial<RealtimeTicketPayload>;
  if (typeof candidate.ws !== 'string' || typeof candidate.uid !== 'string' || typeof candidate.exp !== 'number') {
    return null;
  }
  if (candidate.ws !== workspaceId || candidate.exp <= now) return null;
  let valid = false;
  try {
    const key = await hmacKey(secret);
    valid = await crypto.subtle.verify(
      'HMAC',
      key,
      base64UrlToBytes(signaturePart) as BufferSource,
      new TextEncoder().encode(payloadPart)
    );
  } catch {
    return null;
  }
  if (!valid) return null;
  return {
    ws: candidate.ws,
    uid: candidate.uid,
    ...(typeof candidate.name === 'string' ? { name: candidate.name } : {}),
    ...(typeof candidate.email === 'string' ? { email: candidate.email } : {}),
    exp: candidate.exp
  };
}
