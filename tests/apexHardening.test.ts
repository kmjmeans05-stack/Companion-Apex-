import { HysteresisCurveSmoother, smoothHysteresisScalar } from '../src/utils/hysteresisSmoothing';
import { ApexDeterministicStateEngine } from '../src/services/ApexStateEngine';
import { run90TurnAblationV3 } from '../src/services/ApexClosedLoopV3';
import { generateGatedNumericSequence } from '../src/utils/numericRng';
import { SchemaAuditService, SUPPORTED_PRNG_ALGORITHMS } from '../src/services/schemaAuditService';
import { migrateToApexHive204 } from '../src/services/schemaMigration';
import { parseKingenMarkdownOrJson } from '../src/utils/kingenReverseCompiler';
import {
  exportKingenReadyText,
  buildKingenAttestationBundle,
  verifyKingenAttestationBundle,
} from '../src/utils/kingenExporter';
import { run12ModuleSyncDiagnostics } from '../src/services/moduleSyncDiagnostics';
import { useGeneratorStore } from '../src/store/generatorStore';
import { runNumericRngValidationSuite } from '../src/services/numericRngValidationSuite';
import { simulateMultiTurnHysteresisDecay } from '../src/services/hysteresisDecaySimulator';

describe('Apex Forge V20.4 / KinGen Hardening & Synchronization Suite', () => {
  describe('1. Stricter Hysteresis Curve Smoothing', () => {
    it('prevents vertical single-turn somatic stress spikes under rapid multi-turn cadence', () => {
      const initial = { stress: 15, entropy: 30, trust: 70, arousal: 15 };
      const smoother = new HysteresisCurveSmoother(initial, { somaticDriftTolerance: 0.2 });

      // Prime clock at t = 1000ms
      const prime = smoother.step(initial, initial, 1000);
      expect(prime.vector.stress).toBe(15);

      // Rapid 600ms turn attempting an extreme 95% stress & 95% entropy spike
      const snap1 = smoother.step(
        initial,
        { stress: 95, entropy: 95, trust: 10, arousal: 85 },
        1600
      );

      expect(snap1.appliedDeltaStress).toBeLessThanOrEqual(10);
      expect(snap1.vector.stress).toBeLessThan(26);
      expect(snap1.spikeClamped).toBe(true);
      expect(snap1.dampingRatio).toBeGreaterThan(0.8);
    });

    it('eliminates instantaneous S_MOD = 0 cliff drop and enforces 3-turn GUT recovery lock', () => {
      const engine = new ApexDeterministicStateEngine(true);

      // Drive engine down with consecutive high-entropy shocks; verify each step is slew-damped (> 0)
      const shock1 = engine.computeStep({
        trust_T: 0.12,
        validation_V: 0.1,
        entropy_E: 0.92,
        abandonment_A: 0.7,
        elapsed_ms: 900,
      });
      expect(shock1.S_MOD).toBeGreaterThan(0.04);
      expect(shock1.slewClamped).toBe(true);

      let latest = shock1;
      for (let i = 0; i < 4; i++) {
        latest = engine.computeStep({
          trust_T: 0.1,
          validation_V: 0.08,
          entropy_E: 0.94,
          abandonment_A: 0.75,
        });
      }
      expect(latest.activeNode).toBe('GUT');
      expect(latest.deadbandLocked).toBe(true);

      // Even with a sudden calm supportive turn, 3-turn asymmetric GUT lock holds
      const recoveryTurn1 = engine.computeStep({
        trust_T: 0.9,
        validation_V: 0.95,
        entropy_E: 0.12,
        abandonment_A: 0.05,
      });
      expect(recoveryTurn1.activeNode).toBe('GUT');
    });

    it('preserves 100% pass rate on the 90-turn closed-loop allostatic benchmark', () => {
      const bench = run90TurnAblationV3();
      expect(bench.all_invariants_passed).toBe(true);
    });

    it('bounds scalar hysteresis jumps cleanly via smoothHysteresisScalar', () => {
      const step = smoothHysteresisScalar(10, 100, 10, {
        maxRise: 14,
        maxDrop: 12,
        alphaFast: 0.42,
        alphaSlow: 0.24,
        min: 0,
        max: 100,
      });
      expect(step.value).toBeGreaterThan(10);
      expect(step.value).toBeLessThanOrEqual(24);
      expect(step.wasClamped).toBe(true);
    });
  });

  describe('2. Trait-Gated NumericRNG Mathematical Engine', () => {
    it('reproduces identical gated sequences for identical seed + TraitGatingConfig', () => {
      const opts = {
        algorithm: 'sfc32',
        seed: 'kingen-deterministic-seed',
        count: 40,
        format: 'float' as const,
        decimalPlaces: 3,
        min: 0,
        max: 100,
        filter: 'none' as const,
        excludeStr: '',
        gatingMode: 'threshold_gate' as const,
        traitGating: {
          enabled: true,
          mathematicalThreshold: 0.62,
          somaticDriftTolerance: 0.18,
          physicalDirectiveWeight: 0.85,
          psychologicalDirectiveWeight: 0.25,
        },
      };

      const runA = generateGatedNumericSequence(opts);
      const runB = generateGatedNumericSequence(opts);

      expect(runA.results).toEqual(runB.results);
      expect(runA.results).toHaveLength(40);
      expect(runA.diagnostics.gatingActive).toBe(true);
      expect(runA.diagnostics.attempts).toBeGreaterThanOrEqual(40);
      expect(runA.diagnostics.gatePassRate).toBeGreaterThan(0);
      expect(runA.diagnostics.gatePassRate).toBeLessThanOrEqual(100);
    });

    it('shifts sequence mean measurably when physical vs psychological directive weights invert', () => {
      const base = {
        algorithm: 'mulberry32',
        seed: 'directive-skew-probe',
        count: 140,
        format: 'float' as const,
        decimalPlaces: 2,
        min: 0,
        max: 100,
        filter: 'none' as const,
        excludeStr: '',
        gatingMode: 'balanced_directive' as const,
      };

      const physHeavy = generateGatedNumericSequence({
        ...base,
        traitGating: {
          enabled: true,
          mathematicalThreshold: 0.65,
          somaticDriftTolerance: 0.25,
          physicalDirectiveWeight: 0.95,
          psychologicalDirectiveWeight: 0.05,
        },
      });

      const psychHeavy = generateGatedNumericSequence({
        ...base,
        traitGating: {
          enabled: true,
          mathematicalThreshold: 0.65,
          somaticDriftTolerance: 0.25,
          physicalDirectiveWeight: 0.05,
          psychologicalDirectiveWeight: 0.95,
        },
      });

      expect(physHeavy.diagnostics.effectiveMean).toBeGreaterThan(
        psychHeavy.diagnostics.effectiveMean
      );
    });
  });

  describe('3. Store Hydration & 12-Module Synchronization Diagnostics', () => {
    it('accepts all 9 PRNG algorithms and costAlertThresholdUsd in SchemaAuditService', () => {
      const baseline = SchemaAuditService.auditAndSanitize({}).sanitizedState;
      for (const algo of SUPPORTED_PRNG_ALGORITHMS) {
        const audit = SchemaAuditService.auditAndSanitize({
          options: {
            ...baseline.options,
            costAlertThresholdUsd: 1.25,
            tokenWarnRatio: 0.75,
          },
          rngOptions: {
            ...baseline.rngOptions,
            algorithm: algo,
          },
        });
        expect(audit.isValid).toBe(true);
        expect(audit.sanitizedState.options.costAlertThresholdUsd).toBe(1.25);
        expect(audit.sanitizedState.rngOptions.algorithm).toBe(algo);
      }
    });

    it('verifies all 12 registered Apex modules in run12ModuleSyncDiagnostics', () => {
      const defaults = SchemaAuditService.auditAndSanitize({}).sanitizedState;
      const report = run12ModuleSyncDiagnostics({
        generatorState: {
          options: defaults.options,
          rngOptions: defaults.rngOptions,
          schemaVersion: '20.4',
          traitGateManifest: useGeneratorStore.getState().traitGateManifest,
          apiStats: {
            lastLatency: 210,
            totalRequests: 2,
            totalTokens: 1400,
            latencyHistory: [],
          },
          rollbackRingBuffer: [],
          immutableEvolutionLog: [],
          syncStatus: 'Synced',
          syncHistory: [],
        },
        evolutionState: {
          activeMatrix: [],
          recessiveBuffer: [],
          varianceNoise: 1.41,
          generation: 1,
          _schemaVersion: 1,
        },
        profile: {
          name: 'Lyra Vance',
          backstory: 'Subterranean bio-signal architect.',
          responseDirective: 'Anatomical somatic precedence.',
        },
        traits: { name: 'Lyra Vance', archetype1: 'Strategist' },
      });

      expect(report.modules).toHaveLength(12);
      expect(report.allConsistent).toBe(true);
      expect(report.score).toBe(100);
    });
  });

  describe('4. KinGen Rebrand & Legacy Kindroid Import Compatibility', () => {
    it('emits KinGen headers on export and round-trips both KinGen and legacy Kindroid cards', () => {
      const profile = {
        name: 'Seraphina',
        backstory: 'Guarded orbital cartographer [核心: 守].',
        importantFacts: 'Never fawns under adversarial pressure.',
        responseDirective: 'Staccato physical literalism.',
        exampleMessage: 'Jaw tightens. "State your coordinates."',
      };

      const exportedMd = exportKingenReadyText(profile, { name: 'Seraphina', mbti: 'INTJ' });
      expect(exportedMd).toContain('# KINGEN PROFILE IMPORT: Seraphina');
      expect(exportedMd).not.toMatch(/KINDROID/i);

      const parsedKingen = parseKingenMarkdownOrJson(exportedMd);
      expect(parsedKingen.name).toBe('Seraphina');
      expect(parsedKingen.backstory).toContain('Guarded orbital cartographer');
      expect(parsedKingen.hanziAnchors).toContain('守');

      // Legacy Kindroid Markdown card compatibility
      const legacyMd = exportedMd.replace('# KINGEN PROFILE IMPORT:', '# KINDROID PROFILE IMPORT:');
      const parsedLegacyMd = parseKingenMarkdownOrJson(legacyMd);
      expect(parsedLegacyMd.name).toBe('Seraphina');
      expect(parsedLegacyMd.responseDirective).toBe('Staccato physical literalism.');

      // Legacy kindroid_partitions JSON card compatibility
      const legacyJson = JSON.stringify({
        name: 'LegacyUnit',
        kindroid_partitions: {
          backstory: 'Legacy partition backstory.',
          response_directive: 'Legacy directive.',
        },
      });
      const parsedLegacyJson = parseKingenMarkdownOrJson(legacyJson);
      expect(parsedLegacyJson.name).toBe('LegacyUnit');
      expect(parsedLegacyJson.backstory).toBe('Legacy partition backstory.');

      const migrated = migrateToApexHive204(JSON.parse(legacyJson));
      expect(migrated.migratedProfile.backstory).toBe('Legacy partition backstory.');
      expect(migrated.targetVersion).toBe('20.4');
    });

    it('builds and verifies cryptographic profile attestation bundles', () => {
      const profile = {
        name: 'Kaelen',
        backstory: 'Thermodynamic sentinel.',
        responseDirective: 'Somatic latch first.',
      };
      const bundle = buildKingenAttestationBundle(profile);
      expect(bundle.canonicalHash).toBeTruthy();

      const checkOk = verifyKingenAttestationBundle(bundle, profile);
      expect(checkOk.verified).toBe(true);

      const checkTampered = verifyKingenAttestationBundle(bundle, {
        ...profile,
        backstory: 'Tampered backstory payload.',
      });
      expect(checkTampered.verified).toBe(false);
    });
  });

  describe('5. NumericRNG Pipeline Validation Suite & Multi-Turn Hysteresis Decay Simulator', () => {
    it('passes all 7 mathematical trait-gating checks across all 9 PRNG algorithms and 4 gating modes', () => {
      const report = runNumericRngValidationSuite();
      expect(report.totalCount).toBe(7);
      expect(report.passedCount).toBe(7);
      expect(report.allPassed).toBe(true);
      for (const check of report.checks) {
        expect(check.passed).toBe(true);
      }
    });

    it('quantifies somatic stress spike suppression, GUT recovery lock, and Sino-Lock shifts across multi-turn decay', () => {
      const rapidReport = simulateMultiTurnHysteresisDecay({
        presetId: 'rapid_adversarial_burst',
        interTurnCadenceMs: 850,
        somaticDriftTolerance: 0.2,
        initialTrust: 55,
        initialEntropy: 35,
      });

      expect(rapidReport.points).toHaveLength(24);
      expect(rapidReport.summary.peakRawStress).toBeGreaterThan(rapidReport.summary.peakSmoothedStress);
      expect(rapidReport.summary.spikeSuppressionPct).toBeGreaterThan(15);
      expect(rapidReport.summary.clampedTurns).toBeGreaterThan(0);
      expect(rapidReport.summary.meanRecoveryDecayPerTurn).toBeGreaterThan(0);
      expect(rapidReport.summary.estimatedHalfLifeTurns).toBeGreaterThan(0);

      // Sustained high-entropy pressure from guarded baseline drives S_smooth < 0.32 into >=3-turn GUT lock & Sino-Lock shifts
      const sustainedReport = simulateMultiTurnHysteresisDecay({
        presetId: 'sustained_high_entropy',
        interTurnCadenceMs: 2200,
        somaticDriftTolerance: 0.25,
        initialTrust: 25,
        initialEntropy: 60,
      });
      expect(sustainedReport.summary.gutLockTurns).toBeGreaterThanOrEqual(3);
      expect(sustainedReport.transitions.length).toBeGreaterThan(0);

      // Relaxed cadence permits wider per-turn adjustment than 850ms rapid cadence
      const relaxedReport = simulateMultiTurnHysteresisDecay({
        presetId: 'rapid_adversarial_burst',
        interTurnCadenceMs: 4800,
        somaticDriftTolerance: 0.2,
        initialTrust: 55,
        initialEntropy: 35,
      });
      expect(relaxedReport.summary.peakSmoothedStress).toBeGreaterThan(
        rapidReport.summary.peakSmoothedStress
      );
    });
  });
});
