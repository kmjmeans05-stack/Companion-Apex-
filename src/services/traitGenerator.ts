import { Trait, TRAIT_POOL, Rarity } from '../data/traits';
import { sfc32, xoshiro128, pcg32, mulberry32, generateSeedFromString } from '../utils/rng';
import { calculateHexacoOverlap, evaluateHexacoAffinity, evaluateSigmoidWeight, generateStructuralMutations } from '../utils/rngEngine';
import { evaluateConditionalTraitRules } from '../utils/universalRuleRng';
import { getMathBaselineByVersion, type MathBaselineVersion } from '../constants/mathBaselines';

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  conflictingIds?: string[];
  errorIds?: string[];
}

export function validateTraits(selectedTraits: Trait[], pool: Trait[] = TRAIT_POOL): ValidationResult {
  const errors = new Set<string>();
  const conflictingTraitIds = new Set<string>();
  const selectedIds = new Set(selectedTraits.map(t => t.id));

  // Build a lookup map of selected traits
  const selectedMap = new Map(selectedTraits.map(t => [t.id, t]));

  for (const trait of selectedTraits) {
    // Check prerequisites deeply
    if (trait.prerequisites) {
      for (const prereq of trait.prerequisites) {
        if (!selectedIds.has(prereq)) {
          const prereqTrait = pool.find(t => t.id === prereq);
          errors.add(`Core Dependency Missing: "${trait.name}" mandates the presence of "${prereqTrait?.name || prereq}".`);
        } else {
          // Check if the prerequisite itself has missing prerequisites (chaining)
          const prereqTrait = selectedMap.get(prereq);
          if (prereqTrait?.prerequisites) {
            for (const subPrereq of prereqTrait.prerequisites) {
              if (!selectedIds.has(subPrereq)) {
                 const sub = pool.find(t => t.id === subPrereq);
                 errors.add(`Cascading Dependency Missing: "${trait.name}" -> "${prereqTrait.name}" mandates "${sub?.name || subPrereq}".`);
              }
            }
          }
        }
      }
    }

    // Check mutual exclusions two-ways
    if (trait.mutuallyExclusive) {
      for (const exclusive of trait.mutuallyExclusive) {
        if (selectedIds.has(exclusive)) {
          const conflictingTrait = selectedMap.get(exclusive);
          const names = [trait.name, conflictingTrait?.name || exclusive].sort();
          errors.add(`Critical Structural Conflict: "${names[0]}" and "${names[1]}" create an untenable cognitive paradox.`);
          conflictingTraitIds.add(trait.id);
          conflictingTraitIds.add(exclusive);
        }
      }
    }
    
    // Cross-check in case the other trait lists THIS trait as mutually exclusive
    for (const otherTrait of selectedTraits) {
      if (otherTrait.id !== trait.id && otherTrait.mutuallyExclusive?.includes(trait.id)) {
        const names = [trait.name, otherTrait.name].sort();
        errors.add(`Critical Structural Conflict: "${names[0]}" and "${names[1]}" create an untenable cognitive paradox.`);
        conflictingTraitIds.add(trait.id);
        conflictingTraitIds.add(otherTrait.id);
      }
    }
  }

  return {
    isValid: errors.size === 0,
    errors: Array.from(errors),
    conflictingIds: Array.from(conflictingTraitIds),
    errorIds: Array.from(conflictingTraitIds)
  };
}

export function resolveTraitPrerequisites(
  traitId: string,
  currentSelectedIds: Set<string>,
  pool: Trait[] = TRAIT_POOL
): { addedIds: string[]; error?: string } {
  const trait = pool.find(t => t.id === traitId);
  if (!trait) return { addedIds: [] };

  const addedIds: string[] = [];
  const queue = [...(trait.prerequisites || [])];
  const visited = new Set<string>();

  while (queue.length > 0) {
    const prereqId = queue.shift()!;
    if (visited.has(prereqId)) continue;

    const prereqTrait = pool.find(t => t.id === prereqId);
    if (!prereqTrait) return { addedIds: [], error: `Prerequisite missing from database: ${prereqId}` };

    if (currentSelectedIds.has(prereqId)) {
      visited.add(prereqId);
      if (prereqTrait.prerequisites) queue.push(...prereqTrait.prerequisites);
      continue;
    }

    for (const id of currentSelectedIds) {
      const selected = pool.find(t => t.id === id);
      if (selected?.mutuallyExclusive?.includes(prereqId) || prereqTrait.mutuallyExclusive?.includes(id)) {
        return { addedIds: [], error: `Prerequisite "${prereqTrait.name}" conflicts with selected trait "${selected?.name || id}".` }; 
      } 
    } 
    
    for (const id of addedIds) { 
      const added = pool.find(t => t.id === id); 
      if (added?.mutuallyExclusive?.includes(prereqId) || prereqTrait.mutuallyExclusive?.includes(id)) { 
        return { addedIds: [], error: `Prerequisite "${prereqTrait.name}" conflicts with "${added?.name || id}".` };
      }
    }

    addedIds.push(prereqId);
    visited.add(prereqId);
    if (prereqTrait.prerequisites) queue.push(...prereqTrait.prerequisites);
  }

  return { addedIds };
}

export function addTraitWithPrerequisites(
  traitId: string,
  currentTraits: Trait[],
  pool: Trait[] = TRAIT_POOL
): { traits: Trait[]; error?: string } {
  const selectedIds = new Set(currentTraits.map(t => t.id));
  if (selectedIds.has(traitId)) return { traits: currentTraits, error: "Trait is already present." };

  const trait = pool.find(t => t.id === traitId);
  if (!trait) return { traits: currentTraits, error: 'Trait not found in the pool.' };

  for (const existing of currentTraits) {
    if (existing.mutuallyExclusive?.includes(traitId) || trait.mutuallyExclusive?.includes(existing.id)) {
      return { traits: currentTraits, error: `Conflict Detected: "${trait.name}" is mutually exclusive with existing trait "${existing.name}".` };
    }
  }

  const resolution = resolveTraitPrerequisites(traitId, selectedIds, pool);
  if (resolution.error) return { traits: currentTraits, error: resolution.error };

  const newTraits = [...currentTraits];
  for (const id of resolution.addedIds) {
    if (selectedIds.has(id)) continue;
    const t = pool.find(x => x.id === id);
    if (t) newTraits.push(t);
  }
  newTraits.push(trait);
  return { traits: newTraits };
}

import { resolveCollisions } from './progressionSystem';

export interface GenerateTraitsOptions {
  seedStr: string;
  minTraits?: number;
  maxTraits?: number;
  archetypes?: string[];
  tritype?: string;
  mbti?: string;
  hexaco?: any;
  alignment?: string;
  instinctStack?: string;
  conditionalLogic?: string;
  customWeightings?: string;
  entropy?: number;
  trust?: number;
  intensity?: number;
  algorithm?: 'sfc32' | 'xoshiro128' | 'mulberry32' | 'xoroshiro128plusplus' | 'pcg32';
  rarityBias?: string;
  somaticDriftTolerance?: number;
  sValue?: number;
  enableRareAnomalyPenalty?: boolean;
  sigmoidKValue?: number;
  baselineVersion?: MathBaselineVersion;
  pool?: Trait[];
  traitGating?: {
    enabled?: boolean;
    gatingSourceMode?: 'hardcoded_baseline' | 'deterministic_custom' | 'stochastic_hybrid';
    deterministicGatingMode?: 'deterministic_custom' | 'stochastic_hybrid';
    customNoiseFloor?: number;
    mathematicalThreshold?: number;
    enforcePrerequisites?: boolean;
    enforceExclusions?: boolean;
    somaticDriftTolerance?: number;
    physicalDirectiveWeight?: number;
    psychologicalDirectiveWeight?: number;
    sigmoidMidpoint?: number;
    sigmoidSlopeOverride?: number;
    anomalyTriggerCutoff?: number;
    anomalyDecayRate?: number;
    anomalyPreserveRate?: number;
    baseVarianceNoise?: number;
    preferredTraitBoost?: number;
    rarityWeights?: { common: number; rare: number; epic: number; legendary: number };
    categoryWeights?: Record<string, number>;
    modules?: {
      enableWeightCoefficients?: boolean;
      enableSigmoidCalibration?: boolean;
      enableThermodynamicRecovery?: boolean;
      enableTurnTaxLock?: boolean;
      enableStressDependencyFilter?: boolean;
    };
  };
  traitGateManifest?: {
    allowedCategories?: string[];
    excludedTraitIds?: string[];
    preferredTraitIds?: string[];
    probabilityCurves?: { common: number; rare: number; epic: number; legendary: number };
    categoryWeights?: Record<string, number>;
  };
}

export interface ManifestPoolFilterResult {
  filteredPool: Trait[];
  excludedIds: string[];
  preferredIds: string[];
}

export function filterPoolByTraitGateManifest(
  pool: Trait[] = TRAIT_POOL,
  manifest?: GenerateTraitsOptions['traitGateManifest'] | null
): ManifestPoolFilterResult {
  if (!manifest) {
    return { filteredPool: pool, excludedIds: [], preferredIds: [] };
  }
  const excludedSet = new Set(manifest.excludedTraitIds || []);
  const allowedCats =
    manifest.allowedCategories && manifest.allowedCategories.length > 0
      ? new Set(manifest.allowedCategories)
      : null;

  // Also exclude traits whose prerequisites are excluded by the manifest
  for (const t of pool) {
    if (t.prerequisites?.some((prereq) => excludedSet.has(prereq))) {
      excludedSet.add(t.id);
    }
  }

  const filteredPool = pool.filter((t) => {
    if (excludedSet.has(t.id)) return false;
    if (allowedCats && !allowedCats.has(t.category)) return false;
    return true;
  });

  return {
    filteredPool: filteredPool.length > 0 ? filteredPool : pool,
    excludedIds: Array.from(excludedSet),
    preferredIds: manifest.preferredTraitIds || [],
  };
}

export interface TraitCompatibilityReport {
  score: number;
  grade: 'OPTIMAL' | 'ALIGNED' | 'FRICTION' | 'CONFLICT';
  metrics: {
    strictnessFit: number;
    somaticFit: number;
    systemSynergy: number;
    gateCompliance: number;
  };
  eligiblePoolCount: number;
  totalPoolCount: number;
  gatedTraitsPresent: string[];
  conflictCount: number;
}

/**
 * Computes real-time Trait Compatibility Score (0-100) for the Logic Burger circular gauge
 * whenever Logic Burger settings, modular systems, compiler extensions, or traits change.
 */
export function calculateTraitCompatibilityScore(
  selectedTraits: Trait[],
  options: any,
  manifest?: any,
  pool: Trait[] = TRAIT_POOL
): TraitCompatibilityReport {
  const traitsList = Array.isArray(selectedTraits) ? selectedTraits : [];
  const { filteredPool, excludedIds, preferredIds } = filterPoolByTraitGateManifest(pool, manifest);
  const excludedSet = new Set(excludedIds);
  const preferredSet = new Set(preferredIds);

  const validation = validateTraits(traitsList, pool);
  const conflictCount = validation.errors.length;
  const gatedTraitsPresent = traitsList.filter((t) => excludedSet.has(t.id)).map((t) => t.name);

  // 1. Strictness Fit (Logic Burger + Math Gate + Squeezebox alignment)
  let strictnessFit = 88;
  const strictness = options?.logicBurgerStrictness || 'absolute';
  const mathStrict = options?.mathGateStrictness || 'strict';
  const compression = options?.squeezeboxCompression || 'extreme';
  const depth = options?.hybridApexDepth || 'level13';

  if (strictness === 'absolute' && mathStrict === 'strict') {
    strictnessFit += 8;
  } else if (strictness === 'flexible' && mathStrict === 'strict') {
    strictnessFit -= 10;
  }

  if (compression === 'extreme' || compression === 'advanced') {
    strictnessFit += depth === 'level13' || depth === 'deep' ? 4 : -4;
  }
  const hasParadoxTrait = traitsList.some((t) => t.id === 't_contradictory' || t.id === 'f_karmic_debt');
  if (hasParadoxTrait && strictness === 'absolute' && depth === 'standard') {
    strictnessFit -= 18;
  }
  strictnessFit = Math.max(20, Math.min(100, strictnessFit));

  // 2. Somatic Fit
  const somaticPriority = options?.somaticPriority || 'high';
  const hasSomaticTraits = traitsList.some(
    (t) => t.id === 'q_tactile_fidget' || t.id === 'q_sensory_overlap' || t.id === 'b_ex_military' || t.id === 't_cautious'
  );
  let somaticFit = somaticPriority === 'high' ? (hasSomaticTraits ? 96 : 78) : somaticPriority === 'medium' ? 86 : 82;
  if (options?.boundaryHardening) {
    const hasHeartPermeability = traitsList.some((t) => t.id === 't_empathetic' || t.id === 'f_martyr');
    somaticFit += hasHeartPermeability ? -22 : 6;
  }
  somaticFit = Math.max(15, Math.min(100, somaticFit));

  // 3. System Synergy
  const systemCount = Array.isArray(options?.selectedSystemIds) ? options.selectedSystemIds.length : 4;
  const preferredHits = traitsList.filter((t) => preferredSet.has(t.id)).length;
  let systemSynergy = Math.min(100, 76 + Math.min(14, systemCount * 2) + preferredHits * 4);
  if (options?.toneEnforcer) systemSynergy = Math.min(100, systemSynergy + 3);
  if (options?.frictionBypass && conflictCount > 0) systemSynergy = Math.min(100, systemSynergy + 4);

  // 4. Gate Compliance
  let gateCompliance = 100 - gatedTraitsPresent.length * 18 - conflictCount * 22;
  if (traitsList.length === 0) {
    gateCompliance = 85;
  }
  gateCompliance = Math.max(0, Math.min(100, gateCompliance));

  const rawScore =
    strictnessFit * 0.28 +
    somaticFit * 0.24 +
    systemSynergy * 0.20 +
    gateCompliance * 0.28;

  const score = Math.max(0, Math.min(100, Math.round(rawScore)));
  const grade: TraitCompatibilityReport['grade'] =
    score >= 85 ? 'OPTIMAL' : score >= 70 ? 'ALIGNED' : score >= 50 ? 'FRICTION' : 'CONFLICT';

  return {
    score,
    grade,
    metrics: {
      strictnessFit: Math.round(strictnessFit),
      somaticFit: Math.round(somaticFit),
      systemSynergy: Math.round(systemSynergy),
      gateCompliance: Math.round(gateCompliance),
    },
    eligiblePoolCount: filteredPool.length,
    totalPoolCount: pool.length,
    gatedTraitsPresent,
    conflictCount,
  };
}

export interface TraitAnalysis {
  synergies: { trait1: string; trait2: string; description: string }[];
  conflicts: { trait1: string; trait2: string; description: string }[];
  cohesionScore: number;
  behavioralExamples: string[];
  influence: Record<string, string>;
}

export function analyzeTraits(traits: Trait[], options: any): TraitAnalysis {
  const synergies: { trait1: string; trait2: string; description: string }[] = [];
  const conflicts: { trait1: string; trait2: string; description: string }[] = [];
  const behavioralExamples: string[] = [];
  const influence: Record<string, string> = {};

  const archStr = (options.archetypes || '').toLowerCase();
  let complexityMult = options.complexity?.includes('Extreme') ? 2 : options.complexity?.includes('High') ? 1.5 : 1;

  const getSynergyDescription = (t1: Trait, t2: Trait, hash: number, overlapScore: number): string => {
    const mixpool = [
      'Compound reinforcement. Interplay creates robust behavioral loop.',
      'Harmonic resonance. Amplifies core intent without friction.',
      'Mutual validation. Stabilizes internal emotional baseline.',
      'Synergistic fusion. Output exceeds individual effects.'
    ];
    const index = Math.floor(Math.abs(Math.sin(hash * 12345.67)) * mixpool.length);
    return mixpool[index % mixpool.length];
  };

  const getConflictDescription = (t1: Trait, t2: Trait, hash: number, clashScore: number): string => {
    const mixpool = [
      'Friction detected. Requires cognitive energy to balance.',
      'Cognitive dissonance. Psyche struggles to reconcile these drives.',
      'Static interference. Compete for dominance, delaying outcomes.',
      'Fractured alignment. Persistent internal contradiction.'
    ];
    const index = Math.floor(Math.abs(Math.cos(hash * 98765.43)) * mixpool.length);
    return mixpool[index % mixpool.length];
  };

  for (let i = 0; i < traits.length; i++) {
    for (let j = i + 1; j < traits.length; j++) {
      const t1 = traits[i];
      const t2 = traits[j];

      const isMutuallyExclusive = t1.mutuallyExclusive?.includes(t2.id) || t2.mutuallyExclusive?.includes(t1.id);
      if (isMutuallyExclusive) {
        conflicts.push({ trait1: t1.name, trait2: t2.name, description: 'Direct psychological contradiction. Extreme cognitive dissonance likely.' });
        continue;
      }

      let mbtiOverlap = 0;
      let mbtiClash = 0;
      const mbti1 = t1.archetype_affinities?.mbti || {};
      const mbti2 = t2.archetype_affinities?.mbti || {};
      for (const key in mbti1) {
        if (mbti2[key] !== undefined) {
          if (mbti1[key] >= 1 && mbti2[key] >= 1) mbtiOverlap++;
          else if ((mbti1[key] >= 1 && mbti2[key] < 1) || (mbti1[key] < 1 && mbti2[key] >= 1)) mbtiClash++;
        }
      }

      const enneagramOverlap = Object.keys(t1.archetype_affinities?.enneagram || {}).filter(k => t2.archetype_affinities?.enneagram?.[k]).length;
      
      const { hexacoOverlap, hexacoClash } = calculateHexacoOverlap(
        t1.archetype_affinities?.hexaco || {},
        t2.archetype_affinities?.hexaco || {}
      );

      const totalOverlap = mbtiOverlap + enneagramOverlap + hexacoOverlap;
      const totalClash = mbtiClash + hexacoClash;

      let idStr = t1.id + t2.id;
      let idSum = 0;
      for(let k = 0; k < idStr.length; k++) idSum += idStr.charCodeAt(k) * (k + 1);

      const pairHash = Math.abs(Math.sin(idSum)); 
      
      const synergyChance = 0.15 * complexityMult;
      const conflictChance = 0.20 * complexityMult;

      if (totalOverlap > 0 && pairHash < synergyChance + (totalOverlap * 0.05)) {
        synergies.push({ trait1: t1.name, trait2: t2.name, description: getSynergyDescription(t1, t2, pairHash, totalOverlap) });
      } else if (totalClash > 0 && pairHash < conflictChance + (totalClash * 0.05)) {
        conflicts.push({ trait1: t1.name, trait2: t2.name, description: getConflictDescription(t1, t2, pairHash, totalClash) });
      }
    }
  }

  const traitSynergyCounts = new Map<string, number>();
  const finalSynergies = synergies.filter(s => {
    const c1 = traitSynergyCounts.get(s.trait1) || 0;
    const c2 = traitSynergyCounts.get(s.trait2) || 0;
    if (c1 < 2 && c2 < 2) {
      traitSynergyCounts.set(s.trait1, c1 + 1);
      traitSynergyCounts.set(s.trait2, c2 + 1);
      return true;
    }
    return false;
  });
  
  // Calculate fake cohesion
  let cohesionScore = Math.round(50 + finalSynergies.length * 2 - conflicts.length * 3);
  cohesionScore = Math.min(100, Math.max(10, cohesionScore));

  return { synergies: finalSynergies, conflicts, cohesionScore, behavioralExamples, influence };
}

export interface GenerateTraitsResult {
  traits: Trait[];
  mutationsLog: string[];
}

export function generateTraits(options: GenerateTraitsOptions): GenerateTraitsResult {
  const {
    seedStr,
    minTraits = 12,
    maxTraits = 18,
    archetypes = [],
    tritype = '',
    mbti = '',
    hexaco = '',
    alignment = '',
    instinctStack = '',
    conditionalLogic,
    customWeightings,
    entropy = 40,
    trust = 30,
    intensity = 5,
    algorithm = 'sfc32',
    rarityBias = 'balanced',
    sValue = 0.5,
    enableRareAnomalyPenalty = true,
    sigmoidKValue = 5.0,
    baselineVersion,
    pool = TRAIT_POOL,
    traitGating,
    traitGateManifest
  } = options;

  const immutableBaseline = getMathBaselineByVersion(baselineVersion);
  const isHardcodedBaseline = traitGating?.gatingSourceMode === 'hardcoded_baseline';
  const gatingActive = traitGating?.enabled !== false;
  const useWeightCoefficients =
    !isHardcodedBaseline && gatingActive && traitGating?.modules?.enableWeightCoefficients !== false;
  const useSigmoidOverrides =
    !isHardcodedBaseline && gatingActive && traitGating?.modules?.enableSigmoidCalibration !== false;
  const effectiveSigmoidK = isHardcodedBaseline
    ? immutableBaseline.sigmoidKValue
    : useSigmoidOverrides && typeof traitGating?.sigmoidSlopeOverride === 'number'
      ? traitGating.sigmoidSlopeOverride
      : sigmoidKValue;
  const effectiveMidpoint = isHardcodedBaseline
    ? immutableBaseline.traitGating.sigmoidMidpoint
    : useSigmoidOverrides && typeof traitGating?.sigmoidMidpoint === 'number'
      ? traitGating.sigmoidMidpoint
      : immutableBaseline.traitGating.sigmoidMidpoint;
  const enforceExclusions = traitGating?.enforceExclusions ?? true;
  const preferredBoost =
    useWeightCoefficients && typeof traitGating?.preferredTraitBoost === 'number'
      ? traitGating.preferredTraitBoost
      : 1.65;
  const activeCategoryWeights =
    useWeightCoefficients
      ? (traitGating?.categoryWeights || traitGateManifest?.categoryWeights || {})
      : {};
  const physicalWeight = isHardcodedBaseline ? 0.5 : (traitGating?.physicalDirectiveWeight ?? 0.5);
  const psychWeight = isHardcodedBaseline ? 0.5 : (traitGating?.psychologicalDirectiveWeight ?? 0.5);

  const ruleDirectives = evaluateConditionalTraitRules({
    seed: seedStr,
    algorithm,
    entropy,
    trust,
    intensity,
    sValue,
    mbti,
    alignment,
    conditionalLogic,
    customWeightings,
  });

  const { filteredPool: manifestPool, preferredIds } = filterPoolByTraitGateManifest(pool, traitGateManifest);
  const activePool = manifestPool.filter((t) => !ruleDirectives.excludedTraitIds.has(t.id));
  const preferredIdSet = new Set(preferredIds);

  let seedNum = seedStr ? generateSeedFromString(seedStr) : Math.floor(Math.random() * 4294967296);

  let attempts = 0;
  const maxAttempts = 15;
  let bestTraits: Trait[] = [];
  let bestMutationsLog: string[] = [];

  while (attempts < maxAttempts) {
    let random: () => number;
    if (algorithm === 'sfc32' || algorithm === 'xoroshiro128plusplus') {
      random = sfc32(seedNum, seedNum ^ 0xDEADBEEF, seedNum ^ 0xCAFEBABE, seedNum ^ 0x8BADF00D);
    } else if (algorithm === 'xoshiro128') {
      random = xoshiro128(seedNum, seedNum ^ 0xDEADBEEF, seedNum ^ 0xCAFEBABE, seedNum ^ 0x8BADF00D);
    } else if (algorithm === 'pcg32') {
      random = pcg32(seedNum);
    } else {
      random = mulberry32(seedNum);
    }

    let mutationsCount = 0;
    const mutationsLog: string[] = [];

    const count = Math.floor(random() * (maxTraits - minTraits + 1)) + minTraits;
    const selectedTraits: Trait[] = [];
    const selectedIds = new Set<string>();

    // Enforce required traits mandated by matched conditional rules
    for (const reqId of ruleDirectives.requiredTraitIds) {
      if (selectedTraits.length >= count || selectedIds.has(reqId)) continue;
      const found = activePool.find((t) => t.id === reqId);
      if (found) {
        const hasConflict = selectedTraits.some(
          (st) => st.mutuallyExclusive?.includes(found.id) || found.mutuallyExclusive?.includes(st.id)
        );
        if (!hasConflict) {
          selectedTraits.push({ ...found, finalWeight: found.weight, baseWeight: found.weight });
          selectedIds.add(found.id);
        }
      }
    }

    for (const audit of ruleDirectives.ruleAudits) {
      if (audit.matched) {
        mutationsLog.push(`Rule Matched: ${audit.raw} -> [${audit.actionsApplied.join(', ')}]`);
      }
    }

    const sigmoid = (x: number, k: number) => 1 / (1 + Math.exp(-k * x));
    
    const shift = sValue - effectiveMidpoint;
    const rarityShift = (sigmoid(shift, effectiveSigmoidK) - 0.5) * 2;

    const customRarity = useWeightCoefficients ? traitGating?.rarityWeights : undefined;
    let pCommon = customRarity?.common ?? (isHardcodedBaseline ? immutableBaseline.traitGating.rarityWeights.common : traitGateManifest?.probabilityCurves?.common ?? immutableBaseline.traitGating.rarityWeights.common);
    let pRare = customRarity?.rare ?? (isHardcodedBaseline ? immutableBaseline.traitGating.rarityWeights.rare : traitGateManifest?.probabilityCurves?.rare ?? immutableBaseline.traitGating.rarityWeights.rare);
    let pEpic = customRarity?.epic ?? (isHardcodedBaseline ? immutableBaseline.traitGating.rarityWeights.epic : traitGateManifest?.probabilityCurves?.epic ?? immutableBaseline.traitGating.rarityWeights.epic);
    let pLegendary = customRarity?.legendary ?? (isHardcodedBaseline ? immutableBaseline.traitGating.rarityWeights.legendary : traitGateManifest?.probabilityCurves?.legendary ?? immutableBaseline.traitGating.rarityWeights.legendary);

    if (rarityShift > 0) {
      pCommon += rarityShift * 0.35;
      pRare -= rarityShift * 0.15;
      pEpic -= rarityShift * 0.10;
      pLegendary -= rarityShift * 0.10;
    } else {
      const shiftMag = Math.abs(rarityShift);
      pCommon -= shiftMag * 0.40;
      pRare += shiftMag * 0.15;
      pEpic += shiftMag * 0.15;
      pLegendary += shiftMag * 0.10;
    }
    
    pCommon = Math.max(0.1, pCommon);
    pRare = Math.max(0.05, pRare);
    pEpic = Math.max(0.02, pEpic);
    pLegendary = Math.max(0.01, pLegendary);

    const totalP = pCommon + pRare + pEpic + pLegendary;
    pCommon /= totalP;
    pRare /= totalP;
    pEpic /= totalP;
    pLegendary /= totalP;

    const remainingNeeded = Math.max(0, count - selectedTraits.length);
    const targetCounts = {
      Common: Math.round(remainingNeeded * pCommon),
      Rare: Math.round(remainingNeeded * pRare),
      Epic: Math.round(remainingNeeded * pEpic),
      Legendary: Math.round(remainingNeeded * pLegendary)
    };

    let currentTotal = targetCounts.Common + targetCounts.Rare + targetCounts.Epic + targetCounts.Legendary;
    while (currentTotal < remainingNeeded) { targetCounts.Common++; currentTotal++; }
    while (currentTotal > remainingNeeded) { targetCounts.Common--; currentTotal--; }

    const rarityMultipliers: Record<string, number> = {
      Common: (customRarity?.common ? customRarity.common / 0.6 : 1) * ruleDirectives.rarityMultipliers.Common,
      Rare: (customRarity?.rare ? customRarity.rare / 0.25 : 0.5) * ruleDirectives.rarityMultipliers.Rare,
      Epic: (customRarity?.epic ? customRarity.epic / 0.1 : 0.1) * ruleDirectives.rarityMultipliers.Epic,
      Legendary: (customRarity?.legendary ? customRarity.legendary / 0.05 : 0.01) * ruleDirectives.rarityMultipliers.Legendary,
    };

    const selectTraitForRarity = (targetRarity: string) => {
      let selectAttempts = 0;
      while (selectAttempts < 100) {
        selectAttempts++;
        let totalWeight = 0;
        const availableTraits = activePool.filter(t => !selectedIds.has(t.id) && t.rarity === targetRarity);
        if (availableTraits.length === 0) break;

        const weightedTraits = availableTraits.map(t => {
          const ruleBoost = ruleDirectives.traitWeightMultipliers[t.id] ?? 1.0;
          const catCoeff = activeCategoryWeights[t.category] ?? 1.0;
          const isSomaticTrait = t.category === 'Quirk' || t.category === 'Skill' || t.category === 'Background';
          const directiveBias = useWeightCoefficients
            ? 0.6 + (isSomaticTrait ? physicalWeight : psychWeight) * 0.8
            : 1.0;
          const R_arch =
            (preferredIdSet.has(t.id) ? preferredBoost : 1.0) * ruleBoost * catCoeff * directiveBias;
          const H_base = t.weight;
          
          const result = evaluateSigmoidWeight(
            H_base,
            R_arch,
            sValue,
            effectiveSigmoidK,
            random,
            t.rarity === 'Legendary',
            enableRareAnomalyPenalty,
            t.id,
            useSigmoidOverrides
              ? {
                  gatingSourceMode: traitGating?.gatingSourceMode,
                  deterministicGatingMode: traitGating?.deterministicGatingMode,
                  customNoiseFloor: traitGating?.customNoiseFloor,
                  sigmoidMidpoint: traitGating?.sigmoidMidpoint,
                  anomalyTriggerCutoff: traitGating?.anomalyTriggerCutoff,
                  anomalyDecayRate: traitGating?.anomalyDecayRate,
                  anomalyPreserveRate: traitGating?.anomalyPreserveRate,
                  baseVarianceNoise: traitGating?.baseVarianceNoise,
                }
              : isHardcodedBaseline
                ? { gatingSourceMode: 'hardcoded_baseline' }
                : undefined
          );

          if (result.mutatedLog) {
            mutationsCount++;
            mutationsLog.push(result.mutatedLog);
          }

          return {
            trait: { ...t, finalWeight: result.finalWeight, baseWeight: H_base },
            weight: Math.max(0.0001, result.finalWeight * rarityMultipliers[t.rarity])
          };
        });

        weightedTraits.forEach(wt => (totalWeight += wt.weight));

        let r = random() * totalWeight;
        let selectedTrait: Trait | null = null;
        for (const wt of weightedTraits) {
          r -= wt.weight;
          if (r <= 0) {
            selectedTrait = wt.trait;
            break;
          }
        }

        if (!selectedTrait) continue;

        let violatesExclusion = false;
        if (enforceExclusions) {
          if (selectedTrait.mutuallyExclusive) {
            for (const ex of selectedTrait.mutuallyExclusive) {
              if (selectedIds.has(ex)) violatesExclusion = true;
            }
          }
          for (const id of selectedIds) {
            const st = activePool.find(t => t.id === id);
            if (st?.mutuallyExclusive?.includes(selectedTrait.id)) violatesExclusion = true;
          }
        }
        if (violatesExclusion) continue;

        selectedTraits.push(selectedTrait);
        selectedIds.add(selectedTrait.id);
        break;
      }
    };

    for (let i = 0; i < targetCounts.Legendary; i++) selectTraitForRarity('Legendary');
    for (let i = 0; i < targetCounts.Epic; i++) selectTraitForRarity('Epic');
    for (let i = 0; i < targetCounts.Rare; i++) selectTraitForRarity('Rare');
    for (let i = 0; i < targetCounts.Common; i++) selectTraitForRarity('Common');

    const structuralMutations = generateStructuralMutations(random);
    const finalMutationsLog = [...structuralMutations, ...mutationsLog];
    
    bestTraits = selectedTraits;
    bestMutationsLog = finalMutationsLog;

    // Check resolveCollisions
    const isClusterValid = resolveCollisions(selectedTraits, options.somaticDriftTolerance ?? 0.4); // Tolerance threshold
    if (isClusterValid) {
       break; 
    }
    
    // Fail: trigger silent bitwise reroll constraint shift
    seedNum = (seedNum ^ 0x9E3779B9) >>> 0;
    attempts++;
  }

  return { traits: bestTraits, mutationsLog: bestMutationsLog };
}
