/**
 * Deterministic State Snapshotter
 *
 * Diff-based local snapshot engine persisted in IndexedDB that tracks profile
 * and trait-matrix somatic entropy evolution across offline session resets.
 */

import { get as idbGet, set as idbSet } from 'idb-keyval';
import { canonicalizeJson, computeSha256Hex } from './cryptoAttestationService';
import { PreCommitInvariantService } from './invariantVerifier';

export interface FieldDiffRecord {
  key: string;
  changeType: 'added' | 'modified' | 'removed';
  beforePreview: string;
  afterPreview: string;
  charDelta: number;
}

export interface SnapshotEntropyMetrics {
  entropy: number;
  trust: number;
  hysteresisLevel: number;
  sRaw: number;
  sSmooth: number;
  sMod: number;
  triadNode: string;
  sinoLock: string;
  traitCount: number;
}

export interface DeterministicSnapshotNode {
  id: string;
  parentId: string | null;
  sessionEpoch: number;
  timestamp: string;
  epochMs: number;
  label: string;
  sha256Hash: string;
  entropyMetrics: SnapshotEntropyMetrics;
  entropyDeltaFromParent: number;
  sSmoothDeltaFromParent: number;
  diffsFromParent: FieldDiffRecord[];
  profileSnapshot: Record<string, any>;
  traitsSnapshot: Record<string, any>;
}

export interface SnapshotComparisonReport {
  fromSnapshot: DeterministicSnapshotNode;
  toSnapshot: DeterministicSnapshotNode;
  crossedOfflineSessionReset: boolean;
  sessionDelta: number;
  entropyDelta: number;
  sSmoothDelta: number;
  fieldDiffs: FieldDiffRecord[];
}

const SNAPSHOT_CHAIN_IDB_KEY = 'apex_deterministic_snapshots_v1';
const SESSION_EPOCH_IDB_KEY = 'apex_offline_session_epoch_v1';
const MAX_SNAPSHOT_NODES = 35;

let cachedSessionEpoch: number | null = null;

function summarizeValue(val: unknown): string {
  if (val === undefined || val === null) return '—';
  if (typeof val === 'string') {
    return val.length > 90 ? `${val.slice(0, 90)}… (${val.length}c)` : val;
  }
  const serialized = JSON.stringify(val);
  return serialized.length > 90 ? `${serialized.slice(0, 90)}…` : serialized;
}

export function computeStructuralFieldDiffs(
  beforeObj: Record<string, any> | null | undefined,
  afterObj: Record<string, any> | null | undefined
): FieldDiffRecord[] {
  const prev = beforeObj && typeof beforeObj === 'object' ? beforeObj : {};
  const next = afterObj && typeof afterObj === 'object' ? afterObj : {};
  const allKeys = Array.from(new Set([...Object.keys(prev), ...Object.keys(next)])).filter(
    (k) => !k.startsWith('_') && k !== 'generatedAt'
  );

  const diffs: FieldDiffRecord[] = [];
  for (const key of allKeys) {
    const prevStr = prev[key] !== undefined ? canonicalizeJson(prev[key]) : undefined;
    const nextStr = next[key] !== undefined ? canonicalizeJson(next[key]) : undefined;
    if (prevStr === nextStr) continue;

    if (prevStr === undefined && nextStr !== undefined) {
      diffs.push({
        key,
        changeType: 'added',
        beforePreview: '—',
        afterPreview: summarizeValue(next[key]),
        charDelta: nextStr.length,
      });
    } else if (prevStr !== undefined && nextStr === undefined) {
      diffs.push({
        key,
        changeType: 'removed',
        beforePreview: summarizeValue(prev[key]),
        afterPreview: '—',
        charDelta: -prevStr.length,
      });
    } else if (prevStr !== undefined && nextStr !== undefined) {
      diffs.push({
        key,
        changeType: 'modified',
        beforePreview: summarizeValue(prev[key]),
        afterPreview: summarizeValue(next[key]),
        charDelta: nextStr.length - prevStr.length,
      });
    }
  }
  return diffs;
}

export const DeterministicSnapshotter = {
  /**
   * Initializes and increments the persistent offline session epoch counter once per browser boot
   * so snapshots explicitly track entropy evolution across offline session resets.
   */
  async ensureSessionEpochInitialized(): Promise<number> {
    if (cachedSessionEpoch !== null) return cachedSessionEpoch;
    try {
      const prevEpoch = (await idbGet<number>(SESSION_EPOCH_IDB_KEY)) || 0;
      const nextEpoch = prevEpoch + 1;
      await idbSet(SESSION_EPOCH_IDB_KEY, nextEpoch);
      cachedSessionEpoch = nextEpoch;
      return nextEpoch;
    } catch {
      cachedSessionEpoch = 1;
      return 1;
    }
  },

  async getCurrentSessionEpoch(): Promise<number> {
    if (cachedSessionEpoch !== null) return cachedSessionEpoch;
    return this.ensureSessionEpochInitialized();
  },

  async getSnapshotChain(): Promise<DeterministicSnapshotNode[]> {
    try {
      const list = (await idbGet<DeterministicSnapshotNode[]>(SNAPSHOT_CHAIN_IDB_KEY)) || [];
      return Array.isArray(list) ? list : [];
    } catch {
      return [];
    }
  },

  /**
   * Captures a diff-based snapshot checkpoint in IndexedDB if the canonical SHA-256 digest changed
   * (or when forced manually by the user).
   */
  async captureSnapshot(params: {
    profile: Record<string, any> | null;
    traits: Record<string, any> | null;
    entropy: number;
    trust: number;
    hysteresisLevel: number;
    label?: string;
    force?: boolean;
  }): Promise<DeterministicSnapshotNode | null> {
    if (!params.profile) return null;

    const sessionEpoch = await this.ensureSessionEpochInitialized();
    const chain = await this.getSnapshotChain();
    const parent = chain.length > 0 ? chain[0] : null;

    const combinedState = {
      profile: params.profile,
      traitIds: Array.isArray(params.traits?.generatedTraits)
        ? params.traits.generatedTraits.map((t: any) => t.id || t.name || t)
        : [],
      entropy: params.entropy,
      trust: params.trust,
    };

    const sha256Hash = await computeSha256Hex(canonicalizeJson(combinedState));
    if (!params.force && parent && parent.sha256Hash === sha256Hash) {
      return parent;
    }

    const thermo = PreCommitInvariantService.computeThermodynamicStability(params.profile, 1);
    const sRaw = params.profile?.invariants?.sRaw ?? thermo.sRaw;
    const sSmooth = params.profile?.invariants?.sSmooth ?? thermo.sSmooth;
    const sMod = params.profile?.invariants?.sMod ?? thermo.sMod;
    const triadNode = params.profile?.invariants?.triadNode ?? thermo.triadNode;
    const sinoLock = params.profile?.invariants?.sinoLock ?? thermo.sinoLock;

    const diffsFromParent = computeStructuralFieldDiffs(
      parent?.profileSnapshot,
      params.profile
    );

    const entropyMetrics: SnapshotEntropyMetrics = {
      entropy: Number((params.entropy ?? 60).toFixed(1)),
      trust: Number((params.trust ?? 50).toFixed(1)),
      hysteresisLevel: Number((params.hysteresisLevel ?? 0).toFixed(1)),
      sRaw: Number(Number(sRaw).toFixed(4)),
      sSmooth: Number(Number(sSmooth).toFixed(4)),
      sMod: Number(Number(sMod).toFixed(4)),
      triadNode: String(triadNode),
      sinoLock: String(sinoLock),
      traitCount: Array.isArray(params.traits?.generatedTraits)
        ? params.traits.generatedTraits.length
        : 0,
    };

    const epochMs = Date.now();
    const node: DeterministicSnapshotNode = {
      id: `SNAP_${epochMs.toString(36).toUpperCase()}_${sha256Hash.slice(0, 6).toUpperCase()}`,
      parentId: parent ? parent.id : null,
      sessionEpoch,
      timestamp: new Date(epochMs).toISOString(),
      epochMs,
      label:
        params.label ||
        `${params.profile?.name || params.traits?.name || 'Companion'} · Session #${sessionEpoch}`,
      sha256Hash,
      entropyMetrics,
      entropyDeltaFromParent: parent
        ? Number((entropyMetrics.entropy - parent.entropyMetrics.entropy).toFixed(2))
        : 0,
      sSmoothDeltaFromParent: parent
        ? Number((entropyMetrics.sSmooth - parent.entropyMetrics.sSmooth).toFixed(4))
        : 0,
      diffsFromParent,
      profileSnapshot: JSON.parse(JSON.stringify(params.profile)),
      traitsSnapshot: JSON.parse(JSON.stringify(params.traits || {})),
    };

    const updatedChain = [node, ...chain].slice(0, MAX_SNAPSHOT_NODES);
    await idbSet(SNAPSHOT_CHAIN_IDB_KEY, updatedChain);
    return node;
  },

  /**
   * Computes a deterministic diff and entropy evolution report between any two snapshot checkpoints.
   */
  compareSnapshots(
    olderNode: DeterministicSnapshotNode,
    newerNode: DeterministicSnapshotNode
  ): SnapshotComparisonReport {
    return {
      fromSnapshot: olderNode,
      toSnapshot: newerNode,
      crossedOfflineSessionReset: olderNode.sessionEpoch !== newerNode.sessionEpoch,
      sessionDelta: newerNode.sessionEpoch - olderNode.sessionEpoch,
      entropyDelta: Number(
        (newerNode.entropyMetrics.entropy - olderNode.entropyMetrics.entropy).toFixed(2)
      ),
      sSmoothDelta: Number(
        (newerNode.entropyMetrics.sSmooth - olderNode.entropyMetrics.sSmooth).toFixed(4)
      ),
      fieldDiffs: computeStructuralFieldDiffs(
        olderNode.profileSnapshot,
        newerNode.profileSnapshot
      ),
    };
  },

  async deleteSnapshot(snapshotId: string): Promise<DeterministicSnapshotNode[]> {
    const chain = await this.getSnapshotChain();
    const next = chain.filter((n) => n.id !== snapshotId);
    await idbSet(SNAPSHOT_CHAIN_IDB_KEY, next);
    return next;
  },

  async clearAllSnapshots(): Promise<void> {
    await idbSet(SNAPSHOT_CHAIN_IDB_KEY, []);
  },
};
