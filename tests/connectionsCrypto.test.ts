import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import {
  buildMaskedFields,
  decryptPayload,
  decryptSecretPayload,
  encryptPayload,
  encryptSecretPayload,
  maskSecretValue,
  parseEncryptionKey,
} from '../src/server/connections/crypto';

// Test keys are generated in-test; never hardcode a production key.
const testKey = randomBytes(32);
const otherKey = randomBytes(32);

test('encrypt/decrypt round-trips a payload', () => {
  const payload = { apiKey: 'super-secret-value-1234', region: 'us-east-1' };
  const encoded = encryptSecretPayload(payload, testKey);
  assert.ok(!encoded.includes('super-secret-value-1234'));
  assert.deepEqual(decryptSecretPayload(encoded, testKey), payload);
});

test('each encryption uses a fresh IV', () => {
  const a = encryptPayload('same-plaintext', testKey);
  const b = encryptPayload('same-plaintext', testKey);
  assert.notEqual(a, b);
  assert.equal(decryptPayload(a, testKey), 'same-plaintext');
  assert.equal(decryptPayload(b, testKey), 'same-plaintext');
});

test('tampered ciphertext, tag, or IV fails authentication', () => {
  const encoded = encryptPayload('tamper-evident', testKey);
  const parts = encoded.split('.');
  const flip = (s: string) => (s[0] === 'A' ? 'B' : 'A') + s.slice(1);
  assert.throws(() => decryptPayload(['v1', parts[1], parts[2], flip(parts[3])].join('.'), testKey));
  assert.throws(() => decryptPayload(['v1', parts[1], flip(parts[2]), parts[3]].join('.'), testKey));
  assert.throws(() => decryptPayload(['v1', flip(parts[1]), parts[2], parts[3]].join('.'), testKey));
  assert.throws(() => decryptPayload(encoded, otherKey));
});

test('malformed payloads are rejected', () => {
  assert.throws(() => decryptPayload('not-a-payload', testKey));
  assert.throws(() => decryptPayload('v2.x.y.z', testKey));
  assert.throws(() => decryptPayload('', testKey));
});

test('key parsing accepts 32-byte hex and base64, rejects anything else', () => {
  const hex = testKey.toString('hex');
  const base64 = testKey.toString('base64');
  assert.deepEqual(parseEncryptionKey(hex), testKey);
  assert.deepEqual(parseEncryptionKey(base64), testKey);
  assert.equal(parseEncryptionKey(undefined), null);
  assert.equal(parseEncryptionKey(''), null);
  assert.equal(parseEncryptionKey(randomBytes(16).toString('hex')), null);
  assert.equal(parseEncryptionKey(randomBytes(64).toString('hex')), null);
  assert.equal(parseEncryptionKey('not-a-key!!!'), null);
});

test('masked fields expose only a short preview, never the secret', () => {
  const secret = 'sk-live-very-secret-value-9876';
  assert.equal(maskSecretValue(secret), '••••9876');
  assert.equal(maskSecretValue('abc'), '••••');
  const masked = buildMaskedFields({ apiKey: secret, region: 'us' });
  assert.equal(masked.apiKey, '••••9876');
  assert.ok(!JSON.stringify(masked).includes(secret));
  assert.equal(masked.region, '••••');
});
