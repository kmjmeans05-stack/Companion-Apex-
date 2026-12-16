/**
 * Apex V20.4 Schema Version Validation & Hive Index Evolution Engine
 * 
 * Performs deep structural comparison of the current profile against the Apex_Hive_Index
 * interface and automatically triggers self-healing evolution transformations if schema
 * drift exceeds 15%.
 */

import { useEffect, useRef } from 'react';
import { useGeneratorStore } from '../store/generatorStore';
import { PreCommitInvariantService } from '../services/invariantVerifier';
import { migrateToApexHive204 } from '../services/schemaMigration';

export interface Apex_Hive_Index {
  backstory: string;
  responseDirective: string;
  exampleMessage: string;
  keyMemories: string;
  additionalContext: string;
  proactiveDirective: string;
  greetingMessage: string;
  schemaVersion: string;
  somaticPriority?: 'low' | 'medium' | 'high';
  trojanState?: Record<string, any>;
  kineticBiomarkers?: Record<string, any>;
  interlockingState?: Record<string, any>;
  entropyMetrics?: Record<string, any>;
}

export const APEX_HIVE_INDEX_SPEC: Record<string, { type: string; required: boolean; weight: number }> = {
  backstory: { type: 'string', required: true, weight: 1.5 },
  responseDirective: { type: 'string', required: true, weight: 1.5 },
  exampleMessage: { type: 'string', required: true, weight: 1.2 },
  keyMemories: { type: 'string', required: true, weight: 1.2 },
  additionalContext: { type: 'string', required: false, weight: 0.8 },
  proactiveDirective: { type: 'string', required: false, weight: 0.8 },
  greetingMessage: { type: 'string', required: true, weight: 1.0 },
  schemaVersion: { type: 'string', required: true, weight: 1.0 },
  somaticPriority: { type: 'string', required: false, weight: 0.6 },
  trojanState: { type: 'object', required: false, weight: 0.7 },
  kineticBiomarkers: { type: 'object', required: false, weight: 0.7 }
};

/**
 * Calculates the exact mathematical drift between a candidate profile and the Apex Hive Index
 */
export function calculateHiveIndexDrift(candidateProfile: any): {
  driftPercentage: number;
  divergentKeys: string[];
  missingKeys: string[];
  totalExpectedWeight: number;
  divergedWeight: number;
} {
  if (!candidateProfile || typeof candidateProfile !== 'object') {
    return {
      driftPercentage: 1.0, // 100% drift
      divergentKeys: Object.keys(APEX_HIVE_INDEX_SPEC),
      missingKeys: Object.keys(APEX_HIVE_INDEX_SPEC),
      totalExpectedWeight: 10,
      divergedWeight: 10
    };
  }

  let totalWeight = 0;
  let divergedWeight = 0;
  const divergentKeys: string[] = [];
  const missingKeys: string[] = [];

  for (const [key, spec] of Object.entries(APEX_HIVE_INDEX_SPEC)) {
    totalWeight += spec.weight;
    const val = candidateProfile[key];

    if (val === undefined || val === null) {
      if (spec.required) {
        divergedWeight += spec.weight;
        missingKeys.push(key);
        divergentKeys.push(key);
      } else {
        divergedWeight += spec.weight * 0.4;
      }
      continue;
    }

    const actualType = Array.isArray(val) ? 'array' : typeof val;
    if (actualType !== spec.type) {
      divergedWeight += spec.weight;
      divergentKeys.push(key);
      continue;
    }

    if (spec.type === 'string' && typeof val === 'string' && spec.required && val.trim().length === 0) {
      divergedWeight += spec.weight * 0.8;
      divergentKeys.push(`${key} (empty)`);
    }
  }

  // Version tag drift check
  if (
    candidateProfile.schemaVersion &&
    !['20.4', '20.3', '3.0', 'hybrid'].includes(candidateProfile.schemaVersion)
  ) {
    divergedWeight += 0.5;
    divergentKeys.push('schemaVersion_mismatch');
  }

  const driftPercentage = totalWeight > 0 ? Math.min(1.0, divergedWeight / totalWeight) : 0;

  return {
    driftPercentage,
    divergentKeys,
    missingKeys,
    totalExpectedWeight: totalWeight,
    divergedWeight
  };
}

/**
 * Autonomous Evolution Transformation Function
 * Heals, normalizes, and migrates a profile into full 100% Apex Hive Index compliance
 */
export function evolveProfileToHiveSchema(rawProfile: any, driftRatio: number): any {
  console.log(`[Hive Evolution Engine] Auto-triggering schema evolution. Drift: ${(driftRatio * 100).toFixed(1)}%`);
  const { migratedProfile } = migrateToApexHive204(rawProfile);
  return {
    ...migratedProfile,
    _evolvedAt: Date.now()
  };
}

/**
 * Zustand Hook: SchemaVersionValidation
 * Deeply validates current profile against Apex_Hive_Index on each change via PreCommitInvariantService.
 * Auto-triggers evolution transformation if drift is detected beyond 15% (0.15).
 */
export function useSchemaVersionValidation(
  profile: any,
  setProfile: (p: any, isNewGeneration?: boolean, forceAccept?: boolean) => void
) {
  const addSyncHistory = useGeneratorStore(s => s.addSyncHistory);
  const lastCheckedHash = useRef<string>('');

  useEffect(() => {
    if (!profile || typeof profile !== 'object') return;

    const hash = PreCommitInvariantService.computeCanonicalHash(profile);
    if (hash === lastCheckedHash.current) return;
    lastCheckedHash.current = hash;

    const invariantReport = PreCommitInvariantService.verify(profile, profile, {
      autoHealDrift: true,
      driftThreshold: 0.15
    });

    if (invariantReport.wasAutoHealed && invariantReport.sanitizedProfile) {
      console.warn(
        `[SchemaVersionValidation] Critical Schema Drift Detected: ${(invariantReport.driftPercentage * 100).toFixed(1)}% > 15% threshold.`,
        invariantReport.divergentKeys
      );

      lastCheckedHash.current = invariantReport.canonicalHash;
      setProfile(invariantReport.sanitizedProfile, false, true);

      // Append read-only hash-chained entry to Immutable Evolution Log
      useGeneratorStore.getState().appendImmutableEvolutionLog({
        driftPercentage: invariantReport.driftPercentage,
        divergentKeys: invariantReport.divergentKeys,
        canonicalHash: invariantReport.canonicalHash,
        summary: `Hive Index forced heal (${(invariantReport.driftPercentage * 100).toFixed(1)}% drift -> 100% V20.4 | ${invariantReport.triadNode})`,
      });

      // Record in Sync History
      addSyncHistory({
        type: 'SCHEMA_EVOLUTION_AUTO_TRIGGER',
        status: 'SUCCESS',
        impacts: [
          {
            field: 'Apex_Hive_Index Compliance',
            before: `Drift ${(invariantReport.driftPercentage * 100).toFixed(1)}%`,
            after: `100% (V20.4 Evolved | S_smooth=${invariantReport.sSmooth} [${invariantReport.triadNode}])`,
            evolutionaryImplication: `Self-healed ${invariantReport.divergentKeys.length} structural properties: [${invariantReport.divergentKeys.slice(0, 4).join(', ')}]`
          }
        ]
      });

      // Update local storage in background
      if (typeof window !== 'undefined') {
        import('idb-keyval').then(({ set }) => {
          set('apex_profile', invariantReport.sanitizedProfile);
          set('apex_last_saved', Date.now());
        }).catch(() => {});
      }
    }
  }, [profile, setProfile, addSyncHistory]);
}
