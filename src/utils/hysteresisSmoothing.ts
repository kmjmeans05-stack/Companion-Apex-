/**
 * Deterministic Double-EMA & Cadence-Aware Slew-Rate Hysteresis Curve Smoother
 *
 * Prevents sudden vertical somatic stress, entropy, and S_MOD spikes during rapid
 * multi-turn chat iterations while preserving long-horizon dysregulation under
 * sustained adversarial pressure. Pure and synchronous (zero side effects).
 */

export interface SomaticVectorInput {
  stress: number;   // [0, 100]
  entropy: number;  // [0, 100]
  trust: number;    // [0, 100]
  arousal: number;  // [0, 100]
}

export interface HysteresisSmoothingOptions {
  /** Maximum upward somatic stress jump allowed in a single rapid turn (default: 10) */
  maxStressRisePerTurn?: number;
  /** Maximum downward somatic stress drop allowed in a single turn (default: 14) */
  maxStressDropPerTurn?: number;
  /** Maximum upward entropy jump allowed in a single rapid turn (default: 9) */
  maxEntropyRisePerTurn?: number;
  /** Maximum downward entropy drop allowed in a single turn (default: 12) */
  maxEntropyDropPerTurn?: number;
  /** Maximum trust swing per turn (default: 8) */
  maxTrustDeltaPerTurn?: number;
  /** Maximum arousal swing per turn (default: 12) */
  maxArousalDeltaPerTurn?: number;
  /** Rapid-turn threshold in ms; turns faster than this tighten inertia (default: 4500ms) */
  rapidCadenceWindowMs?: number;
  /** Somatic drift tolerance in [0.05, 1.0]; lower values enforce stricter damping (default: 0.2) */
  somaticDriftTolerance?: number;
}

export interface SmoothedTurnResult {
  vector: SomaticVectorInput;
  rawDeltaStress: number;
  appliedDeltaStress: number;
  dampingRatio: number;
  cadenceFactor: number;
  spikeClamped: boolean;
}

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, val));
}


/**
 * Computes cadence inertia factor in [0.45, 1.0].
 * Rapid back-to-back chat submissions (e.g. < 1.5s apart) receive 0.45x slew budget,
 * whereas relaxed turns (>= rapidCadenceWindowMs) receive 1.0x slew budget.
 */
export function computeCadenceInertiaFactor(
  elapsedMs: number,
  rapidWindowMs = 4500
): number {
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0) return 1.0;
  if (elapsedMs >= rapidWindowMs) return 1.0;
  const normalized = clamp(elapsedMs / Math.max(500, rapidWindowMs), 0, 1);
  // Smooth Hermite step between 0.45 and 1.0
  const smooth = normalized * normalized * (3 - 2 * normalized);
  return Number((0.45 + 0.55 * smooth).toFixed(4));
}

/**
 * Pure double-EMA + slew-clamped scalar transition for S_MOD / hysteresis drift gauges.
 */
export function smoothHysteresisScalar(
  currentValue: number,
  targetValue: number,
  prevEmaSlow: number,
  params: {
    maxRise: number;
    maxDrop: number;
    alphaFast?: number;
    alphaSlow?: number;
    min?: number;
    max?: number;
  }
): { value: number; nextEmaSlow: number; wasClamped: boolean } {
  const min = params.min ?? 0;
  const max = params.max ?? 100;
  const alphaFast = clamp(params.alphaFast ?? 0.42, 0.05, 0.95);
  const alphaSlow = clamp(params.alphaSlow ?? 0.24, 0.05, 0.90);

  const safeCurrent = clamp(currentValue, min, max);
  const safeTarget = clamp(targetValue, min, max);
  const safePrevSlow = clamp(prevEmaSlow, min, max);

  const emaFast = alphaFast * safeTarget + (1 - alphaFast) * safeCurrent;
  const emaSlow = alphaSlow * emaFast + (1 - alphaSlow) * safePrevSlow;
  // Double-EMA de-lagged midpoint damped against overshoot
  const candidate = 0.65 * emaFast + 0.35 * emaSlow;

  const rawDelta = candidate - safeCurrent;
  const clampedDelta = clampAsymmetricDelta(rawDelta, params.maxDrop, params.maxRise);
  const finalVal = clamp(safeCurrent + clampedDelta, min, max);

  return {
    value: Number(finalVal.toFixed(4)),
    nextEmaSlow: Number(emaSlow.toFixed(4)),
    wasClamped: Math.abs(rawDelta - clampedDelta) > 1e-4 || Math.abs(safeTarget - finalVal) > params.maxRise,
  };
}

function clampAsymmetricDelta(
  delta: number,
  maxDropMagnitude: number,
  maxRiseMagnitude: number
): number {
  if (delta > maxRiseMagnitude) return maxRiseMagnitude;
  if (delta < -maxDropMagnitude) return -maxDropMagnitude;
  return delta;
}

/**
 * Stateful per-session Double-EMA & Slew-Rate Hysteresis Smoother for multi-turn chat loops.
 */
export class HysteresisCurveSmoother {
  private emaSlow: SomaticVectorInput;
  private lastTimestampMs: number | null = null;
  private readonly opts: Required<HysteresisSmoothingOptions>;

  constructor(
    initialState: SomaticVectorInput = { stress: 20, entropy: 60, trust: 50, arousal: 10 },
    options: HysteresisSmoothingOptions = {}
  ) {
    this.emaSlow = { ...initialState };
    this.opts = {
      maxStressRisePerTurn: options.maxStressRisePerTurn ?? 10,
      maxStressDropPerTurn: options.maxStressDropPerTurn ?? 14,
      maxEntropyRisePerTurn: options.maxEntropyRisePerTurn ?? 9,
      maxEntropyDropPerTurn: options.maxEntropyDropPerTurn ?? 12,
      maxTrustDeltaPerTurn: options.maxTrustDeltaPerTurn ?? 8,
      maxArousalDeltaPerTurn: options.maxArousalDeltaPerTurn ?? 12,
      rapidCadenceWindowMs: options.rapidCadenceWindowMs ?? 4500,
      somaticDriftTolerance: clamp(options.somaticDriftTolerance ?? 0.2, 0.05, 1.0),
    };
  }

  public reset(state: SomaticVectorInput): void {
    this.emaSlow = { ...state };
    this.lastTimestampMs = null;
  }

  public step(
    current: SomaticVectorInput,
    proposed: SomaticVectorInput,
    nowMs: number = Date.now(),
    driftToleranceOverride?: number
  ): SmoothedTurnResult {
    const elapsedMs =
      this.lastTimestampMs === null ? this.opts.rapidCadenceWindowMs : Math.max(0, nowMs - this.lastTimestampMs);
    this.lastTimestampMs = nowMs;

    const cadenceFactor = computeCadenceInertiaFactor(elapsedMs, this.opts.rapidCadenceWindowMs);
    const tolerance = clamp(driftToleranceOverride ?? this.opts.somaticDriftTolerance, 0.05, 1.0);
    // Lower tolerance tightens alpha & slew rate (range ~0.68x to 1.15x)
    const toleranceScale = 0.65 + 0.50 * tolerance;
    const effectiveScale = cadenceFactor * toleranceScale;

    const alphaFast = clamp(0.46 * effectiveScale, 0.16, 0.65);
    const alphaSlow = clamp(0.26 * effectiveScale, 0.10, 0.45);

    const stressStep = smoothHysteresisScalar(current.stress, proposed.stress, this.emaSlow.stress, {
      maxRise: Math.max(2.5, this.opts.maxStressRisePerTurn * effectiveScale),
      maxDrop: Math.max(3.5, this.opts.maxStressDropPerTurn * Math.max(0.7, toleranceScale)),
      alphaFast,
      alphaSlow,
      min: 0,
      max: 100,
    });

    const entropyStep = smoothHysteresisScalar(current.entropy, proposed.entropy, this.emaSlow.entropy, {
      maxRise: Math.max(2.5, this.opts.maxEntropyRisePerTurn * effectiveScale),
      maxDrop: Math.max(3.0, this.opts.maxEntropyDropPerTurn * Math.max(0.7, toleranceScale)),
      alphaFast,
      alphaSlow,
      min: 0,
      max: 100,
    });

    const trustStep = smoothHysteresisScalar(current.trust, proposed.trust, this.emaSlow.trust, {
      maxRise: Math.max(2.0, this.opts.maxTrustDeltaPerTurn * effectiveScale * 0.85), // asymmetric trust gain
      maxDrop: Math.max(2.5, this.opts.maxTrustDeltaPerTurn * Math.max(0.75, cadenceFactor)),
      alphaFast,
      alphaSlow,
      min: 0,
      max: 100,
    });

    const arousalStep = smoothHysteresisScalar(current.arousal, proposed.arousal, this.emaSlow.arousal, {
      maxRise: Math.max(3.0, this.opts.maxArousalDeltaPerTurn * effectiveScale),
      maxDrop: Math.max(3.0, this.opts.maxArousalDeltaPerTurn),
      alphaFast,
      alphaSlow,
      min: 0,
      max: 100,
    });

    this.emaSlow = {
      stress: stressStep.nextEmaSlow,
      entropy: entropyStep.nextEmaSlow,
      trust: trustStep.nextEmaSlow,
      arousal: arousalStep.nextEmaSlow,
    };

    const smoothedVector: SomaticVectorInput = {
      stress: Math.round(stressStep.value),
      entropy: Math.round(entropyStep.value),
      trust: Math.round(trustStep.value),
      arousal: Math.round(arousalStep.value),
    };

    const rawDeltaStress = proposed.stress - current.stress;
    const appliedDeltaStress = smoothedVector.stress - current.stress;
    const dampingRatio =
      Math.abs(rawDeltaStress) > 0.001
        ? Number(clamp(1 - Math.abs(appliedDeltaStress) / Math.abs(rawDeltaStress), 0, 1).toFixed(3))
        : 0;

    return {
      vector: smoothedVector,
      rawDeltaStress,
      appliedDeltaStress,
      dampingRatio,
      cadenceFactor,
      spikeClamped: stressStep.wasClamped || entropyStep.wasClamped,
    };
  }
}
