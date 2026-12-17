/**
 * Dedicated Trait Matrix & Somatic Entropy Standalone JSON Archive Pipeline
 *
 * Packages the active Trait Matrix (traits, weights, gating manifest, interaction cohesion,
 * rarity analytics) and Somatic Entropy Logs (chronological somatic hysteresis & stability
 * logs, 24-turn decay curves, Triad bulkhead transitions, and deterministic state snapshot
 * chain summary) into a standalone SHA-256 attested (and optionally Web Crypto AES-256-GCM
 * encrypted) JSON archive.
 */

import { get as idbGet, set as idbSet } from 'idb-keyval';
import { useGeneratorStore, TraitGateManifest, TraitGateAnalytics } from '../store/generatorStore';
import {
  simulateMultiTurnHysteresisDecay,
  HysteresisDecaySimulationReport,
} from './hysteresisDecaySimulator';
import { PreCommitInvariantService } from './invariantVerifier';
import {
  CryptographicAttestationSeal,
  EncryptedWebCryptoEnvelope,
  createCryptographicAttestation,
  verifyCryptographicAttestation,
  encryptPayloadWithWebCrypto,
  decryptPayloadWithWebCrypto,
  isEncryptedWebCryptoEnvelope,
} from './cryptoAttestationService';
import { DeterministicSnapshotter } from './deterministicSnapshotter';

export interface SomaticEntropyLogEntry {
  id: string;
  timestamp: string;
  sessionEpoch: number;
  entropy: number;
  trust: number;
  hysteresisLevel: number;
  sRaw: number;
  sSmooth: number;
  sMod: number;
  triadNode: string;
  sinoLock: string;
  eventSource: string;
}

export interface TraitMatrixEntropyArchive {
  archiveSchema: 'KINGEN_TRAIT_SOMATIC_ENTROPY_ARCHIVE_V1';
  exportedAt: string;
  profileIdentity: {
    name: string;
    mbti: string;
    enneagram: string;
    instinct: string;
    alignment: string;
    schemaVersion: string;
  };
  traitMatrix: {
    activeTraits: Array<{
      id: string;
      name: string;
      category: string;
      rarity: string;
      weight: number;
      prerequisites: string[];
      mutuallyExclusive: string[];
    }>;
    gatingManifest: TraitGateManifest;
    analytics: TraitGateAnalytics;
    traitInteractions: unknown;
    archetypeCohesion: unknown;
  };
  somaticEntropyLogs: {
    currentThermodynamics: {
      entropy: number;
      trust: number;
      hysteresisLevel: number;
      sRaw: number;
      sSmooth: number;
      sMod: number;
      triadNode: string;
      sinoLock: string;
    };
    chronologicalLogs: SomaticEntropyLogEntry[];
    hysteresisDecayCurve: HysteresisDecaySimulationReport;
    immutableEvolutionChain: ReadonlyArray<any>;
  };
  snapshotEvolutionSummary: {
    currentSessionEpoch: number;
    totalSnapshotsStored: number;
    recentCheckpoints: Array<{
      id: string;
      sessionEpoch: number;
      timestamp: string;
      sha256Hash: string;
      entropy: number;
      sSmooth: number;
      triadNode: string;
      diffCount: number;
    }>;
  };
  profilePartitions?: Record<string, any>;
  cryptographicAttestation?: CryptographicAttestationSeal;
}

const SOMATIC_ENTROPY_LOG_IDB_KEY = 'apex_somatic_entropy_logs_v1';
const MAX_ENTROPY_LOGS = 120;

export const TraitEntropyArchivePipeline = {
  /**
   * Appends a real-time somatic entropy & hysteresis log sample to IndexedDB.
   */
  async appendSomaticEntropyLog(entry: Omit<SomaticEntropyLogEntry, 'id' | 'timestamp' | 'sessionEpoch'>): Promise<void> {
    try {
      const sessionEpoch = await DeterministicSnapshotter.getCurrentSessionEpoch();
      const existing = ((await idbGet<SomaticEntropyLogEntry[]>(SOMATIC_ENTROPY_LOG_IDB_KEY)) || []);
      const last = existing[0];
      // Skip duplicate consecutive no-op log spam
      if (
        last &&
        Math.abs(last.hysteresisLevel - entry.hysteresisLevel) < 0.4 &&
        Math.abs(last.sSmooth - entry.sSmooth) < 0.005 &&
        last.entropy === entry.entropy &&
        last.eventSource === entry.eventSource
      ) {
        return;
      }

      const record: SomaticEntropyLogEntry = {
        id: `SE_${Date.now().toString(36).toUpperCase()}_${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
        timestamp: new Date().toISOString(),
        sessionEpoch,
        ...entry,
      };
      await idbSet(SOMATIC_ENTROPY_LOG_IDB_KEY, [record, ...existing].slice(0, MAX_ENTROPY_LOGS));
    } catch (e) {
      console.warn('[TraitEntropyArchivePipeline] Failed to append entropy log:', e);
    }
  },

  async getSomaticEntropyLogs(): Promise<SomaticEntropyLogEntry[]> {
    try {
      return ((await idbGet<SomaticEntropyLogEntry[]>(SOMATIC_ENTROPY_LOG_IDB_KEY)) || []);
    } catch {
      return [];
    }
  },

  async clearSomaticEntropyLogs(): Promise<void> {
    await idbSet(SOMATIC_ENTROPY_LOG_IDB_KEY, []);
  },

  /**
   * Builds a complete, SHA-256 attested standalone Trait Matrix & Somatic Entropy JSON archive.
   */
  async buildStandaloneArchive(params: {
    profile: Record<string, any> | null;
    traits: Record<string, any> | null;
    traitInteractions?: unknown;
    archetypeCohesion?: unknown;
    hysteresisLevel?: number;
    includeProfilePartitions?: boolean;
  }): Promise<TraitMatrixEntropyArchive> {
    const store = useGeneratorStore.getState();
    const { options, rngOptions, traitGateManifest, analytics, immutableEvolutionLog } = store;

    const thermo = PreCommitInvariantService.computeThermodynamicStability(params.profile, 1);
    const sRaw = params.profile?.invariants?.sRaw ?? thermo.sRaw;
    const sSmooth = params.profile?.invariants?.sSmooth ?? thermo.sSmooth;
    const sMod = params.profile?.invariants?.sMod ?? thermo.sMod;
    const triadNode = params.profile?.invariants?.triadNode ?? thermo.triadNode;
    const sinoLock = params.profile?.invariants?.sinoLock ?? thermo.sinoLock;

    const [chronologicalLogs, snapshotChain, currentSessionEpoch] = await Promise.all([
      this.getSomaticEntropyLogs(),
      DeterministicSnapshotter.getSnapshotChain(),
      DeterministicSnapshotter.getCurrentSessionEpoch(),
    ]);

    const decayCurve = simulateMultiTurnHysteresisDecay({
      presetId: 'rapid_adversarial_burst',
      interTurnCadenceMs: 850,
      somaticDriftTolerance: rngOptions.traitGating?.somaticDriftTolerance ?? 0.2,
      initialTrust: options.trust ?? 50,
      initialEntropy: options.entropy ?? 60,
      turns: 24,
    });

    const rawGeneratedTraits = Array.isArray(params.traits?.generatedTraits)
      ? params.traits!.generatedTraits
      : [];

    const activeTraits = rawGeneratedTraits.map((t: any) => ({
      id: String(t.id || t.name || 'trait'),
      name: String(t.name || t.id || 'Trait'),
      category: String(t.category || 'Personality'),
      rarity: String(t.rarity || 'Common'),
      weight: Number(t.finalWeight ?? t.weight ?? 50),
      prerequisites: Array.isArray(t.prerequisites) ? t.prerequisites : [],
      mutuallyExclusive: Array.isArray(t.mutuallyExclusive) ? t.mutuallyExclusive : [],
    }));

    const unsealedArchive: TraitMatrixEntropyArchive = {
      archiveSchema: 'KINGEN_TRAIT_SOMATIC_ENTROPY_ARCHIVE_V1',
      exportedAt: new Date().toISOString(),
      profileIdentity: {
        name: String(params.traits?.name || params.profile?.name || 'Unnamed Companion'),
        mbti: String(params.traits?.mbti || 'INTJ'),
        enneagram: String(params.traits?.enneagram || '5w6'),
        instinct: String(params.traits?.instinct || 'sp/sx'),
        alignment: String(params.traits?.alignment || 'True Neutral'),
        schemaVersion: store.schemaVersion || '20.4',
      },
      traitMatrix: {
        activeTraits,
        gatingManifest: traitGateManifest,
        analytics,
        traitInteractions: params.traitInteractions ?? null,
        archetypeCohesion: params.archetypeCohesion ?? null,
      },
      somaticEntropyLogs: {
        currentThermodynamics: {
          entropy: options.entropy ?? 60,
          trust: options.trust ?? 50,
          hysteresisLevel: Number((params.hysteresisLevel ?? 0).toFixed(2)),
          sRaw: Number(Number(sRaw).toFixed(4)),
          sSmooth: Number(Number(sSmooth).toFixed(4)),
          sMod: Number(Number(sMod).toFixed(4)),
          triadNode: String(triadNode),
          sinoLock: String(sinoLock),
        },
        chronologicalLogs,
        hysteresisDecayCurve: decayCurve,
        immutableEvolutionChain: immutableEvolutionLog || [],
      },
      snapshotEvolutionSummary: {
        currentSessionEpoch,
        totalSnapshotsStored: snapshotChain.length,
        recentCheckpoints: snapshotChain.slice(0, 12).map((node) => ({
          id: node.id,
          sessionEpoch: node.sessionEpoch,
          timestamp: node.timestamp,
          sha256Hash: node.sha256Hash,
          entropy: node.entropyMetrics.entropy,
          sSmooth: node.entropyMetrics.sSmooth,
          triadNode: node.entropyMetrics.triadNode,
          diffCount: node.diffsFromParent.length,
        })),
      },
      ...(params.includeProfilePartitions && params.profile
        ? { profilePartitions: params.profile }
        : {}),
    };

    const seal = await createCryptographicAttestation(
      unsealedArchive,
      'json',
      Boolean(options.enableFirebaseSync)
    );

    return {
      ...unsealedArchive,
      cryptographicAttestation: seal,
    };
  },

  /**
   * Serializes the standalone archive either as a cleartext SHA-256-attested JSON string
   * or as a client-side Web Crypto AES-256-GCM encrypted vault JSON string.
   */
  async serializeArchiveForExport(
    archive: TraitMatrixEntropyArchive,
    encryption?: {
      enabled: boolean;
      secretOrJwk: string;
      useRawJwk?: boolean;
      hint?: string;
    }
  ): Promise<{ jsonText: string; isEncrypted: boolean; sha256Digest: string }> {
    const sha256Digest = archive.cryptographicAttestation?.payloadSha256 || '';
    if (encryption?.enabled) {
      const envelope: EncryptedWebCryptoEnvelope = await encryptPayloadWithWebCrypto(
        archive,
        encryption.secretOrJwk,
        {
          useRawJwk: encryption.useRawJwk,
          hint: encryption.hint,
        }
      );
      return {
        jsonText: JSON.stringify(envelope, null, 2),
        isEncrypted: true,
        sha256Digest: envelope.plaintextSha256,
      };
    }

    return {
      jsonText: JSON.stringify(archive, null, 2),
      isEncrypted: false,
      sha256Digest,
    };
  },

  /**
   * Parses, optionally decrypts (if AES-256-GCM encrypted), and verifies the SHA-256 attestation
   * of an imported Trait Matrix & Somatic Entropy JSON archive.
   */
  async parseAndVerifyImportedArchive(
    rawJsonText: string,
    decryptionSecretOrJwk?: string
  ): Promise<{
    archive: TraitMatrixEntropyArchive;
    wasEncrypted: boolean;
    attestationVerified: boolean;
    computedSha256: string;
    verificationMessage: string;
  }> {
    const parsed = JSON.parse(rawJsonText);

    if (isEncryptedWebCryptoEnvelope(parsed)) {
      if (!decryptionSecretOrJwk || !decryptionSecretOrJwk.trim()) {
        throw new Error('ARCHIVE_ENCRYPTED: Enter the passphrase or Web Crypto JWK key to unlock this AES-256-GCM archive.');
      }
      const decrypted = await decryptPayloadWithWebCrypto<TraitMatrixEntropyArchive>(
        parsed,
        decryptionSecretOrJwk
      );
      const innerArchive = decrypted.payload;
      if (innerArchive.archiveSchema !== 'KINGEN_TRAIT_SOMATIC_ENTROPY_ARCHIVE_V1') {
        throw new Error('Decrypted payload is not a valid Trait Matrix & Somatic Entropy Archive.');
      }
      return {
        archive: innerArchive,
        wasEncrypted: true,
        attestationVerified: decrypted.attestationVerified,
        computedSha256: decrypted.computedSha256,
        verificationMessage: 'AES-256-GCM authentication tag and SHA-256 plaintext seal verified.',
      };
    }

    if (parsed?.archiveSchema !== 'KINGEN_TRAIT_SOMATIC_ENTROPY_ARCHIVE_V1') {
      throw new Error('Invalid JSON schema: expected KINGEN_TRAIT_SOMATIC_ENTROPY_ARCHIVE_V1.');
    }

    const { cryptographicAttestation, ...unsealedBody } = parsed as TraitMatrixEntropyArchive;
    const verifyReport = await verifyCryptographicAttestation(
      unsealedBody,
      cryptographicAttestation,
      'json'
    );

    return {
      archive: parsed as TraitMatrixEntropyArchive,
      wasEncrypted: false,
      attestationVerified: verifyReport.verified,
      computedSha256: verifyReport.computedPayloadSha256,
      verificationMessage: verifyReport.reason,
    };
  },
};
