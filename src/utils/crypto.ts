/**
 * Zero-Knowledge Cryptographic Engine for DevMatrix Developer Vault
 * 
 * Standards & Specifications:
 * - Key Derivation: PBKDF2-HMAC-SHA256 with 600,000 iterations (OWASP 2023/2024 recommendation)
 * - Symmetric Cipher: AES-GCM-256 (NIST SP 800-38D)
 * - Nonce/IV: Unique 96-bit (12-byte) CSPRNG per encryption operation
 * - Salt: Unique 256-bit (32-byte) CSPRNG per vault master key
 * - Tag: 128-bit authentication tag for authenticated ciphertext integrity
 * - Key Storage: Non-extractable WebCrypto CryptoKey stored solely in transient browser memory
 */

export const PBKDF2_RECOMMENDED_ITERATIONS = 600000;
export const CANARY_PLAINTEXT_VALIDATOR = 'DEVMATRIX_VAULT_CANARY_V2_INTEGRITY_VERIFIED';

/**
 * Converts ArrayBuffer to Base64 string
 */
export function bufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary);
}

/**
 * Converts Base64 string to ArrayBuffer
 */
export function base64ToBuffer(base64: string): ArrayBuffer {
  const binaryString = window.atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes.buffer;
}

/**
 * Generates cryptographically secure random salt (defaults to 32 bytes / 256 bits)
 */
export function generateSalt(length = 32): string {
  const array = new Uint8Array(length);
  window.crypto.getRandomValues(array);
  return bufferToBase64(array.buffer);
}

/**
 * Generates cryptographically secure 96-bit (12-byte) IV for AES-GCM
 */
export function generateIV(length = 12): string {
  const array = new Uint8Array(length);
  window.crypto.getRandomValues(array);
  return bufferToBase64(array.buffer);
}

/**
 * Derives a non-extractable AES-GCM 256-bit CryptoKey from user passphrase and salt via PBKDF2
 * The key cannot be exported or leaked via JavaScript object inspection (extractable: false)
 */
export async function deriveMasterKey(
  passphrase: string,
  saltBase64: string,
  iterations = PBKDF2_RECOMMENDED_ITERATIONS
): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const salt = base64ToBuffer(saltBase64);

  // Import raw passphrase as PBKDF2 key material
  const keyMaterial = await window.crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  // Derive non-extractable AES-GCM 256-bit key
  return window.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: new Uint8Array(salt),
      iterations,
      hash: 'SHA-256'
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false, // extractable: false prevents extracting raw key bytes in memory
    ['encrypt', 'decrypt']
  );
}

/**
 * Generates an encrypted validation canary payload to verify passphrase correctness upon unlock
 */
export async function createVaultCanary(
  masterKey: CryptoKey,
  saltBase64: string,
  iterations = PBKDF2_RECOMMENDED_ITERATIONS
): Promise<{
  canaryCiphertext: string;
  canaryIv: string;
  canaryAuthTag: string;
  salt: string;
  iterations: number;
  algorithm: string;
}> {
  const iv = generateIV();
  const enc = new TextEncoder();
  const canaryBytes = enc.encode(CANARY_PLAINTEXT_VALIDATOR);

  const encryptedBuffer = await window.crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: new Uint8Array(base64ToBuffer(iv)),
      tagLength: 128
    },
    masterKey,
    canaryBytes
  );

  const encryptedBytes = new Uint8Array(encryptedBuffer);
  const tagLengthBytes = 16;
  const ciphertextBytes = encryptedBytes.slice(0, encryptedBytes.length - tagLengthBytes);
  const tagBytes = encryptedBytes.slice(encryptedBytes.length - tagLengthBytes);

  return {
    canaryCiphertext: bufferToBase64(ciphertextBytes.buffer),
    canaryIv: iv,
    canaryAuthTag: bufferToBase64(tagBytes.buffer),
    salt: saltBase64,
    iterations,
    algorithm: 'AES-GCM-256-PBKDF2-SHA256'
  };
}

/**
 * Validates a derived CryptoKey against the stored vault canary
 * Returns true if decryption succeeds and canary matches; false otherwise
 */
export async function verifyVaultCanary(
  masterKey: CryptoKey,
  canaryCiphertext: string,
  canaryIv: string,
  canaryAuthTag: string
): Promise<boolean> {
  try {
    const ciphertextBuffer = base64ToBuffer(canaryCiphertext);
    const tagBuffer = base64ToBuffer(canaryAuthTag);

    const fullPayload = new Uint8Array(ciphertextBuffer.byteLength + tagBuffer.byteLength);
    fullPayload.set(new Uint8Array(ciphertextBuffer), 0);
    fullPayload.set(new Uint8Array(tagBuffer), ciphertextBuffer.byteLength);

    const decryptedBuffer = await window.crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: new Uint8Array(base64ToBuffer(canaryIv)),
        tagLength: 128
      },
      masterKey,
      fullPayload
    );

    const dec = new TextDecoder();
    const result = dec.decode(decryptedBuffer);
    return result === CANARY_PLAINTEXT_VALIDATOR;
  } catch {
    return false;
  }
}

/**
 * Encrypts a plaintext secret using the active non-extractable CryptoKey
 * Generates a fresh, unique 96-bit CSPRNG IV for every encryption call
 */
export async function encryptWithKey(
  plaintext: string,
  masterKey: CryptoKey
): Promise<{ ciphertext: string; iv: string; authTag: string }> {
  const iv = generateIV();
  const enc = new TextEncoder();
  const encodedPlaintext = enc.encode(plaintext);

  const encryptedBuffer = await window.crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: new Uint8Array(base64ToBuffer(iv)),
      tagLength: 128
    },
    masterKey,
    encodedPlaintext
  );

  const encryptedBytes = new Uint8Array(encryptedBuffer);
  const tagLengthBytes = 16;
  const ciphertextBytes = encryptedBytes.slice(0, encryptedBytes.length - tagLengthBytes);
  const tagBytes = encryptedBytes.slice(encryptedBytes.length - tagLengthBytes);

  return {
    ciphertext: bufferToBase64(ciphertextBytes.buffer),
    iv,
    authTag: bufferToBase64(tagBytes.buffer)
  };
}

/**
 * Decrypts a ciphertext using the active non-extractable CryptoKey
 * Enforces AES-GCM 128-bit authentication tag verification
 */
export async function decryptWithKey(
  ciphertextBase64: string,
  ivBase64: string,
  authTagBase64: string,
  masterKey: CryptoKey
): Promise<string> {
  const ciphertextBuffer = base64ToBuffer(ciphertextBase64);
  const tagBuffer = base64ToBuffer(authTagBase64);

  const fullPayload = new Uint8Array(ciphertextBuffer.byteLength + tagBuffer.byteLength);
  fullPayload.set(new Uint8Array(ciphertextBuffer), 0);
  fullPayload.set(new Uint8Array(tagBuffer), ciphertextBuffer.byteLength);

  const decryptedBuffer = await window.crypto.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: new Uint8Array(base64ToBuffer(ivBase64)),
      tagLength: 128
    },
    masterKey,
    fullPayload
  );

  const dec = new TextDecoder();
  return dec.decode(decryptedBuffer);
}

/**
 * Computes SHA-256 hexadecimal hash string for checksum validation
 */
export async function computeSHA256(content: string): Promise<string> {
  const enc = new TextEncoder();
  const hashBuffer = await window.crypto.subtle.digest('SHA-256', enc.encode(content));
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Backward compatibility wrapper for deriveKey
 */
export async function deriveKey(passphrase: string, saltBase64: string): Promise<CryptoKey> {
  return deriveMasterKey(passphrase, saltBase64, PBKDF2_RECOMMENDED_ITERATIONS);
}

/**
 * Backward compatibility wrapper for encryptSecret
 */
export async function encryptSecret(
  plaintext: string,
  passphrase: string,
  saltBase64?: string
): Promise<{ ciphertext: string; iv: string; salt: string; authTag: string }> {
  const salt = saltBase64 || generateSalt(32);
  const key = await deriveMasterKey(passphrase, salt, PBKDF2_RECOMMENDED_ITERATIONS);
  const { ciphertext, iv, authTag } = await encryptWithKey(plaintext, key);
  return { ciphertext, iv, salt, authTag };
}

/**
 * Backward compatibility wrapper for decryptSecret
 */
export async function decryptSecret(
  ciphertextBase64: string,
  ivBase64: string,
  saltBase64: string,
  authTagBase64: string,
  passphrase: string
): Promise<string> {
  const key = await deriveMasterKey(passphrase, saltBase64, PBKDF2_RECOMMENDED_ITERATIONS);
  return decryptWithKey(ciphertextBase64, ivBase64, authTagBase64, key);
}
