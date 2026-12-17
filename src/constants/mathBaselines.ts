import type {
  TraitCategoryWeights,
  TraitGatingModuleToggles,
  TraitGatingThermodynamics,
  TraitRarityWeights,
  SecondaryBulkheadThresholds,
} from '../store/generatorStore';

export type MathBaselineVersion = 'apex-baseline-v20.4' | 'apex-baseline-v21.0';

export interface ImmutableMathBaseline {
  readonly version: MathBaselineVersion;
  readonly label: string;
  readonly description: string;
  readonly algorithm: 'mulberry32' | 'sfc32';
  readonly distribution: 'uniform';
  readonly minAge: number;
  readonly maxAge: number;
  readonly minTraits: number;
  readonly maxTraits: number;
  readonly rarityBias: 'balanced';
  readonly includeTraits: boolean;
  readonly enableRareAnomalyPenalty: boolean;
  readonly sigmoidKValue: number;
  readonly sValue: number;
  readonly traitGating: {
    readonly enabled: boolean;
    readonly gatingSourceMode: 'hardcoded_baseline';
    readonly deterministicGatingMode: 'stochastic_hybrid';
    readonly customNoiseFloor: number;
    readonly mathematicalThreshold: number;
    readonly enforcePrerequisites: boolean;
    readonly enforceExclusions: boolean;
    readonly somaticDriftTolerance: number;
    readonly physicalDirectiveWeight: number;
    readonly psychologicalDirectiveWeight: number;
    readonly sigmoidMidpoint: number;
    readonly sigmoidSlopeOverride: number;
    readonly anomalyTriggerCutoff: number;
    readonly anomalyDecayRate: number;
    readonly anomalyPreserveRate: number;
    readonly baseVarianceNoise: number;
    readonly preferredTraitBoost: number;
    readonly rarityWeights: Readonly<TraitRarityWeights>;
    readonly categoryWeights: Readonly<TraitCategoryWeights>;
    readonly thermodynamics: Readonly<TraitGatingThermodynamics>;
    readonly secondaryBulkheadThresholds: Readonly<SecondaryBulkheadThresholds>;
    readonly modules: Readonly<TraitGatingModuleToggles>;
  };
}

function deepFreeze<T>(obj: T): Readonly<T> {
  if (obj && typeof obj === 'object') {
    Object.freeze(obj);
    for (const key of Object.keys(obj as Record<string, unknown>)) {
      const value = (obj as Record<string, unknown>)[key];
      if (value && typeof value === 'object' && !Object.isFrozen(value)) {
        deepFreeze(value);
      }
    }
  }
  return obj;
}

const BASELINE_V20_4: ImmutableMathBaseline = deepFreeze({
  version: 'apex-baseline-v20.4',
  label: 'Apex Baseline v20.4 (Canonical)',
  description: 'Immutable canonical mulberry32 uniform baseline with 60/25/10/5 rarity curve and k=5.0 sigmoid.',
  algorithm: 'mulberry32',
  distribution: 'uniform',
  minAge: 18,
  maxAge: 60,
  minTraits: 5,
  maxTraits: 10,
  rarityBias: 'balanced',
  includeTraits: true,
  enableRareAnomalyPenalty: true,
  sigmoidKValue: 5.0,
  sValue: 0.85,
  traitGating: {
    enabled: true,
    gatingSourceMode: 'hardcoded_baseline',
    deterministicGatingMode: 'stochastic_hybrid',
    customNoiseFloor: 0.05,
    mathematicalThreshold: 0.75,
    enforcePrerequisites: true,
    enforceExclusions: true,
    somaticDriftTolerance: 0.2,
    physicalDirectiveWeight: 0.5,
    psychologicalDirectiveWeight: 0.5,
    sigmoidMidpoint: 0.50,
    sigmoidSlopeOverride: 5.0,
    anomalyTriggerCutoff: 0.90,
    anomalyDecayRate: 3.0,
    anomalyPreserveRate: 0.05,
    baseVarianceNoise: 0.20,
    preferredTraitBoost: 1.65,
    rarityWeights: { common: 0.60, rare: 0.25, epic: 0.10, legendary: 0.05 },
    categoryWeights: {
      Personality: 1.0,
      Quirk: 1.0,
      Flaw: 1.0,
      Skill: 1.0,
      Background: 1.0,
      Motivation: 1.0,
      Fear: 1.0,
    },
    thermodynamics: {
      recoveryDecayLambda: 0.035,
      turnTaxLockTurns: 3,
      turnTaxFrictionMultiplier: 0.85,
      elevatedStressThreshold: 40,
      criticalStressThreshold: 70,
      gutLockStabilityCutoff: 0.35,
      heartFlowStabilityCutoff: 0.75,
      avoidanceBaseline: 0.20,
      dynamicFrictionBaseline: 0.15,
    },
    secondaryBulkheadThresholds: {
      headMin: 0.35,
      gutMax: 0.35,
      structuralDriftCutoff: 0.14,
      failsafeDriftCutoff: 0.25,
    },
    modules: {
      enableWeightCoefficients: true,
      enableSigmoidCalibration: true,
      enableThermodynamicRecovery: true,
      enableTurnTaxLock: true,
      enableStressDependencyFilter: true,
    },
  },
});

const BASELINE_V21_0: ImmutableMathBaseline = deepFreeze({
  version: 'apex-baseline-v21.0',
  label: 'Apex Baseline v21.0 (Tightened Sigmoid)',
  description: 'Immutable sfc32 baseline with steeper k=8.0 transition boundary and tighter variance damping.',
  algorithm: 'sfc32',
  distribution: 'uniform',
  minAge: 18,
  maxAge: 60,
  minTraits: 5,
  maxTraits: 10,
  rarityBias: 'balanced',
  includeTraits: true,
  enableRareAnomalyPenalty: true,
  sigmoidKValue: 8.0,
  sValue: 0.78,
  traitGating: {
    enabled: true,
    gatingSourceMode: 'hardcoded_baseline',
    deterministicGatingMode: 'stochastic_hybrid',
    customNoiseFloor: 0.04,
    mathematicalThreshold: 0.78,
    enforcePrerequisites: true,
    enforceExclusions: true,
    somaticDriftTolerance: 0.18,
    physicalDirectiveWeight: 0.55,
    psychologicalDirectiveWeight: 0.45,
    sigmoidMidpoint: 0.50,
    sigmoidSlopeOverride: 8.0,
    anomalyTriggerCutoff: 0.92,
    anomalyDecayRate: 3.2,
    anomalyPreserveRate: 0.04,
    baseVarianceNoise: 0.16,
    preferredTraitBoost: 1.75,
    rarityWeights: { common: 0.55, rare: 0.28, epic: 0.12, legendary: 0.05 },
    categoryWeights: {
      Personality: 1.0,
      Quirk: 1.1,
      Flaw: 1.05,
      Skill: 1.0,
      Background: 1.0,
      Motivation: 1.05,
      Fear: 1.05,
    },
    thermodynamics: {
      recoveryDecayLambda: 0.032,
      turnTaxLockTurns: 3,
      turnTaxFrictionMultiplier: 0.85,
      elevatedStressThreshold: 38,
      criticalStressThreshold: 68,
      gutLockStabilityCutoff: 0.32,
      heartFlowStabilityCutoff: 0.78,
      avoidanceBaseline: 0.20,
      dynamicFrictionBaseline: 0.15,
    },
    secondaryBulkheadThresholds: {
      headMin: 0.35,
      gutMax: 0.32,
      structuralDriftCutoff: 0.13,
      failsafeDriftCutoff: 0.24,
    },
    modules: {
      enableWeightCoefficients: true,
      enableSigmoidCalibration: true,
      enableThermodynamicRecovery: true,
      enableTurnTaxLock: true,
      enableStressDependencyFilter: true,
    },
  },
});

export const LATEST_MATH_BASELINE_VERSION: MathBaselineVersion = 'apex-baseline-v20.4';

export const MATH_BASELINE_REGISTRY: Readonly<Record<MathBaselineVersion, ImmutableMathBaseline>> =
  deepFreeze({
    'apex-baseline-v20.4': BASELINE_V20_4,
    'apex-baseline-v21.0': BASELINE_V21_0,
  });

export const SUPPORTED_MATH_BASELINE_VERSIONS: ReadonlyArray<MathBaselineVersion> = Object.freeze([
  'apex-baseline-v20.4',
  'apex-baseline-v21.0',
]);

/**
 * Returns an immutable versioned mathematical baseline from the code-level registry.
 * Persisted state stores only the selected baselineVersion string and custom overrides.
 */
export function getMathBaselineByVersion(version?: string | null): ImmutableMathBaseline {
  if (version && version in MATH_BASELINE_REGISTRY) {
    return MATH_BASELINE_REGISTRY[version as MathBaselineVersion];
  }
  return MATH_BASELINE_REGISTRY[LATEST_MATH_BASELINE_VERSION];
}
