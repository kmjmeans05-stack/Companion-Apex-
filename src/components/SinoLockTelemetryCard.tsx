import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  Activity,
  ChevronDown,
  ChevronUp,
  Filter,
  Lock,
  PanelRightOpen,
  ShieldAlert,
  Flame,
} from 'lucide-react';
import { SINO_LOCK_CALIBRATION_MATRIX } from '../data/sinoLockCalibrationMatrix';
import { useGeneratorStore, mergeTraitGatingConfig } from '../store/generatorStore';
import { useProfile } from '../contexts/ProfileContext';
import { PreCommitInvariantService } from '../services/invariantVerifier';
import { simulateMultiTurnHysteresisDecay } from '../services/hysteresisDecaySimulator';
import { openHysteresisDrawerWithSinoHighlight } from '../utils/telemetryBus';

export type StressFilterMode = 'all' | 'normal' | 'elevated' | 'critical' | 'engine';

interface SinoLockTelemetryCardProps {
  compact?: boolean;
  defaultAccordionOpen?: boolean;
}

function resolveEntryStressWeight(triadNode: string): number {
  switch (triadNode) {
    case 'GUT':
      return 78;
    case 'FAILSAFE':
      return 72;
    case 'HEAD':
      return 48;
    case 'STRUCTURAL':
      return 44;
    case 'HEART':
    default:
      return 22;
  }
}

export function SinoLockTelemetryCard({
  compact = false,
  defaultAccordionOpen = false,
}: SinoLockTelemetryCardProps) {
  const prefersReducedMotion = useReducedMotion();
  const { options, rngOptions } = useGeneratorStore();
  const { profile, lastInvariantReport } = useProfile();

  const [stressFilter, setStressFilter] = useState<StressFilterMode>('all');
  const [isAccordionOpen, setIsAccordionOpen] = useState<boolean>(defaultAccordionOpen);

  const gating = useMemo(() => mergeTraitGatingConfig(rngOptions.traitGating), [rngOptions.traitGating]);
  const thermoCfg = gating.thermodynamics!;

  const liveThermo = useMemo(
    () => PreCommitInvariantService.computeThermodynamicStability(profile, 1),
    [
      profile,
      options.entropy,
      options.trust,
      options.engineMode,
      options.boundaryHardening,
      rngOptions.traitGating,
    ]
  );

  const activeNode = options.boundaryHardening
    ? liveThermo.triadNode
    : (lastInvariantReport?.triadNode ?? liveThermo.triadNode);
  const activeLock = options.boundaryHardening
    ? liveThermo.sinoLock
    : (lastInvariantReport?.sinoLock ?? liveThermo.sinoLock);
  const activeSSmooth = lastInvariantReport?.sSmooth ?? liveThermo.sSmooth;
  const activeEntropyPct = Math.round((lastInvariantReport?.proposedEntropy ?? liveThermo.entropyNorm) * 100);

  const decayReport = useMemo(
    () =>
      simulateMultiTurnHysteresisDecay({
        presetId: 'rapid_adversarial_burst',
        interTurnCadenceMs: 900,
        somaticDriftTolerance: gating.somaticDriftTolerance,
        initialTrust: options.trust ?? 50,
        initialEntropy: options.entropy ?? 60,
        turns: 16,
        recoveryDecayLambda: thermoCfg.recoveryDecayLambda,
        turnTaxLockTurns: thermoCfg.turnTaxLockTurns,
        turnTaxFrictionMultiplier: thermoCfg.turnTaxFrictionMultiplier,
      }),
    [
      gating.somaticDriftTolerance,
      options.trust,
      options.entropy,
      thermoCfg.recoveryDecayLambda,
      thermoCfg.turnTaxLockTurns,
      thermoCfg.turnTaxFrictionMultiplier,
    ]
  );

  const elevatedCutoff = thermoCfg.elevatedStressThreshold;
  const criticalCutoff = thermoCfg.criticalStressThreshold;

  const filteredDependencies = useMemo(() => {
    return SINO_LOCK_CALIBRATION_MATRIX.map((entry) => {
      const baseStress = resolveEntryStressWeight(entry.triadNode);
      const liveAdjustedStress = Math.min(
        99,
        Math.max(8, Math.round(baseStress * 0.65 + activeEntropyPct * 0.35))
      );
      return {
        entry,
        stressScore: liveAdjustedStress,
        isActiveNodeMatch: entry.triadNode === activeNode,
      };
    })
      .filter((item) => {
        if (stressFilter === 'normal') return item.stressScore < elevatedCutoff;
        if (stressFilter === 'elevated')
          return item.stressScore >= elevatedCutoff && item.stressScore < criticalCutoff;
        if (stressFilter === 'critical') return item.stressScore >= criticalCutoff;
        if (stressFilter === 'engine') {
          return item.isActiveNodeMatch || item.stressScore >= elevatedCutoff;
        }
        return true;
      })
      .slice(0, compact ? 6 : 9);
  }, [stressFilter, activeEntropyPct, elevatedCutoff, criticalCutoff, activeNode, compact]);

  const turnTaxLogRows = useMemo(
    () =>
      decayReport.points.filter(
        (pt) => pt.turnTaxRemaining > 0 || pt.spikeClamped || pt.stressDeltaPerTurn !== 0
      ),
    [decayReport.points]
  );

  const filterButtons: Array<{ id: StressFilterMode; label: string }> = [
    { id: 'all', label: 'All' },
    { id: 'normal', label: `< ${elevatedCutoff}%` },
    { id: 'elevated', label: `≥ ${elevatedCutoff}%` },
    { id: 'critical', label: `≥ ${criticalCutoff}%` },
    { id: 'engine', label: 'Active Node' },
  ];

  const handleOpenDeepDrawer = (e: React.MouseEvent) => {
    e.stopPropagation();
    openHysteresisDrawerWithSinoHighlight({
      highlightSinoDependencies: true,
      sinoLock: activeLock,
      triadNode: activeNode,
      source: 'Sino-Lock Telemetry Container',
    });
  };

  return (
    <motion.div
      whileHover={prefersReducedMotion ? undefined : { scale: 1.008 }}
      transition={
        prefersReducedMotion
          ? { duration: 0.1 }
          : { type: 'spring', stiffness: 420, damping: 26 }
      }
      className="rounded-xl border border-zinc-800 hover:border-emerald-500/40 bg-zinc-950/90 overflow-hidden transition-colors"
    >
      {/* Top Interactive Header: Click opens inline accordion, dedicated button toggles global drawer */}
      <div
        role="button"
        tabIndex={0}
        aria-expanded={isAccordionOpen}
        onClick={() => setIsAccordionOpen((prev) => !prev)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setIsAccordionOpen((prev) => !prev);
          }
        }}
        className="w-full px-4 py-3.5 bg-zinc-900/70 hover:bg-zinc-900 flex flex-wrap items-center justify-between gap-3 cursor-pointer select-none"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center shrink-0">
            <Lock size={15} className="text-emerald-400" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-mono font-bold text-zinc-100">
                Sino-Lock Dependency &amp; Thermodynamic Recovery Telemetry
              </span>
              <span className="text-[11px] font-mono tabular-nums text-emerald-400">
                · {activeLock} · S={activeSSmooth.toFixed(3)} · λ={thermoCfg.recoveryDecayLambda.toFixed(3)}
              </span>
            </div>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              Click container to expand recovery &amp; turn-tax logs, or open the deep Sino-Lock telemetry drawer.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleOpenDeepDrawer}
            className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-[11px] font-mono text-emerald-300 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <PanelRightOpen size={12} />
            <span>Deep Sino-Lock Drawer</span>
          </button>

          <span className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-[11px] font-mono text-zinc-300 whitespace-nowrap">
            <span>{isAccordionOpen ? 'Hide Logs' : 'Recovery Logs'}</span>
            {isAccordionOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </span>
        </div>
      </div>

      {/* Interactive Stress-Threshold Dependency Filter Bar */}
      <div className="px-4 py-3 border-t border-zinc-800/80 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[11px] font-mono text-zinc-400">
            <Filter size={12} className="text-emerald-400" />
            <span>Stress-Threshold Filter:</span>
          </div>

          <div className="flex flex-wrap items-center gap-1 bg-zinc-900/90 border border-zinc-800 rounded-lg p-0.5">
            {filterButtons.map((btn) => {
              const isSelected = stressFilter === btn.id;
              return (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => setStressFilter(btn.id)}
                  className={`px-2 py-1 rounded-md text-[10px] font-mono transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                    isSelected
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-semibold'
                      : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                  }`}
                >
                  {btn.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Isolated Active Sino-Lock Dependencies Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 font-mono tabular-nums">
          {filteredDependencies.length === 0 ? (
            <div className="col-span-full py-3 px-3 rounded-lg bg-zinc-900/50 border border-zinc-800 text-[11px] text-zinc-500 text-center">
              No Sino-Lock dependencies fall inside the selected stress threshold bucket.
            </div>
          ) : (
            filteredDependencies.map(({ entry, stressScore, isActiveNodeMatch }) => {
              const isCritical = stressScore >= criticalCutoff;
              const isElevated = stressScore >= elevatedCutoff && !isCritical;
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() =>
                    openHysteresisDrawerWithSinoHighlight({
                      highlightSinoDependencies: true,
                      sinoLock: `${entry.hanzi}/${entry.pinyin}`,
                      triadNode: entry.triadNode,
                      source: `Stress Filter (${stressScore}%)`,
                    })
                  }
                  className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                    isActiveNodeMatch
                      ? 'bg-emerald-950/20 border-emerald-500/45 hover:border-emerald-400'
                      : isCritical
                        ? 'bg-rose-950/15 border-rose-500/35 hover:border-rose-400/60'
                        : isElevated
                          ? 'bg-amber-950/10 border-amber-500/30 hover:border-amber-400/55'
                          : 'bg-zinc-900/60 border-zinc-800 hover:border-zinc-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-zinc-100 truncate">
                      {entry.hanzi} <span className="text-zinc-400 font-normal">({entry.pinyin})</span>
                    </span>
                    <span
                      className={`text-[10px] font-bold ${
                        isCritical
                          ? 'text-rose-400'
                          : isElevated
                            ? 'text-amber-400'
                            : 'text-emerald-400'
                      }`}
                    >
                      {stressScore}%
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-zinc-400 mt-1">
                    <span>{entry.triadNode}</span>
                    <span className="truncate max-w-[140px] text-zinc-500">{entry.category}</span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Inline Accordion: Granular Thermodynamic Recovery Metrics & Turn-Tax Logs */}
      <AnimatePresence initial={false}>
        {isAccordionOpen && (
          <motion.div
            key="recovery-accordion-body"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, height: 'auto' }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
            transition={
              prefersReducedMotion
                ? { duration: 0.1 }
                : { type: 'spring', stiffness: 380, damping: 30 }
            }
            className="overflow-hidden border-t border-zinc-800 bg-zinc-900/40"
          >
            <div className="p-4 space-y-4">
              {/* Recovery Metrics Summary Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 font-mono tabular-nums">
                <div className="p-2.5 rounded-lg bg-zinc-950 border border-zinc-800">
                  <div className="text-[10px] text-zinc-400 flex items-center gap-1">
                    <Activity size={10} className="text-cyan-400" />
                    Recovery Half-Life
                  </div>
                  <div className="text-sm font-bold text-cyan-300 mt-0.5">
                    {decayReport.summary.estimatedHalfLifeTurns}t{' '}
                    <span className="text-[10px] text-zinc-500">(λ={decayReport.summary.effectiveDecayLambda.toFixed(3)})</span>
                  </div>
                </div>

                <div className="p-2.5 rounded-lg bg-zinc-950 border border-zinc-800">
                  <div className="text-[10px] text-zinc-400 flex items-center gap-1">
                    <Flame size={10} className="text-emerald-400" />
                    Spike Suppression
                  </div>
                  <div className="text-sm font-bold text-emerald-400 mt-0.5">
                    {decayReport.summary.spikeSuppressionPct}%{' '}
                    <span className="text-[10px] text-zinc-500">({decayReport.summary.clampedTurns}t clamped)</span>
                  </div>
                </div>

                <div className="p-2.5 rounded-lg bg-zinc-950 border border-zinc-800">
                  <div className="text-[10px] text-zinc-400 flex items-center gap-1">
                    <ShieldAlert size={10} className="text-rose-400" />
                    Turn-Tax Lock
                  </div>
                  <div className="text-sm font-bold text-rose-300 mt-0.5">
                    {decayReport.summary.turnTaxLockTurns}t{' '}
                    <span className="text-[10px] text-zinc-500">(×{decayReport.summary.turnTaxFrictionMultiplier.toFixed(2)})</span>
                  </div>
                </div>

                <div className="p-2.5 rounded-lg bg-zinc-950 border border-zinc-800">
                  <div className="text-[10px] text-zinc-400">Cumulative Turn-Tax</div>
                  <div className="text-sm font-bold text-amber-300 mt-0.5">
                    {decayReport.summary.cumulativeTurnTaxCost.toFixed(3)}{' '}
                    <span className="text-[10px] text-zinc-500">({decayReport.summary.gutLockTurns}t GUT)</span>
                  </div>
                </div>
              </div>

              {/* Granular Turn-Tax & Thermodynamic Recovery Logs Table */}
              <div className="rounded-lg border border-zinc-800 bg-zinc-950 overflow-hidden">
                <div className="px-3 py-2 border-b border-zinc-800 flex items-center justify-between text-[10px] font-mono text-zinc-400">
                  <span className="uppercase tracking-wider">Granular Thermodynamic Recovery &amp; Turn-Tax Log</span>
                  <span className="tabular-nums text-emerald-400">{turnTaxLogRows.length} Logged Turns</span>
                </div>
                <div className="max-h-44 overflow-y-auto">
                  <table className="w-full text-left text-[11px] font-mono tabular-nums border-collapse">
                    <thead className="sticky top-0 bg-zinc-900/95 text-zinc-400 border-b border-zinc-800">
                      <tr>
                        <th className="py-1.5 px-2.5">Turn</th>
                        <th className="py-1.5 px-2">Stress (Raw→Sm)</th>
                        <th className="py-1.5 px-2 text-right">Δ/t</th>
                        <th className="py-1.5 px-2 text-right">S_MOD</th>
                        <th className="py-1.5 px-2 text-right">Tax Lock</th>
                        <th className="py-1.5 px-2.5">Node / Anchor</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-900">
                      {turnTaxLogRows.slice(0, 12).map((pt) => (
                        <tr key={pt.turn} className="hover:bg-zinc-900/60">
                          <td className="py-1.5 px-2.5 text-zinc-400">T{pt.turn}</td>
                          <td className="py-1.5 px-2 text-zinc-200">
                            {pt.rawTargetStress}→<span className="text-emerald-300">{pt.smoothedStress}</span>
                          </td>
                          <td
                            className={`py-1.5 px-2 text-right ${
                              pt.stressDeltaPerTurn > 0
                                ? 'text-rose-400'
                                : pt.stressDeltaPerTurn < 0
                                  ? 'text-emerald-400'
                                  : 'text-zinc-500'
                            }`}
                          >
                            {pt.stressDeltaPerTurn > 0 ? `+${pt.stressDeltaPerTurn}` : pt.stressDeltaPerTurn}
                          </td>
                          <td className="py-1.5 px-2 text-right text-cyan-300">{pt.sMod.toFixed(3)}</td>
                          <td className="py-1.5 px-2 text-right">
                            {pt.turnTaxRemaining > 0 ? (
                              <span className="text-rose-400 font-semibold">
                                {pt.turnTaxRemaining}t (-{pt.turnTaxCost.toFixed(2)})
                              </span>
                            ) : (
                              <span className="text-zinc-600">0t</span>
                            )}
                          </td>
                          <td className="py-1.5 px-2.5 text-zinc-300 truncate max-w-[140px]">
                            {pt.hanziAnchor} · {pt.triadNode}
                            {pt.spikeClamped ? ' [CLAMP]' : ''}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
