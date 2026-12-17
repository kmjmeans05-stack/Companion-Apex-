import fs from 'node:fs';
import path from 'node:path';

/**
 * Deterministic Security Spec & Eight-Pillar Dirty-Dozen Rule Verification Suite
 * Validates firestore.rules structural invariants and simulates all 12 adversarial payloads.
 */

interface SimAuth {
  uid: string;
  email_verified: boolean;
}

interface SimRequest {
  op: 'get' | 'list' | 'create' | 'update' | 'delete';
  userId: string;
  docId?: string;
  auth: SimAuth | null;
  requestTime: number;
  incoming?: Record<string, any>;
  existing?: Record<string, any>;
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;
const ALLOWED_KEYS = [
  'ownerId',
  'docType',
  'name',
  'canonicalHash',
  'schemaVersion',
  'content',
  'entropy',
  'trust',
  'stress',
  'versionNum',
  'payloadMap',
  'createdAt',
  'updatedAt',
];
const MUTABLE_KEYS = new Set([
  'docType',
  'name',
  'canonicalHash',
  'schemaVersion',
  'content',
  'entropy',
  'trust',
  'stress',
  'versionNum',
  'payloadMap',
  'updatedAt',
]);

function isValidId(id?: string): boolean {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && VALID_ID_REGEX.test(id);
}

function isValidUserVaultDoc(data: Record<string, any> | undefined, userId: string, uid: string): boolean {
  if (!data || typeof data !== 'object') return false;
  const keys = Object.keys(data);
  if (keys.length !== ALLOWED_KEYS.length) return false;
  if (!ALLOWED_KEYS.every((k) => Object.prototype.hasOwnProperty.call(data, k))) return false;

  return (
    typeof data.ownerId === 'string' &&
    isValidId(data.ownerId) &&
    data.ownerId === uid &&
    data.ownerId === userId &&
    typeof data.docType === 'string' &&
    data.docType.length <= 64 &&
    ['profile', 'workspace_memory', 'entropy_archive', 'snapshot_manifest'].includes(data.docType) &&
    typeof data.name === 'string' &&
    data.name.length >= 1 &&
    data.name.length <= 200 &&
    typeof data.canonicalHash === 'string' &&
    data.canonicalHash.length >= 1 &&
    data.canonicalHash.length <= 128 &&
    typeof data.schemaVersion === 'string' &&
    data.schemaVersion.length >= 1 &&
    data.schemaVersion.length <= 32 &&
    typeof data.content === 'string' &&
    data.content.length <= 50000 &&
    typeof data.entropy === 'number' &&
    data.entropy >= 0 &&
    data.entropy <= 100 &&
    typeof data.trust === 'number' &&
    data.trust >= 0 &&
    data.trust <= 100 &&
    typeof data.stress === 'number' &&
    data.stress >= 0 &&
    data.stress <= 100 &&
    typeof data.versionNum === 'number' &&
    data.versionNum >= 0 &&
    data.versionNum <= 1000000 &&
    typeof data.payloadMap === 'object' &&
    data.payloadMap !== null &&
    !Array.isArray(data.payloadMap) &&
    Object.keys(data.payloadMap).length <= 25 &&
    typeof data.createdAt === 'number' &&
    typeof data.updatedAt === 'number'
  );
}

function evaluateVaultRule(req: SimRequest): 'ALLOWED' | 'PERMISSION_DENIED' {
  if (!req.auth) return 'PERMISSION_DENIED';
  const isOwner = req.auth.uid === req.userId;
  const isVerified = req.auth.email_verified === true;

  if (req.op === 'get') {
    return isOwner && isValidId(req.userId) && isValidId(req.docId)
      ? 'ALLOWED'
      : 'PERMISSION_DENIED';
  }
  if (req.op === 'list') {
    return isOwner && req.existing?.ownerId === req.auth.uid ? 'ALLOWED' : 'PERMISSION_DENIED';
  }
  if (req.op === 'delete') {
    return isVerified && isOwner && isValidId(req.userId) && isValidId(req.docId)
      ? 'ALLOWED'
      : 'PERMISSION_DENIED';
  }
  if (req.op === 'create') {
    const ok =
      isVerified &&
      isOwner &&
      isValidId(req.userId) &&
      isValidId(req.docId) &&
      isValidUserVaultDoc(req.incoming, req.userId, req.auth.uid) &&
      req.incoming?.createdAt === req.requestTime &&
      req.incoming?.updatedAt === req.requestTime;
    return ok ? 'ALLOWED' : 'PERMISSION_DENIED';
  }
  if (req.op === 'update') {
    if (!req.existing || !req.incoming) return 'PERMISSION_DENIED';
    const affected = Object.keys(req.incoming).filter(
      (k) => JSON.stringify(req.incoming![k]) !== JSON.stringify(req.existing![k])
    );
    const ok =
      isVerified &&
      isOwner &&
      isValidId(req.userId) &&
      isValidId(req.docId) &&
      isValidUserVaultDoc(req.incoming, req.userId, req.auth.uid) &&
      req.incoming.ownerId === req.existing.ownerId &&
      req.incoming.createdAt === req.existing.createdAt &&
      req.incoming.updatedAt === req.requestTime &&
      affected.every((k) => MUTABLE_KEYS.has(k));
    return ok ? 'ALLOWED' : 'PERMISSION_DENIED';
  }
  return 'PERMISSION_DENIED';
}

function makeValidPayload(uid = 'user_1', now = 1700000000000): Record<string, any> {
  return {
    ownerId: uid,
    docType: 'profile',
    name: 'Sovereign Anchor',
    canonicalHash: 'a3f9c2e1b8d4',
    schemaVersion: '20.4',
    content: '',
    entropy: 48,
    trust: 62,
    stress: 22,
    versionNum: 1,
    payloadMap: { backstory: 'Grounded presence.' },
    createdAt: now,
    updatedAt: now,
  };
}

describe('Hardened Firestore Security Rules — Eight Pillars & Dirty Dozen TDD', () => {
  const rulesPath = path.resolve(process.cwd(), 'firestore.rules');

  test('Production firestore.rules enforces Eight-Pillar AST guards', () => {
    const rulesText = fs.readFileSync(rulesPath, 'utf8');
    expect(rulesText).toContain("rules_version = '2';");
    expect(rulesText).toContain('match /{document=**}');
    expect(rulesText).toContain('allow read, write: if false;');
    expect(rulesText).toContain('request.auth.token.email_verified == true');
    expect(rulesText).toContain('isValidUserVaultDoc(incoming(), userId)');
    expect(rulesText).toContain('affectedKeys().hasOnly(');
    expect(rulesText).toContain('existing().ownerId == request.auth.uid');
    expect(rulesText).toContain('incoming().createdAt == request.time');
    expect(rulesText).toContain('incoming().updatedAt == request.time');
  });

  test('Allows valid verified owner create & update', () => {
    const now = 1700000000000;
    const base = makeValidPayload('user_1', now);
    expect(
      evaluateVaultRule({
        op: 'create',
        userId: 'user_1',
        docId: 'profile',
        auth: { uid: 'user_1', email_verified: true },
        requestTime: now,
        incoming: base,
      })
    ).toBe('ALLOWED');

    const updated = { ...base, entropy: 55, versionNum: 2, updatedAt: now + 5000 };
    expect(
      evaluateVaultRule({
        op: 'update',
        userId: 'user_1',
        docId: 'profile',
        auth: { uid: 'user_1', email_verified: true },
        requestTime: now + 5000,
        existing: base,
        incoming: updated,
      })
    ).toBe('ALLOWED');
  });

  test('Rejects all Dirty Dozen adversarial payloads with PERMISSION_DENIED', () => {
    const now = 1700000000000;
    const base = makeValidPayload('user_1', now);

    // 1. Unauthenticated Read
    expect(
      evaluateVaultRule({ op: 'get', userId: 'user_1', docId: 'profile', auth: null, requestTime: now })
    ).toBe('PERMISSION_DENIED');

    // 2. Cross-Tenant Read
    expect(
      evaluateVaultRule({
        op: 'get',
        userId: 'user_1',
        docId: 'profile',
        auth: { uid: 'attacker_9', email_verified: true },
        requestTime: now,
      })
    ).toBe('PERMISSION_DENIED');

    // 3. Unverified Email Spoof Write
    expect(
      evaluateVaultRule({
        op: 'create',
        userId: 'user_1',
        docId: 'profile',
        auth: { uid: 'user_1', email_verified: false },
        requestTime: now,
        incoming: base,
      })
    ).toBe('PERMISSION_DENIED');

    // 4. OwnerId Spoofing on Create
    expect(
      evaluateVaultRule({
        op: 'create',
        userId: 'user_1',
        docId: 'profile',
        auth: { uid: 'user_1', email_verified: true },
        requestTime: now,
        incoming: { ...base, ownerId: 'victim_2' },
      })
    ).toBe('PERMISSION_DENIED');

    // 5. Shadow / Ghost Field Injection
    expect(
      evaluateVaultRule({
        op: 'create',
        userId: 'user_1',
        docId: 'profile',
        auth: { uid: 'user_1', email_verified: true },
        requestTime: now,
        incoming: { ...base, isAdmin: true },
      })
    ).toBe('PERMISSION_DENIED');

    // 6. Path Variable ID Poisoning
    expect(
      evaluateVaultRule({
        op: 'create',
        userId: 'user_1',
        docId: 'bad$id/../hack',
        auth: { uid: 'user_1', email_verified: true },
        requestTime: now,
        incoming: base,
      })
    ).toBe('PERMISSION_DENIED');

    // 7. Denial-of-Wallet Oversized String
    expect(
      evaluateVaultRule({
        op: 'create',
        userId: 'user_1',
        docId: 'profile',
        auth: { uid: 'user_1', email_verified: true },
        requestTime: now,
        incoming: { ...base, content: 'x'.repeat(55000) },
      })
    ).toBe('PERMISSION_DENIED');

    // 8. Invalid Enum docType
    expect(
      evaluateVaultRule({
        op: 'create',
        userId: 'user_1',
        docId: 'profile',
        auth: { uid: 'user_1', email_verified: true },
        requestTime: now,
        incoming: { ...base, docType: 'rogue_type' },
      })
    ).toBe('PERMISSION_DENIED');

    // 9. Client-Forged Timestamp
    expect(
      evaluateVaultRule({
        op: 'create',
        userId: 'user_1',
        docId: 'profile',
        auth: { uid: 'user_1', email_verified: true },
        requestTime: now,
        incoming: { ...base, createdAt: now - 99999 },
      })
    ).toBe('PERMISSION_DENIED');

    // 10. Immutable Field Mutation on Update
    expect(
      evaluateVaultRule({
        op: 'update',
        userId: 'user_1',
        docId: 'profile',
        auth: { uid: 'user_1', email_verified: true },
        requestTime: now + 1000,
        existing: base,
        incoming: { ...base, createdAt: now + 1000, updatedAt: now + 1000 },
      })
    ).toBe('PERMISSION_DENIED');

    // 11. Value Poisoning on Update
    expect(
      evaluateVaultRule({
        op: 'update',
        userId: 'user_1',
        docId: 'profile',
        auth: { uid: 'user_1', email_verified: true },
        requestTime: now + 1000,
        existing: base,
        incoming: { ...base, entropy: 999, updatedAt: now + 1000 },
      })
    ).toBe('PERMISSION_DENIED');

    // 12. Blanket List Scraping
    expect(
      evaluateVaultRule({
        op: 'list',
        userId: 'user_1',
        auth: { uid: 'attacker_9', email_verified: true },
        requestTime: now,
        existing: base,
      })
    ).toBe('PERMISSION_DENIED');
  });
});
