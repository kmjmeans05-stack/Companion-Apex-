import React from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { Sliders, RotateCcw, Sigma, Shield, Flame, Layers } from 'lucide-react';
import {
  useGeneratorStore,
  mergeTraitGatingConfig,
  TraitCategoryKey,
  TraitGatingModuleToggles,
  TraitGatingSourceMode,
} from '../store/generatorStore';
import {
  getMathBaselineByVersion,
  SUPPORTED_MATH_BASELINE_VERSIONS,
  type MathBaselineVersion,
} from '../constants/mathBaselines';

const CATEGORY_KEYS: TraitCategoryKey[] = [
  'Personality',
  'Quirk',
  'Flaw',
  'Skill',
  'Background',
  'Motivation',
  'Fear',
];

const RARITY_KEYS: Array<{ key: 'common' | 'rare' | 'epic' | 'legendary'; label: string; accent: string }> = [
  { key: 'common', label: 'Common', accent: 'text-zinc-300' },
  { key: 'rare', label: 'Rare', accent: 'text-cyan-400' },
  { key: 'epic', label: 'Epic', accent: 'text-purple-400' },
  { key: 'legendary', label: 'Legendary', accent: 'text-amber-400' },
];

export function CustomTraitGatingPanel() {
  const prefersReducedMotion = useReducedMotion();
  const {
    rngOptions,
    traitGateManifest,
    updateTraitGating,
    updateTraitGatingWeight,
    toggleTraitGatingModule,
    resetTraitGatingDefaults,
    setMathBaselineVersion,
    applyHardcodedRngBaseline,
  } = useGeneratorStore();

  const activeBaseline = getMathBaselineByVersion(rngOptions.baselineVersion);
  const gating = mergeTraitGatingConfig(rngOptions.traitGating);
  const modules = gating.modules!;
  const thermo = gating.thermodynamics!;
  const rarityWeights = gating.rarityWeights!;
  const categoryWeights = gating.categoryWeights!;
  const secondaryThresholds = gating.secondaryBulkheadThresholds!;
  const gatingSourceMode: TraitGatingSourceMode =
    gating.gatingSourceMode ?? gating.deterministicGatingMode ?? 'deterministic_custom';
  const isBaselineMode = gatingSourceMode === 'hardcoded_baseline';

  const springTransition = prefersReducedMotion
    ? { duration: 0.1 }
    : { type: 'spring' as const, stiffness: 420, damping: 28, mass: 0.85 };

  const renderSpringToggle = (
    checked: boolean,
    onToggle: () => void,
    label: string
  ) => (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onToggle}
      className={`relative w-11 h-6 rounded-full border transition-colors cursor-pointer shrink-0 ${
        checked
          ? 'bg-emerald-500/25 border-emerald-500/60'
          : 'bg-zinc-900 border-zinc-700'
      }`}
    >
      <motion.span
        layout
        transition={
          prefersReducedMotion
            ? { duration: 0.08 }
            : { type: 'spring', stiffness: 520, damping: 28 }
        }
        className={`absolute top-0.5 w-4 h-4 rounded-full ${
          checked ? 'left-6 bg-emerald-400' : 'left-0.5 bg-zinc-400'
        }`}
      />
    </button>
  );

  const moduleCards: Array<{
    key: keyof TraitGatingModuleToggles;
    title: string;
    subtitle: string;
    icon: React.ReactNode;
  }> = [
    {
      key: 'enableWeightCoefficients',
      title: 'Fine-Grained Weight Coefficients',
      subtitle: 'Custom rarity curves, 7-category multipliers, and somatic/psychological directive split.',
      icon: <Layers size={14} className="text-emerald-400" />,
    },
    {
      key: 'enableSigmoidCalibration',
      title: 'Sigmoid & Anomaly Calibration',
      subtitle: 'Explicit midpoint, slope override, variance noise floor, and rare anomaly cutoffs.',
      icon: <Sigma size={14} className="text-cyan-400" />,
    },
    {
      key: 'enableThermodynamicRecovery',
      title: 'Thermodynamic Recovery & Stress Cutoffs',
      subtitle: 'Exponential recovery λ, Schmitt bulkhead boundaries, and baseline friction constants.',
      icon: <Flame size={14} className="text-amber-400" />,
    },
    {
      key: 'enableTurnTaxLock',
      title: 'Asymmetric Turn-Tax Recovery Lock',
      subtitle: 'Configure minimum GUT recovery lock turns and relational friction multiplier.',
      icon: <Shield size={14} className="text-rose-400" />,
    },
  ];

  const halfLifePreview = (Math.LN2 / Math.max(0.005, thermo.recoveryDecayLambda)).toFixed(1);

  return (
    <div className="space-y-4">
      {/* Master Trait Gating Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-zinc-950 border border-zinc-800">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center shrink-0">
            <Sliders size={16} className="text-emerald-400" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-mono font-bold text-zinc-100 uppercase tracking-wide">
                Custom-Tailored Trait Gating Engine
              </span>
              <span className="text-[11px] font-mono tabular-nums text-emerald-400">
                · Floor {gating.mathematicalThreshold.toFixed(2)} · σ={gating.somaticDriftTolerance.toFixed(2)} · λ={thermo.recoveryDecayLambda.toFixed(3)}
              </span>
            </div>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              All mathematical gating weights and recovery constants below bind directly to the Zustand engine store and TraitGateManifest.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div
            role="group"
            aria-label="Immutable mathematical baseline version"
            className="inline-flex items-center rounded-lg bg-zinc-900 p-0.5 border border-zinc-800"
          >
            {SUPPORTED_MATH_BASELINE_VERSIONS.map((ver: MathBaselineVersion) => {
              const selected = activeBaseline.version === ver;
              const shortLabel = ver.replace('apex-baseline-', '');
              return (
                <button
                  key={ver}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setMathBaselineVersion(ver)}
                  className={`px-2 py-1 rounded-md text-[11px] font-mono transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    selected
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                  }`}
                >
                  {shortLabel}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => applyHardcodedRngBaseline(activeBaseline.version)}
            className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[11px] font-mono text-zinc-300 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Load Baseline
          </button>
          <button
            type="button"
            onClick={resetTraitGatingDefaults}
            className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[11px] font-mono text-zinc-300 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <RotateCcw size={12} />
            Reset Custom
          </button>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono text-zinc-400">
              {gating.enabled ? 'ACTIVE' : 'BYPASSED'}
            </span>
            {renderSpringToggle(
              gating.enabled,
              () => updateTraitGating({ enabled: !gating.enabled }),
              'Enable custom trait gating engine'
            )}
          </div>
        </div>
      </div>

      {/* Engine Parameter Source Selector: Hardcoded Baseline vs Custom Trait Gating */}
      <div className="p-3.5 rounded-xl bg-zinc-950/90 border border-zinc-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[11px] font-mono font-semibold text-zinc-200 uppercase tracking-wide">
            Parameter Source Mode · {activeBaseline.label}
          </div>
          <div className="text-[11px] font-mono tabular-nums text-zinc-400 mt-0.5">
            {isBaselineMode
              ? `Immutable Baseline (${activeBaseline.version}) · ${activeBaseline.algorithm} · k=${activeBaseline.sigmoidKValue.toFixed(1)} · S=${activeBaseline.sValue.toFixed(2)} · λ=${activeBaseline.traitGating.thermodynamics.recoveryDecayLambda.toFixed(3)}`
              : gatingSourceMode === 'deterministic_custom'
                ? `Deterministic Custom active · ε_max=${(gating.customNoiseFloor ?? 0.05).toFixed(2)} · custom rarity/category weights`
                : `Stochastic Hybrid active · σ₀=${(gating.baseVarianceNoise ?? 0.2).toFixed(2)} · custom weights + Gaussian drift`}
          </div>
        </div>
        <div
          role="group"
          aria-label="Trait gating parameter source mode"
          className="inline-flex items-center rounded-lg bg-zinc-900 p-1 border border-zinc-800 shrink-0"
        >
          {(
            [
              { id: 'hardcoded_baseline', label: 'Hardcoded Baseline' },
              { id: 'deterministic_custom', label: 'Deterministic Custom' },
              { id: 'stochastic_hybrid', label: 'Stochastic Hybrid' },
            ] as Array<{ id: TraitGatingSourceMode; label: string }>
          ).map((mode) => {
            const active = gatingSourceMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => updateTraitGating({ gatingSourceMode: mode.id })}
                className={`px-2.5 py-1.5 rounded-md text-[11px] font-mono transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                }`}
              >
                {mode.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Prerequisite / Exclusion / Dependency Rule Toggles */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-3 rounded-lg bg-zinc-950/80 border border-zinc-800 flex items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-mono text-zinc-200 font-semibold">Enforce Prerequisites</div>
            <div className="text-[10px] text-zinc-500">Auto-resolve parent trait chains</div>
          </div>
          {renderSpringToggle(
            gating.enforcePrerequisites,
            () => updateTraitGating({ enforcePrerequisites: !gating.enforcePrerequisites }),
            'Toggle enforce prerequisites'
          )}
        </div>
        <div className="p-3 rounded-lg bg-zinc-950/80 border border-zinc-800 flex items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-mono text-zinc-200 font-semibold">Enforce Exclusions</div>
            <div className="text-[10px] text-zinc-500">Block mutually exclusive paradoxes</div>
          </div>
          {renderSpringToggle(
            gating.enforceExclusions,
            () => updateTraitGating({ enforceExclusions: !gating.enforceExclusions }),
            'Toggle enforce exclusions'
          )}
        </div>
        <div className="p-3 rounded-lg bg-zinc-950/80 border border-zinc-800 flex items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-mono text-zinc-200 font-semibold">Stress Filter Link</div>
            <div className="text-[10px] text-zinc-500">Sync cutoffs with Sino-Lock filter</div>
          </div>
          {renderSpringToggle(
            modules.enableStressDependencyFilter,
            () => toggleTraitGatingModule('enableStressDependencyFilter'),
            'Toggle stress dependency filter sync'
          )}
        </div>
      </div>

      {/* Spring-Animated Custom Trait Gating Modules */}
      <div className="space-y-3">
        {moduleCards.map((mod) => {
          const isEnabled = Boolean(modules[mod.key]);
          return (
            <motion.div
              key={mod.key}
              layout
              transition={springTransition}
              className={`rounded-xl border overflow-hidden transition-colors ${
                isEnabled
                  ? 'bg-zinc-950/90 border-emerald-500/35'
                  : 'bg-zinc-950/40 border-zinc-800/80'
              }`}
            >
              <div className="px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  {mod.icon}
                  <div className="min-w-0">
                    <div className="text-xs font-mono font-semibold text-zinc-100">
                      {mod.title}
                    </div>
                    <div className="text-[11px] text-zinc-500 truncate">{mod.subtitle}</div>
                  </div>
                </div>
                {renderSpringToggle(
                  isEnabled,
                  () => toggleTraitGatingModule(mod.key),
                  `Toggle ${mod.title}`
                )}
              </div>

              <AnimatePresence initial={false}>
                {isEnabled && (
                  <motion.div
                    key={`${mod.key}-body`}
                    initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0, y: -6 }}
                    animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, height: 'auto', y: 0 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0, y: -6 }}
                    transition={springTransition}
                    className="overflow-hidden border-t border-zinc-800/80"
                  >
                    <div className="p-4 space-y-4">
                      {mod.key === 'enableWeightCoefficients' && (
                        <>
                          {/* Rarity Curve Weight Coefficients */}
                          <div>
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-[11px] font-mono text-zinc-400 uppercase tracking-wider">
                                Rarity Probability Weight Coefficients
                              </span>
                              <span className="text-[10px] font-mono tabular-nums text-emerald-400">
                                Manifest: C {(traitGateManifest.probabilityCurves.common * 100).toFixed(0)}% · R{' '}
                                {(traitGateManifest.probabilityCurves.rare * 100).toFixed(0)}% · E{' '}
                                {(traitGateManifest.probabilityCurves.epic * 100).toFixed(0)}% · L{' '}
                                {(traitGateManifest.probabilityCurves.legendary * 100).toFixed(0)}%
                              </span>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                              {RARITY_KEYS.map((item) => (
                                <div key={item.key} className="p-2.5 rounded-lg bg-zinc-900/70 border border-zinc-800">
                                  <div className="flex justify-between text-[11px] font-mono tabular-nums mb-1.5">
                                    <span className={item.accent}>{item.label}</span>
                                    <span className="text-zinc-200">{rarityWeights[item.key].toFixed(2)}</span>
                                  </div>
                                  <input
                                    type="range"
                                    min={0.01}
                                    max={1.0}
                                    step={0.01}
                                    value={rarityWeights[item.key]}
                                    onChange={(e) =>
                                      updateTraitGatingWeight('rarity', item.key, parseFloat(e.target.value))
                                    }
                                    className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-emerald-500"
                                  />
                                </div>
                              ))}
                            </div>
                          </div>

                          {/* Category Weight Coefficients */}
                          <div>
                            <div className="text-[11px] font-mono text-zinc-400 uppercase tracking-wider mb-2">
                              Category Weight Multipliers (0.10× – 3.00×)
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                              {CATEGORY_KEYS.map((cat) => (
                                <div key={cat} className="p-2.5 rounded-lg bg-zinc-900/60 border border-zinc-800/90">
                                  <div className="flex justify-between text-[11px] font-mono tabular-nums mb-1">
                                    <span className="text-zinc-300">{cat}</span>
                                    <span className="text-emerald-400">{categoryWeights[cat].toFixed(2)}×</span>
                                  </div>
                                  <input
                                    type="range"
                                    min={0.1}
                                    max={3.0}
                                    step={0.05}
                                    value={categoryWeights[cat]}
                                    onChange={(e) =>
                                      updateTraitGatingWeight('category', cat, parseFloat(e.target.value))
                                    }
                                    className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-emerald-500"
                                  />
                                </div>
                              ))}
                            </div>
                          </div>

                          {/* Somatic vs Psychological Directive Split & Preferred Boost */}
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-zinc-800/70">
                            <div>
                              <div className="flex justify-between text-[11px] font-mono tabular-nums mb-1.5">
                                <span className="text-zinc-400">
                                  Somatic / Psychological Directive Split
                                </span>
                                <span className="text-emerald-400">
                                  {Math.round(gating.physicalDirectiveWeight * 100)}% Phys /{' '}
                                  {Math.round(gating.psychologicalDirectiveWeight * 100)}% Psych
                                </span>
                              </div>
                              <input
                                type="range"
                                min={0.05}
                                max={0.95}
                                step={0.05}
                                value={gating.physicalDirectiveWeight}
                                onChange={(e) =>
                                  updateTraitGatingWeight(
                                    'directive',
                                    'physicalDirectiveWeight',
                                    parseFloat(e.target.value)
                                  )
                                }
                                className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-emerald-500"
                              />
                            </div>

                            <div>
                              <div className="flex justify-between text-[11px] font-mono tabular-nums mb-1.5">
                                <span className="text-zinc-400">Preferred Archetype Trait Boost</span>
                                <span className="text-cyan-400">
                                  {(gating.preferredTraitBoost ?? 1.65).toFixed(2)}×
                                </span>
                              </div>
                              <input
                                type="range"
                                min={1.0}
                                max={3.0}
                                step={0.05}
                                value={gating.preferredTraitBoost ?? 1.65}
                                onChange={(e) =>
                                  updateTraitGatingWeight(
                                    'directive',
                                    'preferredTraitBoost',
                                    parseFloat(e.target.value)
                                  )
                                }
                                className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-cyan-500"
                              />
                            </div>
                          </div>
                        </>
                      )}

                      {mod.key === 'enableSigmoidCalibration' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                          <div className="p-2.5 rounded-lg bg-zinc-900/60 border border-zinc-800">
                            <div className="flex justify-between text-[11px] font-mono tabular-nums mb-1.5">
                              <span className="text-zinc-400">Mathematical Floor</span>
                              <span className="text-emerald-400">{gating.mathematicalThreshold.toFixed(2)}</span>
                            </div>
                            <input
                              type="range"
                              min={0.35}
                              max={0.98}
                              step={0.01}
                              value={gating.mathematicalThreshold}
                              onChange={(e) =>
                                updateTraitGating({ mathematicalThreshold: parseFloat(e.target.value) })
                              }
                              className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-emerald-500"
                            />
                          </div>

                          <div className="p-2.5 rounded-lg bg-zinc-900/60 border border-zinc-800">
                            <div className="flex justify-between text-[11px] font-mono tabular-nums mb-1.5">
                              <span className="text-zinc-400">Sigmoid Slope (k)</span>
                              <span className="text-cyan-400">{(gating.sigmoidSlopeOverride ?? 8.0).toFixed(1)}</span>
                            </div>
                            <input
                              type="range"
                              min={1.0}
                              max={16.0}
                              step={0.5}
                              value={gating.sigmoidSlopeOverride ?? 8.0}
                              onChange={(e) =>
                                updateTraitGating({ sigmoidSlopeOverride: parseFloat(e.target.value) })
                              }
                              className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-cyan-500"
                            />
                          </div>

                          <div className="p-2.5 rounded-lg bg-zinc-900/60 border border-zinc-800">
                            <div className="flex justify-between text-[11px] font-mono tabular-nums mb-1.5">
                              <span className="text-zinc-400">Sigmoid Midpoint (x₀)</span>
                              <span className="text-cyan-400">{(gating.sigmoidMidpoint ?? 0.5).toFixed(2)}</span>
                            </div>
                            <input
                              type="range"
                              min={0.2}
                              max={0.8}
                              step={0.01}
                              value={gating.sigmoidMidpoint ?? 0.5}
                              onChange={(e) =>
                                updateTraitGating({ sigmoidMidpoint: parseFloat(e.target.value) })
                              }
                              className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-cyan-500"
                            />
                          </div>

                          <div className="p-2.5 rounded-lg bg-zinc-900/60 border border-zinc-800">
                            <div className="flex justify-between text-[11px] font-mono tabular-nums mb-1.5">
                              <span className="text-zinc-400">Base Variance Noise (σ₀)</span>
                              <span className="text-emerald-400">{(gating.baseVarianceNoise ?? 0.2).toFixed(2)}</span>
                            </div>
                            <input
                              type="range"
                              min={0.02}
                              max={0.6}
                              step={0.01}
                              value={gating.baseVarianceNoise ?? 0.2}
                              onChange={(e) =>
                                updateTraitGating({ baseVarianceNoise: parseFloat(e.target.value) })
                              }
                              className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-emerald-500"
                            />
                          </div>

                          <div className="p-2.5 rounded-lg bg-zinc-900/60 border border-zinc-800">
                            <div className="flex justify-between text-[11px] font-mono tabular-nums mb-1.5">
                              <span className="text-zinc-400">Anomaly Trigger Cutoff</span>
                              <span className="text-amber-400">{(gating.anomalyTriggerCutoff ?? 0.9).toFixed(2)}</span>
                            </div>
                            <input
                              type="range"
                              min={0.6}
                              max={0.99}
                              step={0.01}
                              value={gating.anomalyTriggerCutoff ?? 0.9}
                              onChange={(e) =>
                                updateTraitGating({ anomalyTriggerCutoff: parseFloat(e.target.value) })
                              }
                              className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-amber-500"
                            />
                          </div>

                          <div className="p-2.5 rounded-lg bg-zinc-900/60 border border-zinc-800">
                            <div className="flex justify-between text-[11px] font-mono tabular-nums mb-1.5">
                              <span className="text-zinc-400">Anomaly Preserve Rate</span>
                              <span className="text-amber-400">{((gating.anomalyPreserveRate ?? 0.05) * 100).toFixed(0)}%</span>
                            </div>
                            <input
                              type="range"
                              min={0.0}
                              max={0.25}
                              step={0.01}
                              value={gating.anomalyPreserveRate ?? 0.05}
                              onChange={(e) =>
                                updateTraitGating({ anomalyPreserveRate: parseFloat(e.target.value) })
                              }
                              className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-amber-500"
                            />
                          </div>
                          <div className="p-2.5 rounded-lg bg-zinc-900/60 border border-zinc-800">
                            <div className="flex justify-between text-[11px] font-mono tabular-nums mb-1.5">
                              <span className="text-zinc-400">Custom Noise Floor (ε_max)</span>
                              <span className="text-emerald-400">{(gating.customNoiseFloor ?? 0.05).toFixed(2)}</span>
                            </div>
                            <input
                              type="range"
                              min={0.0}
                              max={0.25}
                              step={0.01}
                              value={gating.customNoiseFloor ?? 0.05}
                              onChange={(e) =>
                                updateTraitGating({ customNoiseFloor: parseFloat(e.target.value) })
                              }
                              className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-emerald-500"
                            />
                          </div>
                        </div>
                      )}

                      {mod.key === 'enableThermodynamicRecovery' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                          <div className="p-2.5 rounded-lg bg-zinc-900/60 border border-zinc-800">
                            <div className="flex justify-between text-[11px] font-mono tabular-nums mb-1.5">
                              <span className="text-zinc-400">Recovery Decay λ</span>
                              <span className="text-cyan-400">
                                {thermo.recoveryDecayLambda.toFixed(3)} (t½≈{halfLifePreview}t)
                              </span>
                            </div>
                            <input
                              type="range"
                              min={0.005}
                              max={0.15}
                              step={0.005}
                              value={thermo.recoveryDecayLambda}
                              onChange={(e) =>
                                updateTraitGating({
                                  thermodynamics: {
                                    ...thermo,
                                    recoveryDecayLambda: parseFloat(e.target.value),
                                  },
                                })
                              }
                              className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-cyan-500"
                            />
                          </div>

                          <div className="p-2.5 rounded-lg bg-zinc-900/60 border border-zinc-800">
                            <div className="flex justify-between text-[11px] font-mono tabular-nums mb-1.5">
                              <span className="text-zinc-400">Elevated Stress Cutoff</span>
                              <span className="text-amber-400">{thermo.elevatedStressThreshold}%</span>
                            </div>
                            <input
                              type="range"
                              min={15}
                              max={70}
                              step={1}
                              value={thermo.elevatedStressThreshold}
                              onChange={(e) =>
                                updateTraitGating({
                                  thermodynamics: {
                                    ...thermo,
                                    elevatedStressThreshold: parseInt(e.target.value, 10),
                                  },
                                })
                              }
                              className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-amber-500"
                            />
                          </div>

                          <div className="p-2.5 rounded-lg bg-zinc-900/60 border border-zinc-800">
                            <div className="flex justify-between text-[11px] font-mono tabular-nums mb-1.5">
                              <span className="text-zinc-400">Critical Stress Cutoff</span>
                              <span className="text-rose-400">{thermo.criticalStressThreshold}%</span>
                            </div>
                            <input
                              type="range"
                              min={45}
                              max={95}
                              step={1}
                              value={thermo.criticalStressThreshold}
                              onChange={(e) =>
                                updateTraitGating({
                                  thermodynamics: {
                                    ...thermo,
                                    criticalStressThreshold: parseInt(e.target.value, 10),
                                  },
                                })
                              }
                              className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-rose-500"
                            />
                          </div>

                          <div className="p-2.5 rounded-lg bg-zinc-900/60 border border-zinc-800">
                            <div className="flex justify-between text-[11px] font-mono tabular-nums mb-1.5">
                              <span className="text-zinc-400">GUT Lock Cutoff (S)</span>
                              <span className="text-rose-300">{thermo.gutLockStabilityCutoff.toFixed(2)}</span>
                            </div>
                            <input
                              type="range"
                              min={0.15}
                              max={0.5}
                              step={0.01}
                              value={thermo.gutLockStabilityCutoff}
                              onChange={(e) =>
                                updateTraitGating({
                                  thermodynamics: {
                                    ...thermo,
                                    gutLockStabilityCutoff: parseFloat(e.target.value),
                                  },
                                })
                              }
                              className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-rose-500"
                            />
                          </div>

                          <div className="p-2.5 rounded-lg bg-zinc-900/60 border border-zinc-800">
                            <div className="flex justify-between text-[11px] font-mono tabular-nums mb-1.5">
                              <span className="text-zinc-400">HEART Flow Cutoff (S)</span>
                              <span className="text-emerald-400">{thermo.heartFlowStabilityCutoff.toFixed(2)}</span>
                            </div>
                            <input
                              type="range"
                              min={0.55}
                              max={0.92}
                              step={0.01}
                              value={thermo.heartFlowStabilityCutoff}
                              onChange={(e) =>
                                updateTraitGating({
                                  thermodynamics: {
                                    ...thermo,
                                    heartFlowStabilityCutoff: parseFloat(e.target.value),
                                  },
                                })
                              }
                              className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-emerald-500"
                            />
                          </div>

                          <div className="p-2.5 rounded-lg bg-zinc-900/60 border border-zinc-800">
                            <div className="flex justify-between text-[11px] font-mono tabular-nums mb-1.5">
                              <span className="text-zinc-400">Baseline Dynamic Friction</span>
                              <span className="text-zinc-200">{thermo.dynamicFrictionBaseline.toFixed(2)}</span>
                            </div>
                            <input
                              type="range"
                              min={0.01}
                              max={0.6}
                              step={0.01}
                              value={thermo.dynamicFrictionBaseline}
                              onChange={(e) =>
                                updateTraitGating({
                                  thermodynamics: {
                                    ...thermo,
                                    dynamicFrictionBaseline: parseFloat(e.target.value),
                                  },
                                })
                              }
                              className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-emerald-500"
                            />
                          </div>
                          <div className="p-2.5 rounded-lg bg-zinc-900/60 border border-zinc-800">
                            <div className="flex justify-between text-[11px] font-mono tabular-nums mb-1.5">
                              <span className="text-zinc-400">Structural Drift Cutoff</span>
                              <span className="text-cyan-400">{secondaryThresholds.structuralDriftCutoff.toFixed(2)}</span>
                            </div>
                            <input
                              type="range"
                              min={0.05}
                              max={0.6}
                              step={0.01}
                              value={secondaryThresholds.structuralDriftCutoff}
                              onChange={(e) =>
                                updateTraitGating({
                                  secondaryBulkheadThresholds: {
                                    ...secondaryThresholds,
                                    structuralDriftCutoff: parseFloat(e.target.value),
                                  },
                                })
                              }
                              className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-cyan-500"
                            />
                          </div>

                          <div className="p-2.5 rounded-lg bg-zinc-900/60 border border-zinc-800">
                            <div className="flex justify-between text-[11px] font-mono tabular-nums mb-1.5">
                              <span className="text-zinc-400">Failsafe Drift Cutoff</span>
                              <span className="text-rose-400">{secondaryThresholds.failsafeDriftCutoff.toFixed(2)}</span>
                            </div>
                            <input
                              type="range"
                              min={0.1}
                              max={0.75}
                              step={0.01}
                              value={secondaryThresholds.failsafeDriftCutoff}
                              onChange={(e) =>
                                updateTraitGating({
                                  secondaryBulkheadThresholds: {
                                    ...secondaryThresholds,
                                    failsafeDriftCutoff: parseFloat(e.target.value),
                                  },
                                })
                              }
                              className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-rose-500"
                            />
                          </div>
                        </div>
                      )}

                      {mod.key === 'enableTurnTaxLock' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div className="p-2.5 rounded-lg bg-zinc-900/60 border border-zinc-800">
                            <div className="flex justify-between text-[11px] font-mono tabular-nums mb-1.5">
                              <span className="text-zinc-400">GUT Recovery Lock Duration</span>
                              <span className="text-rose-400">{thermo.turnTaxLockTurns} Turns</span>
                            </div>
                            <input
                              type="range"
                              min={1}
                              max={8}
                              step={1}
                              value={thermo.turnTaxLockTurns}
                              onChange={(e) =>
                                updateTraitGating({
                                  thermodynamics: {
                                    ...thermo,
                                    turnTaxLockTurns: parseInt(e.target.value, 10),
                                  },
                                })
                              }
                              className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-rose-500"
                            />
                          </div>

                          <div className="p-2.5 rounded-lg bg-zinc-900/60 border border-zinc-800">
                            <div className="flex justify-between text-[11px] font-mono tabular-nums mb-1.5">
                              <span className="text-zinc-400">Turn-Tax Friction Multiplier</span>
                              <span className="text-amber-400">{thermo.turnTaxFrictionMultiplier.toFixed(2)}×</span>
                            </div>
                            <input
                              type="range"
                              min={0.3}
                              max={1.5}
                              step={0.05}
                              value={thermo.turnTaxFrictionMultiplier}
                              onChange={(e) =>
                                updateTraitGating({
                                  thermodynamics: {
                                    ...thermo,
                                    turnTaxFrictionMultiplier: parseFloat(e.target.value),
                                  },
                                })
                              }
                              className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-amber-500"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
