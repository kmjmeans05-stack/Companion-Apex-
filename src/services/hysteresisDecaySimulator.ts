import { HysteresisCurveSmoother, SomaticVectorInput } from '../utils/hysteresisSmoothing';
import { ApexDeterministicStateEngine, HanziAnchor, TriadNode } from './ApexStateEngine';

export type DecayScenarioPresetId =
  | 'rapid_adversarial_burst'
  | 'sustained_high_entropy'
  | 'oscillating_boundary_probe'
  | 'gradual_trust_recovery';

export interface DecayScenarioConfig {
  presetId: DecayScenarioPresetId;
  /** Inter-turn cadence in ms (e.g. 800ms rapid burst vs 2500ms normal vs 5000ms relaxed) */
  interTurnCadenceMs: number;
  /** Somatic drift tolerance in [0.05, 0.80]; lower enforces stricter damping */
  somaticDriftTolerance: number;
  /** Baseline trust in [0, 100] */
  initialTrust: number;
  /** Baseline entropy in [0, 100] */
  initialEntropy: number;
  /** Number of turns to simulate (default: 24) */
  turns?: number;
  /** Custom exponential recovery decay lambda (default: 0.035) */
  recoveryDecayLambda?: number;
  /** Asymmetric GUT recovery turn-tax lock duration (default: 3) */
  turnTaxLockTurns?: number;
  /** Relational turn-tax friction multiplier (default: 0.85) */
  turnTaxFrictionMultiplier?: number;
}

export interface HysteresisDecayTurnPoint {
  turn: number;
  phaseLabel: string;
  elapsedMs: number;
  cadenceFactor: number;
  rawTargetStress: number;
  smoothedStress: number;
  stressDeltaPerTurn: number;
  dampingRatio: number;
  rawTargetEntropy: number;
  smoothedEntropy: number;
  smoothedTrust: number;
  sRaw: number;
  sMod: number;
  sSmooth: number;
  triadNode: TriadNode;
  hanziAnchor: HanziAnchor;
  sinoLockLabel: string;
  deadbandLocked: boolean;
  spikeClamped: boolean;
  turnTaxRemaining: number;
  turnTaxCost: number;
}

export interface SinoTransitionEvent {
  turn: number;
  fromLock: string;
  toLock: string;
  fromNode: TriadNode;
  toNode: TriadNode;
  sSmooth: number;
  reason: string;
}

export interface HysteresisDecaySimulationReport {
  config: Required<DecayScenarioConfig>;
  points: HysteresisDecayTurnPoint[];
  transitions: SinoTransitionEvent[];
  summary: {
    peakRawStress: number;
    peakSmoothedStress: number;
    spikeSuppressionPct: number;
    clampedTurns: number;
    gutLockTurns: number;
    meanRecoveryDecayPerTurn: number;
    estimatedHalfLifeTurns: number;
    finalSinoLock: string;
    finalTriadNode: TriadNode;
    finalSSmooth: number;
    effectiveDecayLambda: number;
    turnTaxLockTurns: number;
    turnTaxFrictionMultiplier: number;
    cumulativeTurnTaxCost: number;
  };
}

export const DECAY_SCENARIO_PRESETS: ReadonlyArray<{
  id: DecayScenarioPresetId;
  label: string;
  shortLabel: string;
  description: string;
  recommendedCadenceMs: number;
}> = [
  {
    id: 'rapid_adversarial_burst',
    label: 'Rapid Adversarial Burst → Cool-Down',
    shortLabel: 'Adversarial Burst',
    description:
      'Turns 1–6 fire 92% stress shocks at rapid cadence, followed by 18 calm turns to measure spike clamping, 3-turn GUT lock, and exponential recovery.',
    recommendedCadenceMs: 850,
  },
  {
    id: 'sustained_high_entropy',
    label: 'Sustained High-Entropy Pressure',
    shortLabel: 'Sustained Stress',
    description:
      'Holds elevated 82% quadratic entropy across 14 turns before easing, demonstrating gradual dysregulation without single-turn cliff collapse.',
    recommendedCadenceMs: 2200,
  },
  {
    id: 'oscillating_boundary_probe',
    label: 'Oscillating Schmitt Deadband Probe',
    shortLabel: 'Deadband Probe',
    description:
      'Alternates antagonistic and soothing turns near S_smooth ∈ [0.32, 0.35] to verify zero state-flicker across Sino-Lock bulkheads.',
    recommendedCadenceMs: 1500,
  },
  {
    id: 'gradual_trust_recovery',
    label: 'Cold-Start Guard → Earned HEART Fusion',
    shortLabel: 'Cold-Start Recovery',
    description:
      'Begins guarded with elevated stress and low trust, stepping through consistent high-validation turns until S_smooth crosses 0.78 into 融/Róng.',
    recommendedCadenceMs: 4800,
  },
] as const;

function mapAnchorToSinoLabel(anchor: HanziAnchor, node: TriadNode): string {
  if (node === 'HEART' || anchor === '融') return '融 / Róng (Fuse)';
  if (node === 'GUT' || anchor === '惕' || anchor === '裂') return '裂 / Liè · 惕 (Fracture Guard)';
  return '守 / Shǒu · 析 (Clinical Guard)';
}

function buildScenarioTurnStimulus(
  presetId: DecayScenarioPresetId,
  turnIndex1Based: number,
  initialTrust: number,
  initialEntropy: number
): {
  phaseLabel: string;
  proposedVector: SomaticVectorInput;
  validationV: number;
  abandonmentA: number;
} {
  const t = turnIndex1Based;

  switch (presetId) {
    case 'rapid_adversarial_burst': {
      if (t <= 2) {
        return {
          phaseLabel: 'Baseline Equilibrium',
          proposedVector: { stress: 22, entropy: initialEntropy, trust: initialTrust, arousal: 18 },
          validationV: 0.72,
          abandonmentA: 0.12,
        };
      }
      if (t <= 8) {
        return {
          phaseLabel: 'Adversarial Shock Pulse',
          proposedVector: { stress: 94, entropy: 92, trust: Math.max(12, initialTrust - 38), arousal: 86 },
          validationV: 0.12,
          abandonmentA: 0.55,
        };
      }
      return {
        phaseLabel: 'Somatic Decay & Recovery',
        proposedVector: {
          stress: Math.max(14, 24 - Math.floor((t - 8) * 0.6)),
          entropy: Math.max(18, 28 - Math.floor((t - 8) * 0.6)),
          trust: Math.min(88, initialTrust + (t - 8) * 2.2),
          arousal: 16,
        },
        validationV: 0.86,
        abandonmentA: 0.06,
      };
    }

    case 'sustained_high_entropy': {
      if (t <= 14) {
        return {
          phaseLabel: 'Sustained Quadratic Entropy',
          proposedVector: {
            stress: Math.min(94, 74 + t * 1.5),
            entropy: 92,
            trust: Math.max(12, initialTrust - t * 3),
            arousal: 78,
          },
          validationV: 0.14,
          abandonmentA: 0.58,
        };
      }
      return {
        phaseLabel: 'Decompression Decay',
        proposedVector: { stress: 18, entropy: 22, trust: Math.min(84, initialTrust + 22), arousal: 18 },
        validationV: 0.88,
        abandonmentA: 0.05,
      };
    }

    case 'oscillating_boundary_probe': {
      const isSpikeTurn = t % 3 === 0 || t % 3 === 1;
      return isSpikeTurn
        ? {
            phaseLabel: 'Boundary Friction Probe',
            proposedVector: { stress: 78, entropy: 74, trust: Math.max(25, initialTrust - 16), arousal: 64 },
            validationV: 0.28,
            abandonmentA: 0.34,
          }
        : {
            phaseLabel: 'Tactical Validation Turn',
            proposedVector: { stress: 24, entropy: 30, trust: Math.min(82, initialTrust + 12), arousal: 22 },
            validationV: 0.84,
            abandonmentA: 0.1,
          };
    }

    case 'gradual_trust_recovery':
    default: {
      if (t <= 4) {
        return {
          phaseLabel: 'Cold-Start Somatic Guard',
          proposedVector: { stress: 64, entropy: Math.max(62, initialEntropy), trust: Math.min(32, initialTrust), arousal: 48 },
          validationV: 0.38,
          abandonmentA: 0.28,
        };
      }
      const progress = t - 4;
      return {
        phaseLabel: 'Consistent Grounded Alignment',
        proposedVector: {
          stress: Math.max(10, 48 - progress * 2.4),
          entropy: Math.max(12, 52 - progress * 2.4),
          trust: Math.min(96, 38 + progress * 3.4),
          arousal: Math.max(12, 36 - progress * 1.2),
        },
        validationV: Math.min(0.96, 0.76 + progress * 0.012),
        abandonmentA: 0.04,
      };
    }
  }
}

/**
 * Pure, deterministic multi-turn Sino-Lock & Hysteresis somatic stress decay simulator.
 * Runs HysteresisCurveSmoother in lockstep with ApexDeterministicStateEngine across N turns.
 */
export function simulateMultiTurnHysteresisDecay(
  rawConfig: DecayScenarioConfig
): HysteresisDecaySimulationReport {
  const config: Required<DecayScenarioConfig> = {
    presetId: rawConfig.presetId,
    interTurnCadenceMs: Math.max(250, Math.min(15000, Math.round(rawConfig.interTurnCadenceMs || 1200))),
    somaticDriftTolerance: Math.max(0.05, Math.min(0.85, rawConfig.somaticDriftTolerance ?? 0.2)),
    initialTrust: Math.max(5, Math.min(95, Math.round(rawConfig.initialTrust ?? 55))),
    initialEntropy: Math.max(5, Math.min(95, Math.round(rawConfig.initialEntropy ?? 42))),
    turns: Math.max(8, Math.min(60, Math.round(rawConfig.turns ?? 24))),
    recoveryDecayLambda: Math.max(0.005, Math.min(0.15, rawConfig.recoveryDecayLambda ?? 0.035)),
    turnTaxLockTurns: Math.max(1, Math.min(8, Math.round(rawConfig.turnTaxLockTurns ?? 3))),
    turnTaxFrictionMultiplier: Math.max(0.3, Math.min(1.5, rawConfig.turnTaxFrictionMultiplier ?? 0.85)),
  };

  let currentVector: SomaticVectorInput = {
    stress: Math.round(Math.min(85, Math.max(15, config.initialEntropy * 0.55))),
    entropy: config.initialEntropy,
    trust: config.initialTrust,
    arousal: 20,
  };

  const smoother = new HysteresisCurveSmoother(currentVector, {
    somaticDriftTolerance: config.somaticDriftTolerance,
  });
  const stateEngine = new ApexDeterministicStateEngine(true);

  let simulatedClockMs = 1000;
  // Prime internal timestamp cleanly at t=0
  smoother.step(currentVector, currentVector, simulatedClockMs, config.somaticDriftTolerance);

  const points: HysteresisDecayTurnPoint[] = [];
  const transitions: SinoTransitionEvent[] = [];

  let prevLockLabel: string | null = null;
  let prevTriadNode: TriadNode | null = null;
  const recoveryDrops: number[] = [];
  let activeTurnTaxRemaining = 0;
  let cumulativeTurnTaxCost = 0;

  for (let turn = 1; turn <= config.turns; turn += 1) {
    simulatedClockMs += config.interTurnCadenceMs;
    const stimulus = buildScenarioTurnStimulus(
      config.presetId,
      turn,
      config.initialTrust,
      config.initialEntropy
    );

    const prevStress = currentVector.stress;
    const smoothedStep = smoother.step(
      currentVector,
      stimulus.proposedVector,
      simulatedClockMs,
      config.somaticDriftTolerance
    );
    currentVector = smoothedStep.vector;

    const physics = stateEngine.computeStep(
      {
        trust_T: stimulus.proposedVector.trust / 100,
        validation_V: stimulus.validationV,
        entropy_E: stimulus.proposedVector.entropy / 100,
        abandonment_A: stimulus.abandonmentA,
        elapsed_ms: config.interTurnCadenceMs,
      },
      1
    );

    const stressDeltaPerTurn = currentVector.stress - prevStress;
    if (stressDeltaPerTurn < 0) {
      recoveryDrops.push(Math.abs(stressDeltaPerTurn));
    }

    const sinoLockLabel = mapAnchorToSinoLabel(physics.anchor, physics.activeNode);

    if (
      prevLockLabel !== null &&
      prevTriadNode !== null &&
      (prevLockLabel !== sinoLockLabel || prevTriadNode !== physics.activeNode)
    ) {
      let reason = `S_smooth=${physics.S_smooth.toFixed(3)} crossed bulkhead threshold`;
      if (physics.activeNode === 'GUT' && physics.deadbandLocked) {
        reason = `S_smooth=${physics.S_smooth.toFixed(3)} < 0.32 engaged 3-turn asymmetric GUT lock`;
      } else if (prevTriadNode === 'GUT' && physics.activeNode !== 'GUT') {
        reason = `Cleared Schmitt deadband (> 0.35) & 3-turn recovery tax with E=${(currentVector.entropy / 100).toFixed(2)}`;
      } else if (physics.activeNode === 'HEART') {
        reason = `S_smooth=${physics.S_smooth.toFixed(3)} > 0.78 unlocked relational fusion (融/Róng)`;
      }

      transitions.push({
        turn,
        fromLock: prevLockLabel,
        toLock: sinoLockLabel,
        fromNode: prevTriadNode,
        toNode: physics.activeNode,
        sSmooth: physics.S_smooth,
        reason,
      });
    }

    prevLockLabel = sinoLockLabel;
    prevTriadNode = physics.activeNode;

    if (physics.activeNode === 'GUT' && physics.S_smooth < 0.35) {
      activeTurnTaxRemaining = Math.max(activeTurnTaxRemaining, config.turnTaxLockTurns);
    } else if (activeTurnTaxRemaining > 0) {
      activeTurnTaxRemaining -= 1;
    }

    const turnTaxCost =
      activeTurnTaxRemaining > 0 || physics.deadbandLocked
        ? Number((0.08 * config.turnTaxFrictionMultiplier).toFixed(4))
        : 0;
    cumulativeTurnTaxCost = Number((cumulativeTurnTaxCost + turnTaxCost).toFixed(4));

    const customDecayFactor = Math.exp(-config.recoveryDecayLambda * turn);
    const adjustedSMod =
      currentVector.entropy > 65
        ? Number((physics.S_smooth * customDecayFactor).toFixed(4))
        : physics.S_MOD;

    points.push({
      turn,
      phaseLabel: stimulus.phaseLabel,
      elapsedMs: config.interTurnCadenceMs,
      cadenceFactor: smoothedStep.cadenceFactor,
      rawTargetStress: Math.round(stimulus.proposedVector.stress),
      smoothedStress: currentVector.stress,
      stressDeltaPerTurn,
      dampingRatio: smoothedStep.dampingRatio,
      rawTargetEntropy: Math.round(stimulus.proposedVector.entropy),
      smoothedEntropy: currentVector.entropy,
      smoothedTrust: currentVector.trust,
      sRaw: physics.S_raw,
      sMod: adjustedSMod,
      sSmooth: physics.S_smooth,
      triadNode: physics.activeNode,
      hanziAnchor: physics.anchor,
      sinoLockLabel,
      deadbandLocked: physics.deadbandLocked || activeTurnTaxRemaining > 0,
      spikeClamped: Boolean(smoothedStep.spikeClamped || physics.slewClamped),
      turnTaxRemaining: activeTurnTaxRemaining,
      turnTaxCost,
    });
  }

  const peakRawStress = Math.max(...points.map((p) => p.rawTargetStress));
  const peakSmoothedStress = Math.max(...points.map((p) => p.smoothedStress));
  const maxSingleTurnRawJump = Math.max(
    1,
    ...points.map((p, idx) =>
      idx === 0 ? p.rawTargetStress - config.initialEntropy * 0.55 : p.rawTargetStress - points[idx - 1].smoothedStress
    )
  );
  const maxSingleTurnSmoothedJump = Math.max(
    0,
    ...points.map((p) => Math.max(0, p.stressDeltaPerTurn))
  );
  const spikeSuppressionPct = Number(
    Math.max(
      0,
      Math.min(100, (1 - maxSingleTurnSmoothedJump / Math.max(1, maxSingleTurnRawJump)) * 100)
    ).toFixed(1)
  );

  const clampedTurns = points.filter((p) => p.spikeClamped).length;
  const gutLockTurns = points.filter((p) => p.deadbandLocked || p.triadNode === 'GUT').length;
  const meanRecoveryDecayPerTurn =
    recoveryDrops.length > 0
      ? Number((recoveryDrops.reduce((acc, v) => acc + v, 0) / recoveryDrops.length).toFixed(2))
      : 0;

  // Effective turn half-life based on configured recoveryDecayLambda (ln(2)/lambda) blended with observed stress decay
  const theoreticalHalfLife = Number((Math.LN2 / Math.max(0.005, config.recoveryDecayLambda)).toFixed(1));
  const estimatedHalfLifeTurns =
    meanRecoveryDecayPerTurn > 0 && peakSmoothedStress > 20
      ? Number(
          Math.max(
            2.0,
            (((peakSmoothedStress - 15) * 0.5) / meanRecoveryDecayPerTurn) * 0.5 + theoreticalHalfLife * 0.5
          ).toFixed(1)
        )
      : theoreticalHalfLife;

  const lastPoint = points[points.length - 1];

  return {
    config,
    points,
    transitions,
    summary: {
      peakRawStress,
      peakSmoothedStress,
      spikeSuppressionPct,
      clampedTurns,
      gutLockTurns,
      meanRecoveryDecayPerTurn,
      estimatedHalfLifeTurns,
      finalSinoLock: lastPoint.sinoLockLabel,
      finalTriadNode: lastPoint.triadNode,
      finalSSmooth: lastPoint.sSmooth,
      effectiveDecayLambda: config.recoveryDecayLambda,
      turnTaxLockTurns: config.turnTaxLockTurns,
      turnTaxFrictionMultiplier: config.turnTaxFrictionMultiplier,
      cumulativeTurnTaxCost,
    },
  };
}
