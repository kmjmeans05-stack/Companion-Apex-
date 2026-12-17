import {
  useGeneratorStore,
  mergeTraitGatingConfig,
} from '../src/store/generatorStore';
import { SchemaAuditService } from '../src/services/schemaAuditService';
import { generateTraits } from '../src/services/traitGenerator';
import { simulateMultiTurnHysteresisDecay } from '../src/services/hysteresisDecaySimulator';

describe('Custom-Tailored Trait Gating Engine & Thermodynamic Store', () => {
  beforeEach(() => {
    useGeneratorStore.getState().resetTraitGatingDefaults();
  });

  it('updates individual weight coefficients and recomputes TraitGateManifest without schema drift', () => {
    const store = useGeneratorStore.getState();
    store.updateTraitGatingWeight('rarity', 'legendary', 0.45);
    store.updateTraitGatingWeight('category', 'Flaw', 2.25);
    store.updateTraitGatingWeight('directive', 'physicalDirectiveWeight', 0.75);

    const updated = useGeneratorStore.getState();
    const gating = mergeTraitGatingConfig(updated.rngOptions.traitGating);

    expect(gating.rarityWeights?.legendary).toBe(0.45);
    expect(gating.categoryWeights?.Flaw).toBe(2.25);
    expect(gating.physicalDirectiveWeight).toBe(0.75);
    expect(gating.psychologicalDirectiveWeight).toBe(0.25);
    expect(updated.traitGateManifest.probabilityCurves.legendary).toBeGreaterThan(0.25);
    expect(updated.traitGateManifest.categoryWeights?.Flaw).toBe(2.25);

    const audit = SchemaAuditService.auditAndSanitize({
      options: updated.options,
      rngOptions: updated.rngOptions,
    });
    expect(audit.isValid).toBe(true);
  });

  it('toggles individual trait gating modules cleanly and passes custom parameters into deterministic generateTraits', () => {
    useGeneratorStore.getState().toggleTraitGatingModule('enableSigmoidCalibration');
    let gating = mergeTraitGatingConfig(useGeneratorStore.getState().rngOptions.traitGating);
    expect(gating.modules?.enableSigmoidCalibration).toBe(false);

    useGeneratorStore.getState().toggleTraitGatingModule('enableSigmoidCalibration');
    useGeneratorStore.getState().updateTraitGating({
      sigmoidMidpoint: 0.42,
      sigmoidSlopeOverride: 10.5,
      anomalyTriggerCutoff: 0.82,
      anomalyPreserveRate: 0.0,
    });

    gating = mergeTraitGatingConfig(useGeneratorStore.getState().rngOptions.traitGating);
    const runA = generateTraits({
      seedStr: 'APEX-CUSTOM-GATE-42',
      minTraits: 6,
      maxTraits: 6,
      algorithm: 'mulberry32',
      traitGating: gating,
      traitGateManifest: useGeneratorStore.getState().traitGateManifest,
    });
    const runB = generateTraits({
      seedStr: 'APEX-CUSTOM-GATE-42',
      minTraits: 6,
      maxTraits: 6,
      algorithm: 'mulberry32',
      traitGating: gating,
      traitGateManifest: useGeneratorStore.getState().traitGateManifest,
    });

    expect(runA.traits.length).toBe(6);
    expect(runA.traits.map((t) => t.id)).toEqual(runB.traits.map((t) => t.id));
  });

  it('applies custom recovery decay lambda and turn-tax parameters in hysteresisDecaySimulator', () => {
    const fastDecay = simulateMultiTurnHysteresisDecay({
      presetId: 'rapid_adversarial_burst',
      interTurnCadenceMs: 900,
      somaticDriftTolerance: 0.2,
      initialTrust: 45,
      initialEntropy: 72,
      turns: 16,
      recoveryDecayLambda: 0.10,
      turnTaxLockTurns: 5,
      turnTaxFrictionMultiplier: 1.2,
    });

    const slowDecay = simulateMultiTurnHysteresisDecay({
      presetId: 'rapid_adversarial_burst',
      interTurnCadenceMs: 900,
      somaticDriftTolerance: 0.2,
      initialTrust: 45,
      initialEntropy: 72,
      turns: 16,
      recoveryDecayLambda: 0.015,
      turnTaxLockTurns: 2,
      turnTaxFrictionMultiplier: 0.5,
    });

    expect(fastDecay.summary.effectiveDecayLambda).toBe(0.1);
    expect(fastDecay.summary.turnTaxLockTurns).toBe(5);
    expect(fastDecay.summary.estimatedHalfLifeTurns).toBeLessThan(slowDecay.summary.estimatedHalfLifeTurns);
    expect(fastDecay.summary.cumulativeTurnTaxCost).toBeGreaterThan(slowDecay.summary.cumulativeTurnTaxCost);
  });

  it('supports deterministic custom gating with zero noise floor and tracks secondary bulkhead drift logs', async () => {
    const { evaluateSigmoidWeight } = await import('../src/utils/rngEngine');
    const { mulberry32, generateSeedFromString } = await import('../src/utils/rng');
    const store = useGeneratorStore.getState();

    store.updateTraitGating({
      deterministicGatingMode: 'deterministic_custom',
      customNoiseFloor: 0,
      secondaryBulkheadThresholds: {
        headMin: 0.36,
        gutMax: 0.34,
        structuralDriftCutoff: 0.18,
        failsafeDriftCutoff: 0.31,
      },
    });

    const gating = mergeTraitGatingConfig(useGeneratorStore.getState().rngOptions.traitGating);
    expect(gating.deterministicGatingMode).toBe('deterministic_custom');
    expect(gating.customNoiseFloor).toBe(0);
    expect(gating.secondaryBulkheadThresholds?.structuralDriftCutoff).toBe(0.18);
    expect(gating.secondaryBulkheadThresholds?.failsafeDriftCutoff).toBe(0.31);

    const rng = mulberry32(generateSeedFromString('DETERMINISTIC-CHECK-01')[0]);
    const sig = evaluateSigmoidWeight(0.62, 1.25, 0.5, 8.0, rng, false, true, 't_analytical', {
      sigmoidMidpoint: 0.5,
      deterministicGatingMode: 'deterministic_custom',
      customNoiseFloor: 0,
    });
    expect(sig.epsilon).toBe(0);
    expect(sig.isAnomaly).toBe(false);

    store.clearBulkheadDriftLog();
    store.appendBulkheadDriftLog({
      timestamp: new Date().toISOString(),
      trigger: 'SINO_BIND',
      primaryBulkhead: 'HEAD',
      secondaryBulkhead: 'STRUCTURAL',
      sRaw: 0.44,
      sSmooth: 0.42,
      sMod: 0.39,
      driftDelta: 0.21,
      driftPercent: 21,
      activeSinoLock: '峙 (Zhì)',
      severity: 'ELEVATED',
      somaticVector: 'Jaw clench · spinal lock',
    });

    const logs = useGeneratorStore.getState().sinoLockDriftLog;
    expect(logs.length).toBe(1);
    expect(logs[0].secondaryBulkhead).toBe('STRUCTURAL');
    expect(logs[0].severity).toBe('ELEVATED');

    const audit = SchemaAuditService.auditAndSanitize({
      options: useGeneratorStore.getState().options,
      rngOptions: useGeneratorStore.getState().rngOptions,
    });
    expect(audit.isValid).toBe(true);
  });
});

