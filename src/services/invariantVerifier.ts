/**
 * Apex V20.5 Unified Pre-Commit Invariant Verifier
 *
 * Combines SchemaAuditService.schemaValidator, calculateHiveIndexDrift,
 * evaluateEntropy, and the Phase 1-2 A-L Thermodynamic S-Index compiler
 * into a single synchronous, side-effect-free dry-run pipeline.
 */

import { SchemaAuditService } from './schemaAuditService';
import { evaluateEntropy } from './entropyProtector';
import {
  calculateHiveIndexDrift,
  evolveProfileToHiveSchema
} from '../hooks/useSchemaVersionValidation';
import { useGeneratorStore } from '../store/generatorStore';
import { AllostaticStateEngineV3 } from './ApexClosedLoopV3';
import { applyBoundaryHardening } from './alCompilerExtensions';
import { migrateToApexHive204, SchemaMigrationResult } from './schemaMigration';

export type TriadNode = 'HEART' | 'HEAD' | 'GUT';
export type SinoLockPrimitive = '融/Róng (Fuse)' | '守/Shou (Guard)' | '裂/Liè (Fracture)';

export interface InvariantVerificationResult {
  sanitizedProfile: any;
  driftPercentage: number;
  divergentKeys: string[];
  wasAutoHealed: boolean;
  entropyDelta: number;
  proposedEntropy: number;
  sRaw: number;
  sSmooth: number;
  sMod: number;
  triadNode: TriadNode;
  sinoLock: SinoLockPrimitive;
  isSafe: boolean;
  canonicalHash: string;
  errors: string[];
  migrationReport?: SchemaMigrationResult;
}

export interface InvariantVerifyOptions {
  autoHealDrift?: boolean;
  driftThreshold?: number;
  stepIndex?: number;
}

const VOLATILE_HASH_KEYS = new Set(['_evolvedAt', 'generatedAt']);

/**
 * Deterministic key-sorted JSON serializer that strips volatile timestamp fields
 * so CRC32 comparisons across IndexedDB, Firestore, and local state are O(1) idempotent.
 */
export function canonicalStringify(value: any): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return '[' + value.map(canonicalStringify).join(',') + ']';
  }
  const sortedKeys = Object.keys(value).sort();
  return (
    '{' +
    sortedKeys
      .filter((k) => value[k] !== undefined && !VOLATILE_HASH_KEYS.has(k))
      .map((k) => JSON.stringify(k) + ':' + canonicalStringify(value[k]))
      .join(',') +
    '}'
  );
}

export class PreCommitInvariantService {
  /**
   * Computes the canonical CRC32 hash string for any profile object.
   */
  static computeCanonicalHash(profile: any): string {
    if (!profile || typeof profile !== 'object') return '0';
    return SchemaAuditService.generateCRC32(canonicalStringify(profile)).toString();
  }

  /**
   * Resolves normalized entropy (0.0 - 1.0) across both `entropyMetrics` and
   * `kineticBiomarkers` namespaces, falling back to generator store options.
   */
  static resolveNormalizedEntropy(profile: any, fallbackEntropyPct = 60): number {
    const rawMetric =
      profile?.entropyMetrics?.entropyNorm ??
      profile?.kineticBiomarkers?.entropyNorm ??
      (typeof profile?.entropy === 'number' ? profile.entropy / 100 : undefined);

    if (typeof rawMetric === 'number' && !Number.isNaN(rawMetric)) {
      return rawMetric > 1 ? Math.min(1, Math.max(0, rawMetric / 100)) : Math.min(1, Math.max(0, rawMetric));
    }
    return Math.min(1, Math.max(0, fallbackEntropyPct / 100));
  }

  /**
   * Phase 1 & 2 Compiler Math:
   * - V20.4: S_raw = (Trust * Valence) / (Entropy^2 + Avoidance + Dynamic_Friction)
   * - V3.0 / Hybrid: Boundary-calibrated cold-start initializer + Eqs. (1-9) readout
   */
  static computeThermodynamicStability(
    profile: any,
    stepIndex = 1
  ): {
    sRaw: number;
    sSmooth: number;
    sMod: number;
    triadNode: TriadNode;
    sinoLock: SinoLockPrimitive;
    entropyNorm: number;
  } {
    const storeState = useGeneratorStore.getState();
    const storeOptions = storeState?.options;
    const gating = storeState?.rngOptions?.traitGating;
    const thermoCfg = gating?.thermodynamics;
    const useThermoOverrides =
      gating?.enabled !== false && gating?.modules?.enableThermodynamicRecovery !== false;
    const useSigmoidOverrides =
      gating?.enabled !== false && gating?.modules?.enableSigmoidCalibration !== false;

    const trustPct = storeOptions?.trust ?? 50;
    const fallbackEntropyPct = storeOptions?.entropy ?? 60;
    const engineMode = storeOptions?.engineMode ?? 'v20_4';

    const trustNorm = Math.min(1, Math.max(0.05, trustPct / 100));
    const entropyNorm = this.resolveNormalizedEntropy(profile, fallbackEntropyPct);

    if (engineMode === 'v3_0' || engineMode === 'hybrid') {
      const v3Engine = new AllostaticStateEngineV3(trustNorm);
      const stepRes = v3Engine.step(trustNorm, 0.80, entropyNorm, 0.05, Math.max(1, stepIndex), 0);
      const rawLock: SinoLockPrimitive =
        stepRes.active_node === 'HEART'
          ? '融/Róng (Fuse)'
          : stepRes.active_node === 'GUT'
            ? '裂/Liè (Fracture)'
            : '守/Shou (Guard)';
      const hardened = applyBoundaryHardening(
        stepRes.active_node,
        rawLock,
        stepRes.S_smooth,
        Boolean(storeOptions?.boundaryHardening)
      );
      return {
        sRaw: stepRes.S_raw,
        sSmooth: stepRes.S_smooth,
        sMod: stepRes.S_mod,
        triadNode: hardened.triadNode,
        sinoLock: hardened.sinoLock,
        entropyNorm,
      };
    }

    const valence = 1.0;
    const avoidance = useThermoOverrides ? (thermoCfg?.avoidanceBaseline ?? 0.2) : 0.2;
    const dynamicFriction = useThermoOverrides ? (thermoCfg?.dynamicFrictionBaseline ?? 0.15) : 0.15;
    const sigmoidSlope = useSigmoidOverrides ? (gating?.sigmoidSlopeOverride ?? 8.0) : 8.0;
    const sigmoidMidpoint = useSigmoidOverrides ? (gating?.sigmoidMidpoint ?? 0.5) : 0.5;
    const decayLambda = useThermoOverrides ? (thermoCfg?.recoveryDecayLambda ?? 0.035) : 0.035;
    const heartCutoff = useThermoOverrides ? (thermoCfg?.heartFlowStabilityCutoff ?? 0.75) : 0.75;
    const gutCutoff = useThermoOverrides ? (thermoCfg?.gutLockStabilityCutoff ?? 0.35) : 0.35;

    const sRaw = Number(
      ((trustNorm * valence) / (Math.pow(entropyNorm, 2) + avoidance + dynamicFriction)).toFixed(4)
    );
    const sSmooth = Number((1 / (1 + Math.exp(-sigmoidSlope * (sRaw - sigmoidMidpoint)))).toFixed(4));
    const sMod =
      entropyNorm > 0.65
        ? Number((sSmooth * Math.exp(-decayLambda * Math.max(1, stepIndex))).toFixed(4))
        : sSmooth;

    let triadNode: TriadNode = 'HEAD';
    let sinoLock: SinoLockPrimitive = '守/Shou (Guard)';

    if (sSmooth > heartCutoff) {
      triadNode = 'HEART';
      sinoLock = '融/Róng (Fuse)';
    } else if (sSmooth < gutCutoff) {
      triadNode = 'GUT';
      sinoLock = '裂/Liè (Fracture)';
    }

    const hardened = applyBoundaryHardening(
      triadNode,
      sinoLock,
      sSmooth,
      Boolean(storeOptions?.boundaryHardening)
    );

    return {
      sRaw,
      sSmooth,
      sMod,
      triadNode: hardened.triadNode,
      sinoLock: hardened.sinoLock,
      entropyNorm
    };
  }

  /**
   * Executes the unified synchronous dry-run verification pipeline before committing
   * a candidate profile to React state or IndexedDB.
   */
  static verify(
    currentProfile: any,
    candidateProfile: any,
    options: InvariantVerifyOptions = {}
  ): InvariantVerificationResult {
    const { autoHealDrift = false, driftThreshold = 0.15, stepIndex = 1 } = options;

    if (!candidateProfile || typeof candidateProfile !== 'object') {
      return {
        sanitizedProfile: null,
        driftPercentage: 1.0,
        divergentKeys: [],
        wasAutoHealed: false,
        entropyDelta: 0,
        proposedEntropy: 0.5,
        sRaw: 0,
        sSmooth: 0,
        sMod: 0,
        triadNode: 'GUT',
        sinoLock: '裂/Liè (Fracture)',
        isSafe: false,
        canonicalHash: '0',
        errors: ['Candidate profile is null or not an object']
      };
    }

    // 0. Legacy Schema Migration Gate (Apex V1-V20.3, KinGen, Chara Card V2 -> Hive Index 20.4)
    const migrationReport = migrateToApexHive204(candidateProfile);
    const isLegacyPayload =
      migrationReport.sourceFormat !== 'hive_20_4' &&
      migrationReport.sourceFormat !== 'apex_v3_or_hybrid';
    let workingProfile =
      isLegacyPayload || migrationReport.wasMigrated
        ? { ...migrationReport.migratedProfile }
        : { ...candidateProfile };

    // 1. Structural Drift Evaluation against APEX_HIVE_INDEX_SPEC
    const driftAnalysis = calculateHiveIndexDrift(workingProfile);
    let wasAutoHealed = isLegacyPayload && migrationReport.wasMigrated;

    // 2. Conditional Auto-Evolution if drift exceeds threshold
    if (autoHealDrift && driftAnalysis.driftPercentage > driftThreshold && !workingProfile._evolvedAt) {
      workingProfile = evolveProfileToHiveSchema(workingProfile, driftAnalysis.driftPercentage);
      wasAutoHealed = true;
    }

    // 3. Thermodynamic S-Index & Normalized Entropy Synchronization
    const thermo = this.computeThermodynamicStability(workingProfile, stepIndex);
    workingProfile.entropyMetrics = {
      ...(workingProfile.entropyMetrics || { shannonEntropy: 3.42, compressionRatio: 0.68 }),
      entropyNorm: thermo.entropyNorm
    };
    workingProfile.kineticBiomarkers = {
      ...(workingProfile.kineticBiomarkers || { proximity: 5.0 }),
      stabilityScore: thermo.sSmooth,
      entropyNorm: thermo.entropyNorm
    };

    // 4. Schema Validation & Sanitization
    const audit = SchemaAuditService.schemaValidator(workingProfile);
    const sanitizedProfile = audit.sanitizedProfile || workingProfile;

    // 5. Synchronous Entropy Delta & Safety Gate Evaluation
    const normalizedCurrent = currentProfile
      ? {
          ...currentProfile,
          entropyMetrics: {
            ...(currentProfile.entropyMetrics || {}),
            entropyNorm: this.resolveNormalizedEntropy(currentProfile)
          }
        }
      : null;

    const entropyEval = evaluateEntropy(normalizedCurrent, sanitizedProfile);
    const canonicalHash = this.computeCanonicalHash(sanitizedProfile);

    return {
      sanitizedProfile,
      driftPercentage: driftAnalysis.driftPercentage,
      divergentKeys: driftAnalysis.divergentKeys,
      wasAutoHealed,
      entropyDelta: entropyEval.entropyDelta,
      proposedEntropy: thermo.entropyNorm,
      sRaw: thermo.sRaw,
      sSmooth: thermo.sSmooth,
      sMod: thermo.sMod,
      triadNode: thermo.triadNode,
      sinoLock: thermo.sinoLock,
      isSafe: entropyEval.safe,
      canonicalHash,
      errors: audit.errors,
      migrationReport
    };
  }
}
