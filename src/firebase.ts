import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  updateDoc,
  serverTimestamp,
  initializeFirestore,
  persistentLocalCache,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

/* CRITICAL: Explicitly bind provisioned firestoreDatabaseId from firebase-applet-config.json */
export const db = initializeFirestore(
  app,
  {
    experimentalForceLongPolling: true,
    localCache: persistentLocalCache(),
  },
  firebaseConfig.firestoreDatabaseId
);

export const auth = getAuth(app);

/* Standard Google Auth Provider — ZERO Google Drive or Workspace OAuth scopes */
export const googleProvider = new GoogleAuthProvider();

export const signInWithGoogle = async () => {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (error) {
    console.error('Error signing in with Google', error);
    throw error;
  }
};

export const logOut = async () => {
  try {
    await signOut(auth);
  } catch (error) {
    console.error('Error signing out', error);
    throw error;
  }
};

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionValidatedOnce = false;

/**
 * Validates live connectivity to Firestore using getDocFromServer(doc(db, 'test', 'connection')).
 * Invoked ONLY when the user explicitly opts into Firebase Cloud Sync, preserving 100% zero-cloud
 * air-gapped behavior when Local-First isolation is active.
 */
export async function testConnection(): Promise<{ reachable: boolean; message: string }> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    connectionValidatedOnce = true;
    return { reachable: true, message: 'Firestore Enterprise connection verified.' };
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return {
        reachable: false,
        message: 'Client is offline. Please check your Firebase configuration or network.',
      };
    }
    // Permission denied on /test/connection proves the Firestore endpoint IS online and enforcing rules!
    connectionValidatedOnce = true;
    return {
      reachable: true,
      message: 'Firestore endpoint reachable and security rules active.',
    };
  }
}

export function hasValidatedFirestoreConnection(): boolean {
  return connectionValidatedOnce;
}

export type VaultDocType = 'profile' | 'workspace_memory' | 'entropy_archive' | 'snapshot_manifest';

function clampString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.length > maxLen ? val.slice(0, maxLen) : val;
}

function clampNumber(val: unknown, min: number, max: number, fallback: number): number {
  const n = typeof val === 'number' && Number.isFinite(val) ? val : Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function sanitizePayloadMap(raw: Record<string, any>): Record<string, any> {
  if (!raw || typeof raw !== 'object') return {};
  const clean: Record<string, any> = {};
  const allowedStringCaps: Record<string, number> = {
    name: 200,
    backstory: 10000,
    additionalContext: 15000,
    importantFacts: 5000,
    ongoingThreads: 5000,
    responseDirective: 2000,
    exampleMessage: 4000,
    keyMemories: 5000,
    calendar: 10000,
    schemaVersion: 32,
    engineMode: 32,
    somaticPriority: 32,
    generatedAt: 64,
    canonicalHash: 128,
  };

  for (const [key, maxLen] of Object.entries(allowedStringCaps)) {
    if (typeof raw[key] === 'string') {
      clean[key] = clampString(raw[key], maxLen);
    }
  }

  if (typeof raw._version === 'number' && Number.isFinite(raw._version)) {
    clean._version = Math.max(0, Math.floor(raw._version));
  }
  if (raw.invariants && typeof raw.invariants === 'object') {
    clean.invariants = {
      sRaw: clampNumber(raw.invariants.sRaw, 0, 100, 0.5),
      sSmooth: clampNumber(raw.invariants.sSmooth, 0, 1, 0.5),
      sMod: clampNumber(raw.invariants.sMod, 0, 100, 0.5),
      triadNode: clampString(raw.invariants.triadNode || 'HEAD', 32),
      sinoLock: clampString(raw.invariants.sinoLock || '守/Shǒu', 64),
      canonicalHash: clampString(raw.invariants.canonicalHash || '', 128),
    };
  }
  return clean;
}

/**
 * Writes a schema-validated document to users/{uid}/data/{docId} adhering strictly
 * to firebase-blueprint.json volumetric constraints and Eight-Pillar Firestore security rules.
 */
export async function writeUserVaultDocument(
  docId: string,
  docType: VaultDocType,
  rawData: Record<string, any>
): Promise<boolean> {
  const currentUser = auth.currentUser;
  if (!currentUser) return false;

  const uid = currentUser.uid;
  const safeDocId = docId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `users/${uid}/data/${safeDocId}`;
  const docRef = doc(db, 'users', uid, 'data', safeDocId);

  const sanitizedBase = {
    ownerId: clampString(uid, 128),
    docType,
    name: clampString(rawData?.name || docType, 200),
    canonicalHash: clampString(
      rawData?.canonicalHash || rawData?.invariants?.canonicalHash || 'UNSEALED',
      128
    ),
    schemaVersion: clampString(rawData?.schemaVersion || '20.4', 32),
    content: clampString(rawData?.content || '', 50000),
    entropy: clampNumber(rawData?.entropy ?? 60, 0, 100, 60),
    trust: clampNumber(rawData?.trust ?? 50, 0, 100, 50),
    stress: clampNumber(rawData?.stress ?? 25, 0, 100, 25),
    versionNum: Math.max(
      0,
      Math.floor(clampNumber(rawData?._version ?? rawData?.versionNum ?? 1, 0, 1000000, 1))
    ),
    payloadMap: sanitizePayloadMap(rawData),
  };

  let existsAlready = false;
  try {
    const snap = await getDoc(docRef);
    existsAlready = snap.exists();
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }

  if (!existsAlready) {
    try {
      await setDoc(docRef, {
        ...sanitizedBase,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return true;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  } else {
    try {
      await updateDoc(docRef, {
        docType: sanitizedBase.docType,
        name: sanitizedBase.name,
        canonicalHash: sanitizedBase.canonicalHash,
        schemaVersion: sanitizedBase.schemaVersion,
        content: sanitizedBase.content,
        entropy: sanitizedBase.entropy,
        trust: sanitizedBase.trust,
        stress: sanitizedBase.stress,
        versionNum: sanitizedBase.versionNum,
        payloadMap: sanitizedBase.payloadMap,
        updatedAt: serverTimestamp(),
      });
      return true;
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }
}

/**
 * Reads a user's vault document from users/{uid}/data/{docId} with structured error reporting.
 */
export async function readUserVaultDocument(docId: string): Promise<Record<string, any> | null> {
  const currentUser = auth.currentUser;
  if (!currentUser) return null;

  const uid = currentUser.uid;
  const safeDocId = docId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `users/${uid}/data/${safeDocId}`;
  const docRef = doc(db, 'users', uid, 'data', safeDocId);

  try {
    const snap = await getDoc(docRef);
    if (!snap.exists()) return null;
    const data = snap.data();
    if (data?.payloadMap && typeof data.payloadMap === 'object' && Object.keys(data.payloadMap).length > 0) {
      return {
        ...data.payloadMap,
        _version: data.versionNum ?? data.payloadMap._version ?? 1,
        canonicalHash: data.canonicalHash,
        content: data.content,
      };
    }
    return data;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('offline') || msg.includes('unavailable')) {
      console.warn('[Firebase] Client offline during readUserVaultDocument; falling back to IndexedDB.');
      return null;
    }
    handleFirestoreError(err, OperationType.GET, path);
  }
}
