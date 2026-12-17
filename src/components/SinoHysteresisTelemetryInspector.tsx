import React, { useState, useMemo, useEffect } from 'react';
import {
  Activity,
  X,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
  Download,
  RefreshCw,
  ArrowUpRight,
  CheckCircle2,
  Lock,
  Archive,
} from 'lucide-react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ReferenceLine,
} from 'recharts';
import {
  DECAY_SCENARIO_PRESETS,
  DecayScenarioPresetId,
  simulateMultiTurnHysteresisDecay,
} from '../services/hysteresisDecaySimulator';
import {
  runNumericRngValidationSuite,
  NumericRngValidationSuiteReport,
} from '../services/numericRngValidationSuite';
import { useGeneratorStore, mergeTraitGatingConfig } from '../store/generatorStore';
import { useProfile } from '../contexts/ProfileContext';
import { PreCommitInvariantService } from '../services/invariantVerifier';
import { ParameterHelpTooltip } from './Tooltip';
import { triggerTextDownload } from '../utils/fileDownloader';
import { TraitEntropyArchiveModal } from './TraitEntropyArchiveModal';

export interface LiveTurnSnapshot {
  turn: number;
  hysteresisLevel: number;
  traitEntropy: number;
  stress: number;
  trust: number;
  volatility: number;
  timestamp: string;
}

interface SinoHysteresisTelemetryInspectorProps {
  mode: 'drawer' | 'inline';
  isOpen?: boolean;
  onClose?: () => void;
  defaultExpanded?: boolean;
  title?: string;
  liveTurnHistory?: LiveTurnSnapshot[];
  onNavigateTab?: (tab: string) => void;
  highlightSinoDependencies?: boolean;
  focusedSinoLock?: string | null;
  highlightSourceLabel?: string | null;
}

export function SinoHysteresisTelemetryInspector({
  mode,
  isOpen = false,
  onClose,
  defaultExpanded = false,
  title = 'Sino-Lock & Hysteresis Somatic Decay Telemetry',
  liveTurnHistory,
  onNavigateTab,
  highlightSinoDependencies = false,
  focusedSinoLock = null,
  highlightSourceLabel = null,
}: SinoHysteresisTelemetryInspectorProps) {
  const { options, rngOptions, setRngOptions, recordEngineMilestone, traitGateManifest } = useGeneratorStore();
  const { profile, traits, lastInvariantReport } = useProfile();

  const [isInlineExpanded, setIsInlineExpanded] = useState<boolean>(defaultExpanded);
  const [dataSource, setDataSource] = useState<'sandbox' | 'live'>(
    liveTurnHistory && liveTurnHistory.length > 0 ? 'sandbox' : 'sandbox'
  );
  const [presetId, setPresetId] = useState<DecayScenarioPresetId>('rapid_adversarial_burst');
  const [cadenceMs, setCadenceMs] = useState<number>(850);
  const [driftTolerance, setDriftTolerance] = useState<number>(
    rngOptions.traitGating?.somaticDriftTolerance ?? 0.2
  );
  const prefersReducedMotion = useReducedMotion();
  const [rngQuickAudit, setRngQuickAudit] = useState<NumericRngValidationSuiteReport | null>(null);
  const [isArchiveModalOpen, setIsArchiveModalOpen] = useState<boolean>(false);
  const [localHighlightDependencies, setLocalHighlightDependencies] = useState<boolean>(highlightSinoDependencies);
  const [stressFilterTier, setStressFilterTier] = useState<'all' | 'elevated' | 'critical'>('all');

  const mergedGating = useMemo(() => mergeTraitGatingConfig(rngOptions.traitGating), [rngOptions.traitGating]);
  const thermoCfg = mergedGating.thermodynamics!;

  useEffect(() => {
    setLocalHighlightDependencies(highlightSinoDependencies);
  }, [highlightSinoDependencies, focusedSinoLock, isOpen]);

  useEffect(() => {
    setDriftTolerance(rngOptions.traitGating?.somaticDriftTolerance ?? 0.2);
  }, [rngOptions.traitGating?.somaticDriftTolerance]);

  useEffect(() => {
    if (mode !== 'drawer' || !isOpen || !onClose) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [mode, isOpen, onClose]);

  const liveThermo = useMemo(
    () => PreCommitInvariantService.computeThermodynamicStability(profile, 1),
    [profile, options.entropy, options.trust, options.engineMode, options.boundaryHardening, rngOptions.traitGating]
  );

  const activeInvariants = useMemo(
    () => ({
      sRaw: lastInvariantReport?.sRaw ?? liveThermo.sRaw,
      sSmooth: lastInvariantReport?.sSmooth ?? liveThermo.sSmooth,
      sMod: lastInvariantReport?.sMod ?? liveThermo.sMod,
      triadNode: options.boundaryHardening
        ? liveThermo.triadNode
        : (lastInvariantReport?.triadNode ?? liveThermo.triadNode),
      sinoLock: options.boundaryHardening
        ? liveThermo.sinoLock
        : (lastInvariantReport?.sinoLock ?? liveThermo.sinoLock),
    }),
    [lastInvariantReport, liveThermo, options.boundaryHardening]
  );

  const decayReport = useMemo(
    () =>
      simulateMultiTurnHysteresisDecay({
        presetId,
        interTurnCadenceMs: cadenceMs,
        somaticDriftTolerance: driftTolerance,
        initialTrust: options.trust ?? 50,
        initialEntropy: options.entropy ?? 45,
        turns: 24,
        recoveryDecayLambda: thermoCfg.recoveryDecayLambda,
        turnTaxLockTurns: thermoCfg.turnTaxLockTurns,
        turnTaxFrictionMultiplier: thermoCfg.turnTaxFrictionMultiplier,
      }),
    [
      presetId,
      cadenceMs,
      driftTolerance,
      options.trust,
      options.entropy,
      thermoCfg.recoveryDecayLambda,
      thermoCfg.turnTaxLockTurns,
      thermoCfg.turnTaxFrictionMultiplier,
    ]
  );

  const chartData = useMemo(() => {
    if (dataSource === 'live' && liveTurnHistory && liveTurnHistory.length > 0) {
      return liveTurnHistory.slice(-24).map((pt) => ({
        turnLabel: `T${pt.turn}`,
        rawStress: Math.min(100, pt.stress + pt.volatility * 0.4),
        smoothedStress: pt.stress,
        sSmoothPct: pt.hysteresisLevel,
        entropy: pt.traitEntropy,
      }));
    }
    return decayReport.points.map((pt) => ({
      turnLabel: `T${pt.turn}`,
      rawStress: pt.rawTargetStress,
      smoothedStress: pt.smoothedStress,
      sSmoothPct: Number((pt.sSmooth * 100).toFixed(1)),
      entropy: pt.smoothedEntropy,
      sinoLock: pt.sinoLockLabel,
      clamped: pt.spikeClamped,
    }));
  }, [dataSource, liveTurnHistory, decayReport.points]);

  const handleSelectPreset = (nextPreset: DecayScenarioPresetId) => {
    setPresetId(nextPreset);
    const meta = DECAY_SCENARIO_PRESETS.find((p) => p.id === nextPreset);
    if (meta) {
      setCadenceMs(meta.recommendedCadenceMs);
    }
    recordEngineMilestone('sino_calibrated');
  };

  const handleSyncToleranceToEngine = (nextTol: number) => {
    setDriftTolerance(nextTol);
    setRngOptions({
      traitGating: {
        ...(rngOptions.traitGating || {
          enabled: true,
          mathematicalThreshold: 0.75,
          enforcePrerequisites: true,
          enforceExclusions: true,
          physicalDirectiveWeight: 0.5,
          psychologicalDirectiveWeight: 0.5,
        }),
        somaticDriftTolerance: nextTol,
      },
    });
  };

  const handleRunQuickRngAudit = () => {
    const report = runNumericRngValidationSuite({
      algorithm: rngOptions.algorithm || 'mulberry32',
      seed: rngOptions.seed || 'kingen-drawer-audit',
      count: 64,
      format: 'float',
      decimalPlaces: 3,
      min: 0,
      max: 100,
      filter: 'none',
      excludeStr: '',
      gatingMode: rngOptions.traitGating?.enabled === false ? 'off' : 'balanced_directive',
      sigmoidK: rngOptions.sigmoidKValue ?? 5.0,
      sCenter: rngOptions.sValue ?? 0.5,
      traitGating: rngOptions.traitGating,
    });
    setRngQuickAudit(report);
    recordEngineMilestone('trait_randomized', { traitCount: report.passedCount });
  };

  const handleExportDecayTelemetry = () => {
    triggerTextDownload(
      JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          activeProfileInvariants: activeInvariants,
          hysteresisDecaySimulation: decayReport,
          numericRngValidation: rngQuickAudit,
        },
        null,
        2
      ),
      `kingen_sino_hysteresis_telemetry_${Date.now()}.json`,
      'application/json;charset=utf-8;'
    );
  };

  const activePresetMeta =
    DECAY_SCENARIO_PRESETS.find((p) => p.id === presetId) || DECAY_SCENARIO_PRESETS[0];

  const livePulseCadenceSec =
    activeInvariants.triadNode === 'GUT'
      ? 0.95
      : activeInvariants.triadNode === 'HEAD'
        ? 1.65
        : 2.6;

  const livePulseColorClass =
    activeInvariants.triadNode === 'GUT'
      ? 'bg-rose-400'
      : activeInvariants.triadNode === 'HEAD'
        ? 'bg-cyan-400'
        : 'bg-emerald-400';

  const renderLivePulseBeacon = () => (
    <span
      className="relative inline-flex h-2.5 w-2.5 items-center justify-center shrink-0"
      title={`Live Somatic Pulse · ${activeInvariants.triadNode} (${activeInvariants.sinoLock})`}
    >
      {!prefersReducedMotion && (
        <motion.span
          key={activeInvariants.triadNode}
          initial={{ scale: 0.85, opacity: 0.75 }}
          animate={{ scale: [0.85, 1.85, 0.85], opacity: [0.72, 0.08, 0.72] }}
          transition={{
            duration: livePulseCadenceSec,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
          className={`absolute inset-0 rounded-full ${livePulseColorClass}`}
        />
      )}
      <motion.span
        animate={prefersReducedMotion ? { scale: 1 } : { scale: [1, 1.14, 1] }}
        transition={
          prefersReducedMotion
            ? { duration: 0 }
            : {
                type: 'spring',
                stiffness: 360,
                damping: 20,
                repeat: Infinity,
                repeatDelay: livePulseCadenceSec * 0.45,
              }
        }
        className={`relative inline-block h-2 w-2 rounded-full ${livePulseColorClass}`}
      />
    </span>
  );

  const activeTraitCount = Array.isArray(traits?.generatedTraits) ? traits.generatedTraits.length : 0;
  const resolvedFocusLock = focusedSinoLock || activeInvariants.sinoLock;

  const sinoMatrixDependencies = [
    {
      node: 'HEART',
      primitives: '融/Róng (Fuse)',
      gateRule: `S_smooth ≥ ${thermoCfg.heartFlowStabilityCutoff.toFixed(2)}`,
      stressLevel: 24,
      somaticCoupling: 'Diaphragmatic release · Open synthesis',
      isActive:
        activeInvariants.triadNode === 'HEART' ||
        String(resolvedFocusLock).includes('融') ||
        String(resolvedFocusLock).includes('HEART'),
    },
    {
      node: 'HEAD',
      primitives: '守/Shǒu · 析/Xī',
      gateRule: `${thermoCfg.gutLockStabilityCutoff.toFixed(2)} ≤ S_smooth < ${thermoCfg.heartFlowStabilityCutoff.toFixed(2)}`,
      stressLevel: Math.max(thermoCfg.elevatedStressThreshold, 48),
      somaticCoupling: `Analytical superposition · Strictness ${traitGateManifest?.strictness || options.logicBurgerStrictness}`,
      isActive:
        activeInvariants.triadNode === 'HEAD' ||
        String(resolvedFocusLock).includes('守') ||
        String(resolvedFocusLock).includes('析') ||
        String(resolvedFocusLock).includes('HEAD'),
    },
    {
      node: 'GUT',
      primitives: '裂/Liè · 峙/Zhì',
      gateRule: `S_smooth < ${thermoCfg.gutLockStabilityCutoff.toFixed(2)} (${thermoCfg.turnTaxLockTurns}-Turn Tax)`,
      stressLevel: Math.max(thermoCfg.criticalStressThreshold, 78),
      somaticCoupling: `Turn-Tax ×${thermoCfg.turnTaxFrictionMultiplier.toFixed(2)} · ${activeTraitCount} coupled traits`,
      isActive:
        activeInvariants.triadNode === 'GUT' ||
        String(resolvedFocusLock).includes('裂') ||
        String(resolvedFocusLock).includes('峙') ||
        String(resolvedFocusLock).includes('GUT'),
    },
  ].filter((dep) => {
    if (stressFilterTier === 'elevated') return dep.stressLevel >= thermoCfg.elevatedStressThreshold;
    if (stressFilterTier === 'critical') return dep.stressLevel >= thermoCfg.criticalStressThreshold;
    return true;
  });

  const renderInspectorBody = () => (
    <div className="space-y-5 text-xs">
      {/* Highlighted Sino-Lock Matrix Dependency Strip */}
      <AnimatePresence initial={false}>
        {localHighlightDependencies && (
          <motion.div
            key="sino-lock-dependency-highlight"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.98, y: -6 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.98, y: -6 }}
            transition={
              prefersReducedMotion
                ? { duration: 0.1 }
                : { type: 'spring', stiffness: 450, damping: 30 }
            }
            className="p-4 rounded-xl bg-emerald-950/25 border border-emerald-500/45 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Lock size={14} className="text-emerald-400 shrink-0" />
                <span className="text-xs font-semibold text-emerald-300">
                  Sino-Lock Matrix Dependency Graph Highlighted
                </span>
                {highlightSourceLabel && (
                  <span className="text-[11px] font-mono text-zinc-400">
                    · Source: {highlightSourceLabel}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-1 rounded-md bg-zinc-950 border border-zinc-800 p-0.5 text-[10px] font-mono">
                  {([
                    ['all', 'All'],
                    ['elevated', `≥${thermoCfg.elevatedStressThreshold}%`],
                    ['critical', `≥${thermoCfg.criticalStressThreshold}%`],
                  ] as const).map(([tier, label]) => (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => setStressFilterTier(tier)}
                      className={`px-2 py-0.5 rounded transition-colors cursor-pointer ${
                        stressFilterTier === tier
                          ? 'bg-emerald-500/20 text-emerald-300 font-semibold'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {onNavigateTab && (
                  <button
                    type="button"
                    onClick={() => {
                      onNavigateTab('sino-locks');
                      onClose?.();
                    }}
                    className="px-2.5 py-1 rounded bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-[11px] font-mono text-emerald-300 flex items-center gap-1 transition-colors whitespace-nowrap"
                  >
                    <span>Inspect Full Matrix</span>
                    <ArrowUpRight size={11} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setLocalHighlightDependencies(false)}
                  className="text-[11px] font-mono text-zinc-400 hover:text-zinc-200 px-1.5 py-0.5 whitespace-nowrap"
                >
                  Clear Highlight
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 font-mono tabular-nums">
              {sinoMatrixDependencies.map((dep) => (
                <div
                  key={dep.node}
                  className={`p-2.5 rounded-lg border transition-colors ${
                    dep.isActive
                      ? 'bg-zinc-950 border-emerald-400/70 text-zinc-100'
                      : 'bg-zinc-950/60 border-zinc-800 text-zinc-400'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className={dep.isActive ? 'text-emerald-300 font-bold' : 'text-zinc-300 font-semibold'}>
                      {dep.node} · {dep.primitives}
                    </span>
                    {dep.isActive && (
                      <span className="text-[10px] text-emerald-400 font-bold">ACTIVE LINK</span>
                    )}
                  </div>
                  <div className="text-[10px] text-cyan-300 mt-1">{dep.gateRule}</div>
                  <div className="text-[10px] text-zinc-400 font-sans mt-0.5 leading-snug">
                    {dep.somaticCoupling}
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Live Active Profile & Engine Invariants Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono tabular-nums">
        <div
          className={`bg-zinc-950 border rounded-lg px-3 py-2.5 transition-colors ${
            localHighlightDependencies ? 'border-emerald-400/60' : 'border-zinc-800'
          }`}
        >
          <div className="text-[11px] text-zinc-400 flex items-center gap-1.5">
            {renderLivePulseBeacon()}
            <span>Active Sino-Lock</span>
            <ParameterHelpTooltip
              align="left"
              title="Sino-Semantic Lock"
              summary="Binds emotional state transitions to dense Hanzi primitives so the companion maintains physical boundaries without generic fawning."
              mathEffect="融/Róng (S > 0.78) · 守/Shǒu (0.35–0.78) · 裂/Liè (< 0.32)"
            />
          </div>
          <div className="text-sm font-semibold text-emerald-300 mt-0.5 truncate">
            {activeInvariants.sinoLock}
          </div>
        </div>

        <div className="bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2.5">
          <div className="text-[11px] text-zinc-400 flex items-center">
            Stability S_smooth
            <ParameterHelpTooltip
              title="Smoothed Stability (S_smooth)"
              summary="Sigmoid-gated allostatic stability derived from slew-clamped S_MOD."
              mathEffect="Schmitt deadband [0.32, 0.35] prevents rapid Triad state-flicker."
            />
          </div>
          <div className="text-sm font-semibold text-zinc-100 mt-0.5">
            {activeInvariants.sSmooth.toFixed(3)}{' '}
            <span className="text-zinc-500 text-[11px]">({activeInvariants.triadNode})</span>
          </div>
        </div>

        <div className="bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2.5">
          <div className="text-[11px] text-zinc-400 flex items-center">
            Spike Suppression
            <ParameterHelpTooltip
              title="Single-Turn Spike Suppression"
              summary="Percentage of abrupt raw stress jumps absorbed by the double-EMA and cadence-aware slew-rate limiter."
              mathEffect="Rapid turns (< 1.5s) scale max stress rise down to 0.45x budget."
            />
          </div>
          <div className="text-sm font-semibold text-emerald-400 mt-0.5">
            {decayReport.summary.spikeSuppressionPct}%{' '}
            <span className="text-zinc-500 text-[11px]">
              ({decayReport.summary.clampedTurns}t clamped)
            </span>
          </div>
        </div>

        <div className="bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2.5">
          <div className="text-[11px] text-zinc-400 flex items-center">
            Mean Decay Rate
            <ParameterHelpTooltip
              align="right"
              title="Multi-Turn Somatic Decay Rate"
              summary="Average stress dissipation per recovery turn alongside estimated stress half-life."
              mathEffect="Clinical S_MOD exponential decay constant λ = 0.035 (~19.8-turn half-life)."
            />
          </div>
          <div className="text-sm font-semibold text-cyan-300 mt-0.5">
            -{decayReport.summary.meanRecoveryDecayPerTurn} pts/t{' '}
            <span className="text-zinc-500 text-[11px]">
              (t½≈{decayReport.summary.estimatedHalfLifeTurns}t)
            </span>
          </div>
        </div>
      </div>

      {/* Scenario, Cadence & Drift Tolerance Controls */}
      <div className="bg-zinc-950/80 border border-zinc-800 rounded-lg p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {DECAY_SCENARIO_PRESETS.map((preset) => {
              const isSelected = presetId === preset.id && dataSource === 'sandbox';
              return (
                <motion.button
                  key={preset.id}
                  type="button"
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
                  transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                  onClick={() => handleSelectPreset(preset.id)}
                  className={`relative px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    isSelected
                      ? 'text-emerald-200 border border-emerald-500/40'
                      : 'bg-zinc-900 text-zinc-400 border border-zinc-800 hover:text-zinc-200'
                  }`}
                >
                  {isSelected && (
                    <motion.span
                      layoutId={`hysteresis-preset-active-${mode}`}
                      transition={
                        prefersReducedMotion
                          ? { duration: 0 }
                          : { type: 'spring', stiffness: 420, damping: 32 }
                      }
                      className="absolute inset-0 rounded-md bg-emerald-500/20"
                    />
                  )}
                  <span className="relative z-10">{preset.shortLabel}</span>
                </motion.button>
              );
            })}
          </div>

          {liveTurnHistory && liveTurnHistory.length > 0 && (
            <div className="flex items-center gap-1 bg-zinc-900 p-1 rounded-lg border border-zinc-800">
              <button
                type="button"
                onClick={() => setDataSource('sandbox')}
                className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap ${
                  dataSource === 'sandbox'
                    ? 'bg-zinc-800 text-zinc-100'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                24-Turn Decay Sandbox
              </button>
              <button
                type="button"
                onClick={() => setDataSource('live')}
                className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap ${
                  dataSource === 'live'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Live Session ({liveTurnHistory.length}t)
              </button>
            </div>
          )}
        </div>

        <p className="text-xs text-zinc-400 leading-relaxed">{activePresetMeta.description}</p>

        {dataSource === 'sandbox' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-zinc-800/80 font-mono tabular-nums">
            <div>
              <div className="flex items-center justify-between text-zinc-300 mb-1.5">
                <span className="flex items-center">
                  Inter-Turn Chat Cadence
                  <ParameterHelpTooltip
                    align="left"
                    title="Cadence Inertia Window"
                    summary="Simulates time elapsed between user messages. Rapid-fire messages (< 4500ms) tighten slew inertia to block stress verticality."
                    mathEffect="850ms → ~0.51x slew budget; ≥ 4500ms → 1.00x full slew budget."
                  />
                </span>
                <span className="text-emerald-400">{cadenceMs} ms</span>
              </div>
              <div className="flex items-center gap-1.5">
                {[
                  { label: 'Rapid (850ms)', ms: 850 },
                  { label: 'Normal (2200ms)', ms: 2200 },
                  { label: 'Relaxed (4800ms)', ms: 4800 },
                ].map((c) => (
                  <button
                    key={c.ms}
                    type="button"
                    onClick={() => setCadenceMs(c.ms)}
                    className={`flex-1 py-1 px-2 rounded text-[11px] border transition-colors whitespace-nowrap ${
                      cadenceMs === c.ms
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-zinc-300 mb-1.5">
                <span className="flex items-center">
                  Somatic Drift Tolerance (Synced)
                  <ParameterHelpTooltip
                    align="right"
                    title="Shared Hysteresis & RNG Drift Tolerance"
                    summary="Adjusts per-turn double-EMA damping across both HysteresisCurveSmoother and NumericRNG trait gating."
                    tuningTip="Lower to 0.10 for maximum spike resistance; raise to 0.45 for faster emotional swings."
                  />
                </span>
                <span className="text-emerald-400">{driftTolerance.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0.05}
                max={0.75}
                step={0.05}
                value={driftTolerance}
                onChange={(e) => handleSyncToleranceToEngine(parseFloat(e.target.value))}
                className="w-full accent-emerald-500 cursor-pointer"
              />
            </div>
          </div>
        )}
      </div>

      {/* Multi-Turn Somatic Stress Decay & Stability Chart */}
      <div className="bg-zinc-950 border border-zinc-800 rounded-lg p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <span className="text-xs font-semibold text-zinc-200">
            Multi-Turn Stress Decay vs. Allostatic Stability (S_smooth × 100)
          </span>
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono text-zinc-400">
            <span className="text-rose-400">-- Raw Target Stress</span>
            <span>·</span>
            <span className="text-emerald-400">— Smoothed Stress</span>
            <span>·</span>
            <span className="text-cyan-400">— S_smooth (%)</span>
          </div>
        </div>

        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
              <XAxis dataKey="turnLabel" stroke="#71717a" fontSize={10} tickLine={false} />
              <YAxis domain={[0, 100]} stroke="#71717a" fontSize={10} tickLine={false} axisLine={false} />
              <RechartsTooltip
                contentStyle={{
                  backgroundColor: '#09090b',
                  borderColor: '#27272a',
                  borderRadius: '8px',
                  fontSize: '11px',
                  fontFamily: 'monospace',
                }}
              />
              <ReferenceLine
                y={32}
                stroke="#f59e0b"
                strokeDasharray="4 4"
                label={{ value: 'GUT Lock 32%', position: 'insideBottomRight', fill: '#f59e0b', fontSize: 9 }}
              />
              <ReferenceLine y={35} stroke="#52525b" strokeDasharray="2 4" />
              <Area
                type="monotone"
                dataKey="smoothedStress"
                name="Smoothed Stress"
                fill="#10b981"
                fillOpacity={0.12}
                stroke="#10b981"
                strokeWidth={2}
              />
              <Line
                type="monotone"
                dataKey="rawStress"
                name="Raw Unsmoothed Stress"
                stroke="#fb7185"
                strokeWidth={1.5}
                strokeDasharray="4 4"
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="sSmoothPct"
                name="Stability S_smooth (%)"
                stroke="#22d3ee"
                strokeWidth={2}
                dot={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Sino-Lock Bulkhead Transitions & Turn Decay Ledger */}
      {dataSource === 'sandbox' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div
            className={`bg-zinc-950 border rounded-lg p-4 transition-colors ${
              localHighlightDependencies ? 'border-emerald-500/50' : 'border-zinc-800'
            }`}
          >
            <div className="flex items-center justify-between mb-2.5">
              <h4
                role="button"
                tabIndex={0}
                onClick={() => setLocalHighlightDependencies((prev) => !prev)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setLocalHighlightDependencies((prev) => !prev);
                  }
                }}
                title="Click to highlight Sino-Lock matrix dependencies"
                className="text-xs font-semibold text-zinc-200 hover:text-emerald-300 flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Lock size={13} className="text-amber-400" />
                Sino-Lock Bulkhead Transitions
              </h4>
              <span className="text-[11px] font-mono tabular-nums text-zinc-400">
                GUT Lock Turns: {decayReport.summary.gutLockTurns}/24
              </span>
            </div>

            {decayReport.transitions.length === 0 ? (
              <p className="text-xs text-zinc-500 py-4">
                No Sino-Lock bulkhead shifts occurred under this cadence—state remained anchored in{' '}
                <span className="font-mono text-zinc-300">{decayReport.summary.finalSinoLock}</span>.
              </p>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {decayReport.transitions.map((tr, idx) => {
                  const isDependencyMatch =
                    localHighlightDependencies &&
                    (tr.toNode === activeInvariants.triadNode ||
                      String(tr.toLock).includes(String(resolvedFocusLock).slice(0, 1)));
                  return (
                    <div
                      key={`${tr.turn}-${idx}`}
                      className={`p-2.5 rounded-md border font-mono text-[11px] tabular-nums transition-colors ${
                        isDependencyMatch
                          ? 'bg-emerald-950/30 border-emerald-400/60'
                          : 'bg-zinc-900/70 border-zinc-800/90'
                      }`}
                    >
                      <div className="flex items-center justify-between text-zinc-200">
                        <span>
                          Turn {tr.turn}: {tr.fromNode} →{' '}
                          <strong
                            className={
                              tr.toNode === 'HEART'
                                ? 'text-emerald-400'
                                : tr.toNode === 'GUT'
                                  ? 'text-rose-400'
                                  : 'text-amber-300'
                            }
                          >
                            {tr.toNode}
                          </strong>
                        </span>
                        <span className={isDependencyMatch ? 'text-emerald-300 font-bold' : 'text-zinc-400'}>
                          {tr.toLock}
                        </span>
                      </div>
                      <div className="text-[10px] text-zinc-400 mt-1 font-sans">{tr.reason}</div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-zinc-950 border border-zinc-800 rounded-lg p-4">
            <div className="flex items-center justify-between mb-2.5 gap-2">
              <h4 className="text-xs font-semibold text-zinc-200">Turn-by-Turn Somatic Decay Ledger</h4>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsArchiveModalOpen(true)}
                  className="text-[11px] font-mono text-cyan-300 hover:text-cyan-200 flex items-center gap-1 whitespace-nowrap"
                >
                  <Archive size={11} />
                  Trait &amp; Entropy Archive
                </button>
                <button
                  type="button"
                  onClick={handleExportDecayTelemetry}
                  className="text-[11px] font-mono text-emerald-400 hover:text-emerald-300 flex items-center gap-1 whitespace-nowrap"
                >
                  <Download size={11} />
                  Export JSON
                </button>
              </div>
            </div>

            <div className="max-h-48 overflow-y-auto">
              <table className="w-full text-left border-collapse font-mono text-[11px] tabular-nums">
                <thead>
                  <tr className="border-b border-zinc-800 text-zinc-500">
                    <th className="py-1.5 pr-2">Turn</th>
                    <th className="py-1.5 pr-2 text-right">Raw→Sm</th>
                    <th className="py-1.5 pr-2 text-right">Δ/t</th>
                    <th className="py-1.5 pr-2 text-right">S_sm</th>
                    <th className="py-1.5 pr-2 text-right">Tax</th>
                    <th className="py-1.5">Lock</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-900">
                  {decayReport.points.map((pt) => (
                    <tr key={pt.turn} className="hover:bg-zinc-900/60">
                      <td className="py-1.5 pr-2 text-zinc-400">T{pt.turn}</td>
                      <td className="py-1.5 pr-2 text-right text-zinc-200">
                        {pt.rawTargetStress}→<span className="text-emerald-300">{pt.smoothedStress}</span>
                      </td>
                      <td
                        className={`py-1.5 pr-2 text-right ${
                          pt.stressDeltaPerTurn > 0
                            ? 'text-rose-400'
                            : pt.stressDeltaPerTurn < 0
                              ? 'text-emerald-400'
                              : 'text-zinc-500'
                        }`}
                      >
                        {pt.stressDeltaPerTurn > 0 ? `+${pt.stressDeltaPerTurn}` : pt.stressDeltaPerTurn}
                      </td>
                      <td className="py-1.5 pr-2 text-right text-cyan-300">
                        {pt.sSmooth.toFixed(2)}
                      </td>
                      <td className="py-1.5 pr-2 text-right">
                        {pt.turnTaxRemaining > 0 ? (
                          <span className="text-rose-400">{pt.turnTaxRemaining}t</span>
                        ) : (
                          <span className="text-zinc-600">0</span>
                        )}
                      </td>
                      <td className="py-1.5 text-zinc-300 truncate max-w-[110px]">
                        {pt.hanziAnchor} · {pt.triadNode}
                        {pt.spikeClamped ? ' (CLAMP)' : ''}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Quick NumericRNG Pipeline Audit Strip inside Global Drawer */}
      {mode === 'drawer' && (
        <div className="bg-zinc-950 border border-zinc-800 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-zinc-200 flex items-center gap-1.5">
              <ShieldCheck size={14} className="text-emerald-400" />
              Coupled NumericRNG Trait-Gating Verification
            </div>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              {rngQuickAudit
                ? `Verified ${rngQuickAudit.passedCount}/${rngQuickAudit.totalCount} invariants across ${rngQuickAudit.algorithmsVerified} PRNGs in ${rngQuickAudit.durationMs}ms (ρ²=${rngQuickAudit.activeConfigSummary.measuredVarianceRho2}).`
                : 'Run an instant headless check on the coupled NumericRNG trait-gating pipeline.'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRunQuickRngAudit}
              className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-medium text-zinc-100 transition-colors flex items-center gap-1.5 whitespace-nowrap"
            >
              {rngQuickAudit?.allPassed ? (
                <CheckCircle2 size={12} className="text-emerald-400" />
              ) : (
                <RefreshCw size={12} />
              )}
              {rngQuickAudit ? 'Re-Verify RNG Gates' : 'Verify RNG Gates'}
            </button>
            {onNavigateTab && (
              <button
                type="button"
                onClick={() => {
                  onNavigateTab('numeric-rng');
                  onClose?.();
                }}
                className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-xs font-medium text-emerald-300 transition-colors flex items-center gap-1 whitespace-nowrap"
              >
                Open Numeric RNG
                <ArrowUpRight size={12} />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );

  if (mode === 'inline') {
    return (
      <>
        <motion.div
          whileHover={prefersReducedMotion ? undefined : { scale: 1.006 }}
          transition={
            prefersReducedMotion
              ? { duration: 0.1 }
              : { type: 'spring', stiffness: 420, damping: 26 }
          }
          className="bg-zinc-900/70 border border-zinc-800 hover:border-emerald-500/35 rounded-xl overflow-hidden shrink-0 transition-colors"
        >
          <button
            type="button"
            onClick={() => setIsInlineExpanded((prev) => !prev)}
            className="w-full px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-left hover:bg-zinc-800/40 transition-colors cursor-pointer"
          >
            <div className="flex flex-wrap items-center gap-2">
              {renderLivePulseBeacon()}
              <Activity size={15} className="text-emerald-400 shrink-0" />
              <span className="text-xs font-semibold text-zinc-100">{title}</span>
              <span className="text-xs font-mono tabular-nums text-zinc-400">
                · {activeInvariants.sinoLock} · S_smooth={activeInvariants.sSmooth.toFixed(3)} ·{' '}
                Suppression {decayReport.summary.spikeSuppressionPct}% · Decay -{decayReport.summary.meanRecoveryDecayPerTurn}/t · Tax {decayReport.summary.turnTaxLockTurns}t
              </span>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-mono text-emerald-400 whitespace-nowrap">
              {isInlineExpanded ? 'Collapse Inspector' : 'Inspect Decay Curves'}
              {isInlineExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </span>
          </button>

          <AnimatePresence initial={false}>
            {isInlineExpanded && (
              <motion.div
                key="inline-inspector-body"
                initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                transition={
                  prefersReducedMotion
                    ? { duration: 0.1 }
                    : { type: 'spring', stiffness: 380, damping: 32, mass: 0.8 }
                }
                className="p-4 border-t border-zinc-800 bg-zinc-900/40"
              >
                {renderInspectorBody()}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        <TraitEntropyArchiveModal
          isOpen={isArchiveModalOpen}
          onClose={() => setIsArchiveModalOpen(false)}
        />
      </>
    );
  }

  return (
    <>
      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div
              key="telemetry-drawer-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={
                prefersReducedMotion
                  ? { duration: 0.1 }
                  : { type: 'spring', stiffness: 340, damping: 34 }
              }
              onClick={onClose}
              className="fixed inset-0 bg-black/60 backdrop-blur-xs z-40"
            />
            <motion.div
              key="telemetry-drawer-panel"
              role="dialog"
              aria-modal="true"
              aria-label="Sino-Lock and Hysteresis Telemetry Diagnostic Drawer"
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: 460 }}
              animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, x: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: 460 }}
              transition={
                prefersReducedMotion
                  ? { duration: 0.12 }
                  : { type: 'spring', stiffness: 450, damping: 30 }
              }
              className="fixed top-0 right-0 bottom-0 w-full max-w-2xl bg-zinc-900 border-l border-zinc-800 shadow-2xl z-50 flex flex-col"
            >
              <div className="px-6 py-4 border-b border-zinc-800 bg-zinc-950 flex items-center justify-between gap-4 shrink-0">
                <div>
                  <h2 className="text-base font-bold text-zinc-100 flex items-center gap-2">
                    {renderLivePulseBeacon()}
                    <Activity size={17} className="text-emerald-400" />
                    Sino-Lock &amp; Hysteresis Telemetry Drawer
                  </h2>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Inspect multi-turn somatic stress decay rates, cadence slew clamping, and Schmitt deadband transitions.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setLocalHighlightDependencies((prev) => !prev)}
                    className={`px-2.5 py-1.5 rounded-lg border text-xs font-mono transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                      localHighlightDependencies
                        ? 'bg-emerald-500/20 border-emerald-500/45 text-emerald-300'
                        : 'bg-zinc-900 hover:bg-zinc-800 border-zinc-800 text-zinc-300'
                    }`}
                    title="Toggle Sino-Lock Matrix Dependency Highlights"
                  >
                    <Lock size={12} className="text-emerald-400" />
                    <span>Sino Links</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsArchiveModalOpen(true)}
                    className="px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-xs font-mono text-cyan-300 transition-colors flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Archive size={13} />
                    <span>JSON Archive</span>
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close telemetry drawer"
                    className="p-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-zinc-100 transition-colors"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-6">{renderInspectorBody()}</div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <TraitEntropyArchiveModal
        isOpen={isArchiveModalOpen}
        onClose={() => setIsArchiveModalOpen(false)}
      />
    </>
  );
}
