import {
  mulberry32,
  sfc32,
  xoshiro128,
  pcg32,
  lcg,
  mersenneTwisterRNG,
  generateSeedFromString,
  xorshift128plus,
  sfc64,
} from './rng';
import type { TraitGatingConfig } from '../store/generatorStore';

export type NumericGatingMode =
  | 'off'
  | 'sigmoid_bias'
  | 'threshold_gate'
  | 'balanced_directive';

export interface NumericRngOptions {
  algorithm: string;
  seed: string;
  count: number;
  format: 'integer' | 'float';
  decimalPlaces: number;
  min: number;
  max: number;
  filter: 'none' | 'even' | 'odd';
  excludeStr: string;
  gatingMode?: NumericGatingMode;
  sigmoidK?: number;
  sCenter?: number;
  entropyNorm?: number;
  trustNorm?: number;
  traitGating?: Partial<TraitGatingConfig>;
}

export interface NumericTraitGateDiagnostics {
  gatingActive: boolean;
  gatingMode: NumericGatingMode;
  attempts: number;
  accepted: number;
  rejectedByGate: number;
  gatePassRate: number;
  effectiveMean: number;
  normalizedVarianceRho2: number;
  appliedDirectiveSkew: number;
}

export interface GatedNumericSequenceResult {
  results: number[];
  diagnostics: NumericTraitGateDiagnostics;
}

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.min(max, Math.max(min, v));
}

function logistic(x: number): number {
  return 1 / (1 + Math.exp(-x));
}

/**
 * Normalizes logistic curve over u in [0, 1] so [0 -> 0] and [1 -> 1] strictly,
 * preserving full domain reachability while applying custom sigmoid steepness k and center S.
 */
export function applyTraitGatedUnitTransform(
  uRaw: number,
  gatingMode: NumericGatingMode,
  sigmoidK: number,
  sCenter: number,
  directiveSkew: number,
  entropyNorm: number
): number {
  const u = clamp(uRaw, 0, 0.9999999);
  if (gatingMode === 'off') return u;

  const k = clamp(sigmoidK, 0.5, 16.0);
  // Shift effective inflection center using directive skew in [-0.30, +0.30] and entropy modulation
  const center = clamp(
    sCenter - directiveSkew * 0.22 + (entropyNorm - 0.5) * 0.12,
    0.12,
    0.88
  );

  const lowBound = logistic(-k * center);
  const highBound = logistic(k * (1 - center));
  const span = Math.max(1e-6, highBound - lowBound);
  const sigWarped = clamp((logistic(k * (u - center)) - lowBound) / span, 0, 0.9999999);

  if (gatingMode === 'sigmoid_bias') {
    return sigWarped;
  }

  // Power-exponent directive balance: physical > psychological biases toward upper somatic band
  const gamma = clamp(Math.exp(-directiveSkew * 0.85), 0.35, 2.85);
  const directiveWarped = Math.pow(u, gamma);

  if (gatingMode === 'balanced_directive') {
    return clamp(0.55 * sigWarped + 0.45 * directiveWarped, 0, 0.9999999);
  }

  // threshold_gate blends subtle directive shaping before deterministic gate evaluation
  return clamp(0.35 * sigWarped + 0.65 * directiveWarped, 0, 0.9999999);
}

/**
 * Deterministic acceptance check governed by custom TraitGatingConfig parameters
 * (mathematicalThreshold, somaticDriftTolerance, physical/psychological weights) using a
 * secondary seeded PRNG draw—never hardcoded random constants.
 */
function passesMathematicalTraitGate(
  uShaped: number,
  uGateDraw: number,
  gatingMode: NumericGatingMode,
  threshold: number,
  driftTolerance: number,
  directiveSkew: number
): boolean {
  if (gatingMode === 'off') return true;

  const safeThreshold = clamp(threshold, 0.05, 0.98);
  const safeTolerance = clamp(driftTolerance, 0.02, 1.0);

  // Target attractor band derived from mathematicalThreshold and directiveSkew
  const targetBand = clamp(safeThreshold * 0.7 + 0.15 + directiveSkew * 0.15, 0.08, 0.95);
  const distance = Math.abs(uShaped - targetBand);

  if (gatingMode === 'threshold_gate') {
    // Allow values within drift tolerance band automatically; outside band decays smoothly via Gaussian kernel
    if (distance <= safeTolerance) return true;
    const excess = distance - safeTolerance;
    const sigma = Math.max(0.08, safeTolerance * 1.15);
    const survivalProb = Math.exp(-(excess * excess) / (2 * sigma * sigma));
    return uGateDraw <= Math.max(0.06, survivalProb);
  }

  // For sigmoid_bias and balanced_directive, apply gentle tail-drift gating governed by somaticDriftTolerance
  const maxAllowedDrift = clamp(0.28 + safeTolerance * 0.72, 0.25, 1.0);
  if (distance <= maxAllowedDrift) return true;
  const tailProb = clamp(1 - (distance - maxAllowedDrift) / 0.65, 0.15, 0.95);
  return uGateDraw <= tailProb;
}

function buildPrngInstance(algorithm: string, seedText: string): () => number {
  const effectiveSeedStr =
    seedText && seedText.trim().length > 0
      ? seedText.trim()
      : `apex_unseeded_${Date.now()}`;
  const numericSeed = generateSeedFromString(effectiveSeedStr);

  const s0 = numericSeed >>> 0;
  const s1 = Math.imul(s0 ^ (s0 >>> 15), 0x735a2d97) >>> 0;
  const s2 = Math.imul(s1 ^ (s1 >>> 15), 0x735a2d97) >>> 0;
  const s3 = Math.imul(s2 ^ (s2 >>> 15), 0x735a2d97) >>> 0;

  switch (algorithm) {
    case 'sfc32':
      return sfc32(s0, s1, s2, s3);
    case 'sfc64':
      return sfc64(s0, s1, s2, s3);
    case 'xoshiro128':
    case 'xoroshiro128plusplus':
      return xoshiro128(s0, s1, s2, s3);
    case 'xorshift128+':
      return xorshift128plus(s0, s1);
    case 'pcg32':
      return pcg32(numericSeed);
    case 'lcg':
      return lcg(numericSeed);
    case 'mersenne-twister':
      return mersenneTwisterRNG(numericSeed);
    case 'mulberry32':
    default:
      return mulberry32(numericSeed);
  }
}

/**
 * Generates a trait-gated numeric sequence along with full mathematical gating diagnostics.
 */
export function generateGatedNumericSequence(
  options: NumericRngOptions
): GatedNumericSequenceResult {
  const rngFn = buildPrngInstance(options.algorithm, options.seed);

  const gatingCfg = options.traitGating;
  const gatingEnabled = Boolean(gatingCfg?.enabled) && options.gatingMode !== 'off';
  const effectiveMode: NumericGatingMode = gatingEnabled
    ? options.gatingMode || 'balanced_directive'
    : 'off';

  const physWeight = clamp(gatingCfg?.physicalDirectiveWeight ?? 0.5, 0, 1);
  const psychWeight = clamp(gatingCfg?.psychologicalDirectiveWeight ?? 0.5, 0, 1);
  const directiveSkew = Number(clamp(physWeight - psychWeight, -1, 1).toFixed(4));
  const threshold = clamp(gatingCfg?.mathematicalThreshold ?? 0.75, 0.05, 0.98);
  const driftTolerance = clamp(gatingCfg?.somaticDriftTolerance ?? 0.2, 0.02, 1.0);
  const sigmoidK = clamp(options.sigmoidK ?? 5.0, 0.5, 16.0);
  const sCenter = clamp(options.sCenter ?? 0.5, 0.1, 0.9);
  const entropyNorm = clamp(options.entropyNorm ?? 0.6, 0, 1);

  const result: number[] = [];
  const excluded = (options.excludeStr || '')
    .split(',')
    .map((s) => parseFloat(s.trim()))
    .filter((n) => !Number.isNaN(n));
  const excludeSet = new Set(excluded);

  let attempts = 0;
  let rejectedByGate = 0;
  const targetCount = Math.max(1, options.count);
  const maxAttempts = targetCount * 1500;
  const range = options.max - options.min;

  while (result.length < targetCount && attempts < maxAttempts) {
    attempts += 1;
    const rawRand = rngFn();
    const shapedUnit = applyTraitGatedUnitTransform(
      rawRand,
      effectiveMode,
      sigmoidK,
      sCenter,
      directiveSkew,
      entropyNorm
    );

    if (effectiveMode !== 'off') {
      const gateRand = rngFn();
      const acceptedByGate = passesMathematicalTraitGate(
        shapedUnit,
        gateRand,
        effectiveMode,
        threshold,
        driftTolerance,
        directiveSkew
      );
      if (!acceptedByGate) {
        rejectedByGate += 1;
        continue;
      }
    }

    let rawValue: number;
    if (options.format === 'integer') {
      rawValue = Math.floor(shapedUnit * (range + 1)) + options.min;
      if (rawValue > options.max) rawValue = options.max;
    } else {
      rawValue = shapedUnit * range + options.min;
    }

    if (excludeSet.has(rawValue)) continue;

    if (options.format === 'integer') {
      if (options.filter === 'even' && rawValue % 2 !== 0) continue;
      if (options.filter === 'odd' && rawValue % 2 === 0) continue;
    } else {
      rawValue = parseFloat(rawValue.toFixed(clamp(options.decimalPlaces, 0, 10)));
      if (excludeSet.has(rawValue)) continue;
    }

    result.push(rawValue);
  }

  const accepted = result.length;
  const effectiveMean =
    accepted > 0
      ? Number((result.reduce((acc, v) => acc + v, 0) / accepted).toFixed(4))
      : 0;
  const sampleVariance =
    accepted > 1
      ? result.reduce((acc, v) => acc + Math.pow(v - effectiveMean, 2), 0) / (accepted - 1)
      : 0;
  const normalizedVarianceRho2 = Number(
    clamp(sampleVariance / Math.max(1, Math.pow(Math.max(1, range), 2) * 0.1), 0.01, 3.5).toFixed(4)
  );
  const gateEvaluatedTotal = accepted + rejectedByGate;
  const gatePassRate =
    gateEvaluatedTotal > 0
      ? Number(((accepted / gateEvaluatedTotal) * 100).toFixed(1))
      : 100;

  return {
    results: result,
    diagnostics: {
      gatingActive: effectiveMode !== 'off',
      gatingMode: effectiveMode,
      attempts,
      accepted,
      rejectedByGate,
      gatePassRate,
      effectiveMean,
      normalizedVarianceRho2,
      appliedDirectiveSkew: directiveSkew,
    },
  };
}

/**
 * Backward-compatible sequence generator delegating directly to the trait-gated engine.
 */
export function generateNumericSequence(options: NumericRngOptions): number[] {
  return generateGatedNumericSequence(options).results;
}
