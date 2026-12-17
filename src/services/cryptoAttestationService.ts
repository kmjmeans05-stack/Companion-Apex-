/**
 * Cryptographic Export Attestation & Offline Browser Extension Web Crypto Framework
 *
 * Provides:
 * 1. Order-independent canonical JSON serialization and SHA-256 hashing for Markdown & JSON schemas
 * 2. Embedded Markdown & JSON attestation verification seals
 * 3. Client-side Web Crypto API encryption/decryption (PBKDF2-SHA256 + AES-256-GCM and standalone JWK extension keys)
 */

export interface CryptographicAttestationSeal {
  protocol: 'APEX_ATTESTATION_V1';
  algorithm: 'SHA-256';
  format: 'json' | 'markdown';
  payloadSha256: string;
  schemaStructureSha256: string;
  byteLength: number;
  isolationMode: 'LOCAL_FIRST_AIRGAPPED' | 'LOCAL_FIRST_WITH_OPTIN_FIREBASE';
  attestedAt: string;
}

export interface AttestationVerificationReport {
  verified: boolean;
  computedPayloadSha256: string;
  claimedPayloadSha256: string | null;
  computedSchemaSha256: string;
  claimedSchemaSha256: string | null;
  reason: string;
}

export interface EncryptedWebCryptoEnvelope {
  envelopeFormat: 'KINGEN_WEBCRYPTO_VAULT_V1';
  cipher: 'AES-256-GCM';
  kdf: 'PBKDF2-SHA256' | 'RAW-JWK-AES256';
  iterations: number;
  saltBase64: string;
  ivBase64: string;
  ciphertextBase64: string;
  plaintextSha256: string;
  schemaStructureSha256: string;
  exportedAt: string;
  unencryptedHint?: string;
}

/**
 * Recursively sorts object keys so canonical serialization is deterministic across engines.
 */
export function canonicalizeValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(canonicalizeValue);
  }
  if (value !== null && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const sortedKeys = Object.keys(record).sort();
    const out: Record<string, unknown> = {};
    for (const k of sortedKeys) {
      if (record[k] !== undefined) {
        out[k] = canonicalizeValue(record[k]);
      }
    }
    return out;
  }
  return value;
}

export function canonicalizeJson(value: unknown): string {
  return JSON.stringify(canonicalizeValue(value));
}

/**
 * Extracts structural schema shape (keys + value types) so template integrity can be verified
 * independently alongside full content digests.
 */
export function extractSchemaSkeletonSignature(value: unknown, depth = 0): string {
  if (depth > 5) return typeof value;
  if (value === null) return 'null';
  if (Array.isArray(value)) {
    const sample = value.length > 0 ? extractSchemaSkeletonSignature(value[0], depth + 1) : 'any';
    return `Array<${sample}>`;
  }
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record).sort();
    return `{${keys.map((k) => `${k}:${extractSchemaSkeletonSignature(record[k], depth + 1)}`).join(',')}}`;
  }
  return typeof value;
}

/**
 * Pure TypeScript fallback SHA-256 implementation for headless Node/Jest environments
 * where globalThis.crypto.subtle might not be exposed.
 */
function fallbackSha256Hex(asciiInput: string): string {
  const bytes = new TextEncoder().encode(asciiInput);
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);

  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const W = new Uint32Array(64);
  const rotr = (n: number, x: number) => (x >>> n) | (x << (32 - n));

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      W[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(7, W[i - 15]) ^ rotr(18, W[i - 15]) ^ (W[i - 15] >>> 3);
      const s1 = rotr(17, W[i - 2]) ^ rotr(19, W[i - 2]) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }

    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
      const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + h) >>> 0;
  }

  return Array.from(H)
    .map((word) => word.toString(16).padStart(8, '0'))
    .join('');
}

export async function computeSha256Hex(text: string): Promise<string> {
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.subtle) {
    const encoded = new TextEncoder().encode(text);
    const digest = await globalThis.crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return fallbackSha256Hex(text);
}

/**
 * Generates a verifiable SHA-256 cryptographic attestation seal for either a JSON schema object
 * or a compiled Markdown document.
 */
export async function createCryptographicAttestation(
  payload: unknown,
  format: 'json' | 'markdown',
  optInFirebaseEnabled = false
): Promise<CryptographicAttestationSeal> {
  const normalizedPayload =
    format === 'markdown' ? String(payload ?? '').replace(/\r\n/g, '\n').trim() : canonicalizeJson(payload);

  const schemaSignature =
    format === 'markdown'
      ? (String(payload ?? '')
          .match(/^#{1,4}\s+\[?[^\n\]]+\]?/gm)
          ?.join('|') || 'MARKDOWN_RAW')
      : extractSchemaSkeletonSignature(payload);

  const [payloadSha256, schemaStructureSha256] = await Promise.all([
    computeSha256Hex(normalizedPayload),
    computeSha256Hex(schemaSignature),
  ]);

  return {
    protocol: 'APEX_ATTESTATION_V1',
    algorithm: 'SHA-256',
    format,
    payloadSha256,
    schemaStructureSha256,
    byteLength: new TextEncoder().encode(normalizedPayload).byteLength,
    isolationMode: optInFirebaseEnabled
      ? 'LOCAL_FIRST_WITH_OPTIN_FIREBASE'
      : 'LOCAL_FIRST_AIRGAPPED',
    attestedAt: new Date().toISOString(),
  };
}

/**
 * Verifies a JSON object or Markdown string against a CryptographicAttestationSeal.
 */
export async function verifyCryptographicAttestation(
  payload: unknown,
  seal: Partial<CryptographicAttestationSeal> | null | undefined,
  format: 'json' | 'markdown' = 'json'
): Promise<AttestationVerificationReport> {
  const normalizedPayload =
    format === 'markdown' ? String(payload ?? '').replace(/\r\n/g, '\n').trim() : canonicalizeJson(payload);

  const schemaSignature =
    format === 'markdown'
      ? (String(payload ?? '')
          .match(/^#{1,4}\s+\[?[^\n\]]+\]?/gm)
          ?.join('|') || 'MARKDOWN_RAW')
      : extractSchemaSkeletonSignature(payload);

  const [computedPayloadSha256, computedSchemaSha256] = await Promise.all([
    computeSha256Hex(normalizedPayload),
    computeSha256Hex(schemaSignature),
  ]);

  if (!seal || !seal.payloadSha256) {
    return {
      verified: false,
      computedPayloadSha256,
      claimedPayloadSha256: null,
      computedSchemaSha256,
      claimedSchemaSha256: null,
      reason: 'No cryptographic attestation seal found on payload.',
    };
  }

  const payloadMatches = seal.payloadSha256 === computedPayloadSha256;
  const schemaMatches = !seal.schemaStructureSha256 || seal.schemaStructureSha256 === computedSchemaSha256;

  return {
    verified: payloadMatches && schemaMatches,
    computedPayloadSha256,
    claimedPayloadSha256: seal.payloadSha256,
    computedSchemaSha256,
    claimedSchemaSha256: seal.schemaStructureSha256 ?? null,
    reason:
      payloadMatches && schemaMatches
        ? 'SHA-256 payload and template schema integrity verified.'
        : !payloadMatches
          ? 'Payload SHA-256 mismatch — content was modified after export.'
          : 'Template schema structure digest mismatch.',
  };
}

const MARKDOWN_SEAL_REGEX =
  /\n*<!-- APEX_CRYPTO_ATTESTATION_V1 (\{[^\n]+\}) -->\s*$/;

/**
 * Appends a tamper-evident SHA-256 attestation footer to an exported Markdown document.
 */
export async function attachMarkdownAttestationSeal(
  markdownText: string,
  optInFirebaseEnabled = false
): Promise<{ attestedMarkdown: string; seal: CryptographicAttestationSeal }> {
  const cleanBody = markdownText.replace(MARKDOWN_SEAL_REGEX, '').replace(/\r\n/g, '\n').trim();
  const seal = await createCryptographicAttestation(cleanBody, 'markdown', optInFirebaseEnabled);
  const attestedMarkdown = `${cleanBody}\n\n<!-- APEX_CRYPTO_ATTESTATION_V1 ${JSON.stringify(seal)} -->\n`;
  return { attestedMarkdown, seal };
}

/**
 * Strips and verifies an embedded Markdown SHA-256 attestation footer.
 */
export async function verifyMarkdownAttestationSeal(
  markdownWithSeal: string
): Promise<{ cleanMarkdown: string; report: AttestationVerificationReport }> {
  const normalized = markdownWithSeal.replace(/\r\n/g, '\n');
  const match = normalized.match(MARKDOWN_SEAL_REGEX);
  if (!match) {
    const report = await verifyCryptographicAttestation(normalized.trim(), null, 'markdown');
    return { cleanMarkdown: normalized.trim(), report };
  }

  const cleanMarkdown = normalized.replace(MARKDOWN_SEAL_REGEX, '').trim();
  try {
    const parsedSeal = JSON.parse(match[1]) as CryptographicAttestationSeal;
    const report = await verifyCryptographicAttestation(cleanMarkdown, parsedSeal, 'markdown');
    return { cleanMarkdown, report };
  } catch {
    const report = await verifyCryptographicAttestation(cleanMarkdown, null, 'markdown');
    return {
      cleanMarkdown,
      report: { ...report, reason: 'Malformed Markdown attestation JSON header.' },
    };
  }
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return typeof btoa === 'function'
    ? btoa(binary)
    : Buffer.from(bytes).toString('base64');
}

function base64ToBytes(b64: string): Uint8Array {
  if (typeof atob === 'function') {
    const binary = atob(b64);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  }
  return new Uint8Array(Buffer.from(b64, 'base64'));
}

async function deriveAesGcmKeyFromPassphrase(
  passphrase: string,
  salt: Uint8Array,
  iterations = 100000
): Promise<CryptoKey> {
  const keyMaterial = await globalThis.crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(passphrase),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  return globalThis.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as unknown as BufferSource,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Generates an exportable client-side AES-256-GCM Web Crypto JWK key for offline
 * browser-extension / air-gapped enterprise vault workflows.
 */
export async function generateOfflineExtensionKeyJwk(): Promise<string> {
  const key = await globalThis.crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );
  const jwk = await globalThis.crypto.subtle.exportKey('jwk', key);
  return JSON.stringify(jwk, null, 2);
}

/**
 * Generates a high-entropy CSPRNG passphrase using Web Crypto getRandomValues
 * formatted as 4 readable cryptographic blocks (e.g. `k9v4m2-x7p3q8-r5t2n9-w4h6c8`).
 */
export function generateHighEntropyPassphrase(blocks = 4, blockLen = 6): string {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  const totalChars = blocks * blockLen;
  const randomBytes = new Uint8Array(totalChars);
  globalThis.crypto.getRandomValues(randomBytes);

  const groups: string[] = [];
  let cursor = 0;
  for (let b = 0; b < blocks; b++) {
    let chunk = '';
    for (let i = 0; i < blockLen; i++) {
      chunk += alphabet[randomBytes[cursor++] % alphabet.length];
    }
    groups.push(chunk);
  }
  return groups.join('-');
}

/**
 * Performs a real Web Crypto PBKDF2-SHA256 (100,000 iterations) or RAW-JWK key-derivation
 * verification pass in memory and returns a non-reversible SHA-256 key-commitment fingerprint.
 */
export async function deriveWebCryptoKeyFingerprint(
  secretOrJwk: string,
  useRawJwk = false
): Promise<{
  fingerprintHex: string;
  kdf: 'PBKDF2-SHA256' | 'RAW-JWK-AES256';
  iterations: number;
  bits: 256;
}> {
  const trimmed = (secretOrJwk || '').trim();
  if (!trimmed) {
    throw new Error('Passphrase or JWK key cannot be empty.');
  }

  const probePlaintext = new TextEncoder().encode('APEX_AES256GCM_KDF_PROBE_V1');
  const probeIv = new Uint8Array(12); // Fixed zero IV strictly for deterministic commitment probe on a fixed probe Salt

  if (useRawJwk) {
    const parsedJwk = JSON.parse(trimmed) as JsonWebKey;
    const imported = await globalThis.crypto.subtle.importKey(
      'jwk',
      parsedJwk,
      { name: 'AES-GCM' },
      false,
      ['encrypt']
    );
    const probeCipher = await globalThis.crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: probeIv as unknown as BufferSource },
      imported,
      probePlaintext
    );
    const fingerprintHex = await computeSha256Hex(bytesToBase64(new Uint8Array(probeCipher)));
    return {
      fingerprintHex,
      kdf: 'RAW-JWK-AES256',
      iterations: 0,
      bits: 256,
    };
  }

  const fixedCommitmentSalt = new TextEncoder().encode('KINGEN_KEY_COMMIT_SALT_V1');
  const derivedKey = await deriveAesGcmKeyFromPassphrase(trimmed, fixedCommitmentSalt, 100000);
  const probeCipher = await globalThis.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: probeIv as unknown as BufferSource },
    derivedKey,
    probePlaintext
  );
  const fingerprintHex = await computeSha256Hex(bytesToBase64(new Uint8Array(probeCipher)));
  return {
    fingerprintHex,
    kdf: 'PBKDF2-SHA256',
    iterations: 100000,
    bits: 256,
  };
}

/**
 * Encrypts a JSON payload client-side using Web Crypto AES-256-GCM (derived via PBKDF2-SHA256
 * from a passphrase OR imported from a raw Web Crypto JWK key).
 */
export async function encryptPayloadWithWebCrypto(
  payload: unknown,
  secretOrJwk: string,
  options?: { useRawJwk?: boolean; hint?: string }
): Promise<EncryptedWebCryptoEnvelope> {
  if (!secretOrJwk || !secretOrJwk.trim()) {
    throw new Error('A passphrase or Web Crypto JWK key is required for AES-256-GCM encryption.');
  }

  const plaintextJson = canonicalizeJson(payload);
  const [plaintextSha256, schemaStructureSha256] = await Promise.all([
    computeSha256Hex(plaintextJson),
    computeSha256Hex(extractSchemaSkeletonSignature(payload)),
  ]);

  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const iterations = options?.useRawJwk ? 0 : 100000;

  let aesKey: CryptoKey;
  if (options?.useRawJwk) {
    const parsedJwk = JSON.parse(secretOrJwk) as JsonWebKey;
    aesKey = await globalThis.crypto.subtle.importKey(
      'jwk',
      parsedJwk,
      { name: 'AES-GCM' },
      false,
      ['encrypt']
    );
  } else {
    aesKey = await deriveAesGcmKeyFromPassphrase(secretOrJwk, salt, iterations);
  }

  const ciphertextBuffer = await globalThis.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as unknown as BufferSource },
    aesKey,
    new TextEncoder().encode(plaintextJson)
  );

  return {
    envelopeFormat: 'KINGEN_WEBCRYPTO_VAULT_V1',
    cipher: 'AES-256-GCM',
    kdf: options?.useRawJwk ? 'RAW-JWK-AES256' : 'PBKDF2-SHA256',
    iterations,
    saltBase64: bytesToBase64(salt),
    ivBase64: bytesToBase64(iv),
    ciphertextBase64: bytesToBase64(new Uint8Array(ciphertextBuffer)),
    plaintextSha256,
    schemaStructureSha256,
    exportedAt: new Date().toISOString(),
    unencryptedHint: options?.hint ? options.hint.slice(0, 120) : undefined,
  };
}

/**
 * Decrypts an EncryptedWebCryptoEnvelope client-side and verifies post-decryption SHA-256 integrity.
 */
export async function decryptPayloadWithWebCrypto<T = any>(
  envelope: EncryptedWebCryptoEnvelope,
  secretOrJwk: string
): Promise<{ payload: T; attestationVerified: boolean; computedSha256: string }> {
  if (!envelope || envelope.envelopeFormat !== 'KINGEN_WEBCRYPTO_VAULT_V1') {
    throw new Error('Invalid Web Crypto Vault envelope format.');
  }
  if (!secretOrJwk || !secretOrJwk.trim()) {
    throw new Error('Passphrase or Web Crypto JWK key is required to decrypt this archive.');
  }

  const salt = base64ToBytes(envelope.saltBase64);
  const iv = base64ToBytes(envelope.ivBase64);
  const ciphertext = base64ToBytes(envelope.ciphertextBase64);

  let aesKey: CryptoKey;
  if (envelope.kdf === 'RAW-JWK-AES256') {
    const parsedJwk = JSON.parse(secretOrJwk) as JsonWebKey;
    aesKey = await globalThis.crypto.subtle.importKey(
      'jwk',
      parsedJwk,
      { name: 'AES-GCM' },
      false,
      ['decrypt']
    );
  } else {
    aesKey = await deriveAesGcmKeyFromPassphrase(
      secretOrJwk,
      salt,
      envelope.iterations || 100000
    );
  }

  let decryptedBuffer: ArrayBuffer;
  try {
    decryptedBuffer = await globalThis.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv as unknown as BufferSource },
      aesKey,
      ciphertext as unknown as BufferSource
    );
  } catch {
    throw new Error('Decryption failed: Invalid passphrase/key or tampered AES-GCM authentication tag.');
  }

  const plaintext = new TextDecoder().decode(decryptedBuffer);
  const computedSha256 = await computeSha256Hex(plaintext);
  const attestationVerified = computedSha256 === envelope.plaintextSha256;
  if (!attestationVerified) {
    throw new Error('Post-decryption SHA-256 mismatch: archive integrity check failed.');
  }

  return {
    payload: JSON.parse(plaintext) as T,
    attestationVerified,
    computedSha256,
  };
}

export function isEncryptedWebCryptoEnvelope(obj: unknown): obj is EncryptedWebCryptoEnvelope {
  return (
    Boolean(obj) &&
    typeof obj === 'object' &&
    (obj as any).envelopeFormat === 'KINGEN_WEBCRYPTO_VAULT_V1' &&
    (obj as any).cipher === 'AES-256-GCM'
  );
}
