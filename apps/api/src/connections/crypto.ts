import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

/**
 * AES-256-GCM encryption for saved connection secrets (PRD §8.5/§9).
 * The key comes from CONNECTIONS_ENCRYPTION_KEY (32-byte hex or base64);
 * a missing/invalid key fails closed — callers must surface 503 and never
 * store or return plaintext secrets. Server-only: never import from client
 * components, and never log payloads handled here.
 */

export class ConnectionsEncryptionNotConfiguredError extends Error {
  constructor() {
    super('CONNECTIONS_ENCRYPTION_KEY is not configured.');
    this.name = 'ConnectionsEncryptionNotConfiguredError';
  }
}

const ENCRYPTED_FORMAT_VERSION = 'v1';
const IV_LENGTH_BYTES = 12;
const KEY_LENGTH_BYTES = 32;

/** Parse a 32-byte key from hex (64 chars) or base64; null when invalid. */
export function parseEncryptionKey(raw: string | undefined): Buffer | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^[0-9a-fA-F]+$/.test(trimmed) && trimmed.length % 2 === 0) {
    const hex = Buffer.from(trimmed, 'hex');
    return hex.length === KEY_LENGTH_BYTES ? hex : null;
  }
  // Strict base64: Buffer.from is lenient, so validate shape + round-trip.
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(trimmed)) return null;
  const decoded = Buffer.from(trimmed, 'base64');
  if (decoded.length !== KEY_LENGTH_BYTES) return null;
  if (decoded.toString('base64') !== trimmed) return null;
  return decoded;
}

export function isEncryptionConfigured(): boolean {
  return parseEncryptionKey(process.env.CONNECTIONS_ENCRYPTION_KEY) !== null;
}

export function getEncryptionKey(): Buffer {
  const key = parseEncryptionKey(process.env.CONNECTIONS_ENCRYPTION_KEY);
  if (!key) throw new ConnectionsEncryptionNotConfiguredError();
  return key;
}

function encodePart(buffer: Buffer): string {
  return buffer.toString('base64url');
}

function decodePart(part: string): Buffer {
  return Buffer.from(part, 'base64url');
}

/**
 * Encrypt a UTF-8 string. Format: `v1.<iv>.<authTag>.<ciphertext>`
 * (base64url parts). A fresh IV per call makes equal plaintexts differ.
 */
export function encryptPayload(plaintext: string, key: Buffer): string {
  if (key.length !== KEY_LENGTH_BYTES) {
    throw new ConnectionsEncryptionNotConfiguredError();
  }
  const iv = randomBytes(IV_LENGTH_BYTES);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return [ENCRYPTED_FORMAT_VERSION, encodePart(iv), encodePart(authTag), encodePart(ciphertext)].join('.');
}

/**
 * Decrypt a payload produced by `encryptPayload`. Throws on any tampering
 * (ciphertext, IV, or auth tag), wrong key, or malformed format — callers
 * must treat a throw as "secret unavailable", never fall back to plaintext.
 */
export function decryptPayload(encoded: string, key: Buffer): string {
  if (key.length !== KEY_LENGTH_BYTES) {
    throw new ConnectionsEncryptionNotConfiguredError();
  }
  const parts = encoded.split('.');
  if (parts.length !== 4 || parts[0] !== ENCRYPTED_FORMAT_VERSION) {
    throw new Error('Unsupported encrypted payload format.');
  }
  const [, ivPart, tagPart, cipherPart] = parts;
  if (!ivPart || !tagPart || !cipherPart) {
    throw new Error('Unsupported encrypted payload format.');
  }
  const iv = decodePart(ivPart);
  const authTag = decodePart(tagPart);
  const ciphertext = decodePart(cipherPart);
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
}

export function encryptSecretPayload(payload: Record<string, unknown>, key: Buffer): string {
  return encryptPayload(JSON.stringify(payload), key);
}

export function decryptSecretPayload<T>(encoded: string, key: Buffer): T {
  return JSON.parse(decryptPayload(encoded, key)) as T;
}

/** Masked preview for a secret value: bullets + last 4 chars only. */
export function maskSecretValue(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length <= 4) return '••••';
  return `••••${trimmed.slice(-4)}`;
}

/**
 * Build the `maskedFields` previews stored alongside the ciphertext. The
 * UI may show these; the full secret is never included.
 */
export function buildMaskedFields(payload: Record<string, unknown>): Record<string, string> {
  const masked: Record<string, string> = {};
  for (const [field, value] of Object.entries(payload)) {
    masked[field] = maskSecretValue(typeof value === 'string' ? value : String(value));
  }
  return masked;
}
