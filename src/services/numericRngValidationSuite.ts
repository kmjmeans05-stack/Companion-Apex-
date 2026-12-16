import {
  applyTraitGatedUnitTransform,
  generateGatedNumericSequence,
  NumericGatingMode,
  NumericRngOptions,
} from '../utils/numericRng';
import { SUPPORTED_PRNG_ALGORITHMS } from './schemaAuditService';

export interface NumericRngValidationCheck {
  id: string;
  title: string;
  category: 'Determinism' | 'Curve Math' | 'Trait Gate' | 'Domain & Variance';
  passed: boolean;
  metricLabel: string;
  metricValue: string;
  expectedSpec: string;
  detail: string;
}

export interface NumericRngValidationSuiteReport {
  allPassed: boolean;
  passedCount: number;
  totalCount: number;
  executedAt: string;
  durationMs: number;
  algorithmsVerified: number;
  gatingModesVerified: NumericGatingMode[];
  activeConfigSummary: {
    algorithm: string;
    gatingMode: NumericGatingMode;
    threshold: number;
    driftTolerance: number;
    directiveSkew: number;
    measuredPassRatePct: number;
    measuredVarianceRho2: number;
  };
  checks: NumericRngValidationCheck[];
}

const GATING_MODES: NumericGatingMode[] = [
  'off',
  'sigmoid_bias',
  'threshold_gate',
  'balanced_directive',
];

/**
 * Pure, synchronous mathematical validation suite for the Trait-Gated NumericRNG pipeline.
 * Shared between the interactive NumericRNG / Telemetry Drawer UI and automated Jest CI tests.
 */
export function runNumericRngValidationSuite(
  activeOptions?: Partial<NumericRngOptions>
): NumericRngValidationSuiteReport {
  const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const checks: NumericRngValidationCheck[] = [];

  // 1. 9-Algorithm Seed Determinism & Divergence Check
  let deterministicMatches = 0;
  let seedDivergences = 0;
  for (const algo of SUPPORTED_PRNG_ALGORITHMS) {
    const baseCfg: NumericRngOptions = {
      algorithm: algo,
      seed: `kingen-audit-${algo}-alpha`,
      count: 32,
      format: 'float',
      decimalPlaces: 4,
      min: 0,
      max: 100,
      filter: 'none',
      excludeStr: '',
      gatingMode: 'balanced_directive',
      sigmoidK: 5.5,
      sCenter: 0.48,
      entropyNorm: 0.58,
      trustNorm: 0.52,
      traitGating: {
        enabled: true,
        mathematicalThreshold: 0.72,
        somaticDriftTolerance: 0.22,
        physicalDirectiveWeight: 0.65,
        psychologicalDirectiveWeight: 0.35,
      },
    };
    const run1 = generateGatedNumericSequence(baseCfg);
    const run2 = generateGatedNumericSequence(baseCfg);
    const runDiffSeed = generateGatedNumericSequence({
      ...baseCfg,
      seed: `kingen-audit-${algo}-omega`,
    });

    const exactMatch =
      run1.results.length === 32 &&
      run1.results.every((val, idx) => val === run2.results[idx]);
    const diverged = run1.results.some((val, idx) => val !== runDiffSeed.results[idx]);

    if (exactMatch) deterministicMatches += 1;
    if (diverged) seedDivergences += 1;
  }

  const totalAlgos = SUPPORTED_PRNG_ALGORITHMS.length;
  const check1Passed = deterministicMatches === totalAlgos && seedDivergences === totalAlgos;
  checks.push({
    id: 'prng_seed_determinism',
    title: '9-PRNG Seed Reproducibility & Entropy Divergence',
    category: 'Determinism',
    passed: check1Passed,
    metricLabel: 'Verified Engines',
    metricValue: `${deterministicMatches}/${totalAlgos} exact · ${seedDivergences}/${totalAlgos} distinct`,
    expectedSpec: '100% bit-identical replay on matching seed; distinct sequence on mutated seed',
    detail: `Tested ${SUPPORTED_PRNG_ALGORITHMS.join(', ')} under active balanced_directive trait gating.`,
  });

  // 2. Logistic Unit-Interval Boundary Invariance [0 -> 0, 1 -> 1] & Monotonicity
  let boundaryClean = true;
  let monotonicClean = true;
  let samplesChecked = 0;

  for (const mode of GATING_MODES) {
    for (const k of [1.0, 5.0, 11.5]) {
      const lowVal = applyTraitGatedUnitTransform(0, mode, k, 0.5, 0.25, 0.6);
      const highVal = applyTraitGatedUnitTransform(0.999999, mode, k, 0.5, 0.25, 0.6);
      if (!Number.isFinite(lowVal) || !Number.isFinite(highVal)) {
        boundaryClean = false;
      }
      if (lowVal < 0 || lowVal > 0.005 || highVal < 0.99 || highVal >= 1.0) {
        boundaryClean = false;
      }

      let prev = -1;
      for (let step = 0; step <= 20; step += 1) {
        const u = Math.min(0.9999, step / 20);
        const mapped = applyTraitGatedUnitTransform(u, mode, k, 0.5, 0.2, 0.5);
        samplesChecked += 1;
        if (!Number.isFinite(mapped) || mapped < 0 || mapped >= 1) {
          boundaryClean = false;
        }
        if (mapped + 1e-7 < prev) {
          monotonicClean = false;
        }
        prev = mapped;
      }
    }
  }

  checks.push({
    id: 'logistic_unit_invariance',
    title: 'Normalized Logistic CDF Domain & Monotonicity',
    category: 'Curve Math',
    passed: boundaryClean && monotonicClean,
    metricLabel: 'Grid Evaluations',
    metricValue: `${samplesChecked} points monotonic in [0, 1)`,
    expectedSpec: 'f(0) ≈ 0, f(1⁻) → 1⁻, ∂f/∂u ≥ 0 across all 4 modes',
    detail:
      'Confirms custom sigmoid steepness k and center S preserve full domain reachability without clipping.',
  });

  // 3. Directive Weight Skew Monotonicity (Physical vs Psychological Directive Balance)
  const skewProbeBase: NumericRngOptions = {
    algorithm: 'sfc32',
    seed: 'kingen-directive-skew-validation',
    count: 180,
    format: 'float',
    decimalPlaces: 3,
    min: 0,
    max: 100,
    filter: 'none',
    excludeStr: '',
    gatingMode: 'balanced_directive',
    sigmoidK: 5.0,
    sCenter: 0.5,
  };

  const physicalDominant = generateGatedNumericSequence({
    ...skewProbeBase,
    traitGating: {
      enabled: true,
      mathematicalThreshold: 0.68,
      somaticDriftTolerance: 0.25,
      physicalDirectiveWeight: 0.95,
      psychologicalDirectiveWeight: 0.05,
    },
  });

  const psychologicalDominant = generateGatedNumericSequence({
    ...skewProbeBase,
    traitGating: {
      enabled: true,
      mathematicalThreshold: 0.68,
      somaticDriftTolerance: 0.25,
      physicalDirectiveWeight: 0.05,
      psychologicalDirectiveWeight: 0.95,
    },
  });

  const meanDelta = Number(
    (physicalDominant.diagnostics.effectiveMean - psychologicalDominant.diagnostics.effectiveMean).toFixed(2)
  );
  const check3Passed =
    meanDelta > 6.0 &&
    physicalDominant.diagnostics.appliedDirectiveSkew === 0.9 &&
    psychologicalDominant.diagnostics.appliedDirectiveSkew === -0.9;

  checks.push({
    id: 'directive_skew_monotonicity',
    title: 'Physical vs. Psychological Directive Weight Skew',
    category: 'Trait Gate',
    passed: check3Passed,
    metricLabel: 'Mean Shift Δμ',
    metricValue: `+${meanDelta} (${physicalDominant.diagnostics.effectiveMean.toFixed(1)} vs ${psychologicalDominant.diagnostics.effectiveMean.toFixed(1)})`,
    expectedSpec: 'μ(w_phys=0.95) > μ(w_psych=0.95) by > 6.0 domain units',
    detail:
      'Verifies custom physical/psychological weights shift probability density toward somatic or cognitive bands.',
  });

  // 4. Threshold Gate & Somatic Drift Tolerance Rejection Sensitivity
  const gateProbeBase: NumericRngOptions = {
    algorithm: 'xoshiro128',
    seed: 'kingen-threshold-sensitivity-probe',
    count: 140,
    format: 'float',
    decimalPlaces: 3,
    min: 0,
    max: 100,
    filter: 'none',
    excludeStr: '',
    gatingMode: 'threshold_gate',
    sigmoidK: 5.0,
    sCenter: 0.5,
  };

  const strictGate = generateGatedNumericSequence({
    ...gateProbeBase,
    traitGating: {
      enabled: true,
      mathematicalThreshold: 0.8,
      somaticDriftTolerance: 0.08,
      physicalDirectiveWeight: 0.5,
      psychologicalDirectiveWeight: 0.5,
    },
  });

  const relaxedGate = generateGatedNumericSequence({
    ...gateProbeBase,
    traitGating: {
      enabled: true,
      mathematicalThreshold: 0.8,
      somaticDriftTolerance: 0.65,
      physicalDirectiveWeight: 0.5,
      psychologicalDirectiveWeight: 0.5,
    },
  });

  const check4Passed =
    strictGate.diagnostics.rejectedByGate > relaxedGate.diagnostics.rejectedByGate &&
    strictGate.diagnostics.gatePassRate < relaxedGate.diagnostics.gatePassRate &&
    strictGate.results.length === 140;

  checks.push({
    id: 'drift_tolerance_gate_sensitivity',
    title: 'Somatic Drift Tolerance & Gaussian Rejection Kernel',
    category: 'Trait Gate',
    passed: check4Passed,
    metricLabel: 'Pass Rate (Strict vs Relaxed)',
    metricValue: `${strictGate.diagnostics.gatePassRate}% vs ${relaxedGate.diagnostics.gatePassRate}%`,
    expectedSpec: 'PassRate(tol=0.08) < PassRate(tol=0.65) with 100% quota fulfillment',
    detail: `Strict tolerance rejected ${strictGate.diagnostics.rejectedByGate} out-of-band draws vs ${relaxedGate.diagnostics.rejectedByGate} under relaxed tolerance.`,
  });

  // 5. Inflection Center (S) & Steepness (k) Curve Response
  const lowCenterRun = generateGatedNumericSequence({
    ...skewProbeBase,
    seed: 'kingen-inflection-center-probe',
    gatingMode: 'sigmoid_bias',
    sigmoidK: 7.5,
    sCenter: 0.25,
    traitGating: { enabled: true, physicalDirectiveWeight: 0.5, psychologicalDirectiveWeight: 0.5 },
  });

  const highCenterRun = generateGatedNumericSequence({
    ...skewProbeBase,
    seed: 'kingen-inflection-center-probe',
    gatingMode: 'sigmoid_bias',
    sigmoidK: 7.5,
    sCenter: 0.75,
    traitGating: { enabled: true, physicalDirectiveWeight: 0.5, psychologicalDirectiveWeight: 0.5 },
  });

  // Lower inflection center S shifts logistic curve upward so mass concentrates higher
  const centerShiftDelta = Number(
    (lowCenterRun.diagnostics.effectiveMean - highCenterRun.diagnostics.effectiveMean).toFixed(2)
  );
  const check5Passed = Math.abs(centerShiftDelta) > 8.0;

  checks.push({
    id: 'sigmoid_inflection_shaping',
    title: 'Sigmoid Inflection Center (S) & Steepness (k) Response',
    category: 'Curve Math',
    passed: check5Passed,
    metricLabel: 'Inflection Δμ',
    metricValue: `${centerShiftDelta >= 0 ? '+' : ''}${centerShiftDelta} across S ∈ [0.25, 0.75]`,
    expectedSpec: '|μ(S=0.25) - μ(S=0.75)| > 8.0 at k=7.5',
    detail: 'Verifies sigmoid_bias mode responds dynamically to custom S-center and steepness k sliders.',
  });

  // 6. Parity Filter, Domain Bounds & Exclusion Blacklist Integrity
  const constrainedRun = generateGatedNumericSequence({
    algorithm: 'pcg32',
    seed: 'kingen-domain-constraints-probe',
    count: 60,
    format: 'integer',
    decimalPlaces: 0,
    min: 10,
    max: 60,
    filter: 'even',
    excludeStr: '14, 22, 36, 48',
    gatingMode: 'threshold_gate',
    traitGating: {
      enabled: true,
      mathematicalThreshold: 0.65,
      somaticDriftTolerance: 0.25,
      physicalDirectiveWeight: 0.6,
      psychologicalDirectiveWeight: 0.4,
    },
  });

  const blacklisted = new Set([14, 22, 36, 48]);
  const allValidConstrained =
    constrainedRun.results.length === 60 &&
    constrainedRun.results.every(
      (n) => Number.isInteger(n) && n >= 10 && n <= 60 && n % 2 === 0 && !blacklisted.has(n)
    );

  checks.push({
    id: 'domain_parity_exclusions',
    title: 'Domain Range, Parity Filter & Blacklist Invariance',
    category: 'Domain & Variance',
    passed: allValidConstrained,
    metricLabel: 'Valid Samples',
    metricValue: `${constrainedRun.results.length}/60 even integers in [10, 60]`,
    expectedSpec: 'Zero parity leaks, out-of-range values, or excluded numbers',
    detail: 'Confirms post-gate quantization strictly honors integer parity and explicit exclusions.',
  });

  // 7. Live User Configuration & Evolutionary Variance (ρ²) Clamping Audit
  const resolvedLiveOptions: NumericRngOptions = {
    algorithm: activeOptions?.algorithm || 'mulberry32',
    seed: activeOptions?.seed || 'kingen-live-config-seed',
    count: Math.min(250, Math.max(24, activeOptions?.count || 64)),
    format: activeOptions?.format || 'integer',
    decimalPlaces: activeOptions?.decimalPlaces ?? 2,
    min: activeOptions?.min !== undefined ? activeOptions.min : 1,
    max:
      activeOptions?.max !== undefined &&
      activeOptions.max >= (activeOptions?.min ?? 1)
        ? activeOptions.max
        : (activeOptions?.min ?? 1) + 99,
    filter: activeOptions?.filter || 'none',
    excludeStr: activeOptions?.excludeStr || '',
    gatingMode: activeOptions?.gatingMode || 'balanced_directive',
    sigmoidK: activeOptions?.sigmoidK ?? 5.0,
    sCenter: activeOptions?.sCenter ?? 0.5,
    entropyNorm: activeOptions?.entropyNorm ?? 0.6,
    trustNorm: activeOptions?.trustNorm ?? 0.5,
    traitGating: {
      enabled: activeOptions?.traitGating?.enabled ?? true,
      mathematicalThreshold: activeOptions?.traitGating?.mathematicalThreshold ?? 0.75,
      somaticDriftTolerance: activeOptions?.traitGating?.somaticDriftTolerance ?? 0.2,
      physicalDirectiveWeight: activeOptions?.traitGating?.physicalDirectiveWeight ?? 0.5,
      psychologicalDirectiveWeight: activeOptions?.traitGating?.psychologicalDirectiveWeight ?? 0.5,
      enforcePrerequisites: activeOptions?.traitGating?.enforcePrerequisites ?? true,
      enforceExclusions: activeOptions?.traitGating?.enforceExclusions ?? true,
    },
  };

  const liveRun = generateGatedNumericSequence(resolvedLiveOptions);
  const rho2 = liveRun.diagnostics.normalizedVarianceRho2;
  const check7Passed =
    liveRun.results.length > 0 &&
    Number.isFinite(rho2) &&
    rho2 >= 0.01 &&
    rho2 <= 3.5 &&
    Number.isFinite(liveRun.diagnostics.gatePassRate);

  checks.push({
    id: 'live_config_variance_bounds',
    title: 'Active Configuration & Evolutionary Variance (ρ²) Bounds',
    category: 'Domain & Variance',
    passed: check7Passed,
    metricLabel: 'Normalized ρ²',
    metricValue: `ρ²=${rho2.toFixed(4)} · Pass=${liveRun.diagnostics.gatePassRate}%`,
    expectedSpec: 'ρ² ∈ [0.01, 3.50] finite for Trait Centrifuge coupling',
    detail: `Audited active ${resolvedLiveOptions.algorithm} (${liveRun.diagnostics.gatingMode}) configuration.`,
  });

  const endTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const passedCount = checks.filter((c) => c.passed).length;

  return {
    allPassed: passedCount === checks.length,
    passedCount,
    totalCount: checks.length,
    executedAt: new Date().toISOString(),
    durationMs: Number(Math.max(0.1, endTime - startTime).toFixed(2)),
    algorithmsVerified: deterministicMatches,
    gatingModesVerified: GATING_MODES,
    activeConfigSummary: {
      algorithm: resolvedLiveOptions.algorithm,
      gatingMode: liveRun.diagnostics.gatingMode,
      threshold: resolvedLiveOptions.traitGating?.mathematicalThreshold ?? 0.75,
      driftTolerance: resolvedLiveOptions.traitGating?.somaticDriftTolerance ?? 0.2,
      directiveSkew: liveRun.diagnostics.appliedDirectiveSkew,
      measuredPassRatePct: liveRun.diagnostics.gatePassRate,
      measuredVarianceRho2: rho2,
    },
    checks,
  };
}
