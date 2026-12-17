import React, { useState, useMemo } from 'react';
import { motion } from 'motion/react';
import { useEvolutionStore } from '../store/evolutionStore';
import { useGeneratorStore } from '../store/generatorStore';
import { useProfile } from '../contexts/ProfileContext';
import {
  ShieldAlert,
  Dna,
  Activity,
  Sliders,
  RefreshCw,
  Upload,
  CheckCircle2,
  RotateCcw,
  ArrowRight,
} from 'lucide-react';
import { Tooltip } from './Tooltip';

export interface TraitCentrifugeProps {
  onNavigateTab?: (tab: string) => void;
}

export const TraitCentrifuge: React.FC<TraitCentrifugeProps> = ({ onNavigateTab }) => {
  const {
    activeMatrix,
    recessiveBuffer,
    varianceNoise,
    generation,
    divergence,
    tDiv,
    gLen,
    genFraction,
    setVarianceNoise,
    seedFromCompanionTraits,
    runCentrifugeCycle,
    executeSelectedTurnover,
    clearEvolutionMatrix,
  } = useEvolutionStore();

  const { traits, setTraits, profile, handleSetProfile } = useProfile();
  const { rngOptions, setRngOptions, recordEngineMilestone } = useGeneratorStore();
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const gating = rngOptions.traitGating || {
    physicalDirectiveWeight: 0.5,
    psychologicalDirectiveWeight: 0.5,
    enabled: true,
    mathematicalThreshold: 0.75,
    enforcePrerequisites: true,
    enforceExclusions: true,
    somaticDriftTolerance: 0.2,
  };

  const fMax = useMemo(() => {
    const denom = Math.max(1, gLen * genFraction);
    return Number(((tDiv * divergence) / denom).toFixed(3));
  }, [tDiv, divergence, gLen, genFraction]);

  const showNotice = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(null), 3500);
  };

  const updateGatingField = (
    field: 'physicalDirectiveWeight' | 'psychologicalDirectiveWeight' | 'mathematicalThreshold' | 'somaticDriftTolerance',
    value: number
  ) => {
    setRngOptions({
      traitGating: {
        ...gating,
        [field]: value,
      },
    });
  };

  const handleSeedFromCompanion = () => {
    const seededCount = seedFromCompanionTraits(
      traits,
      gating.physicalDirectiveWeight,
      gating.psychologicalDirectiveWeight
    );
    recordEngineMilestone('centrifuge_spun');
    if (seededCount > 0) {
      showNotice(
        `Seeded ${seededCount} trait vectors from ${traits?.name || profile?.name || 'Active Companion'} into evolutionary chambers.`
      );
    } else {
      showNotice('No companion traits found to seed. Roll or generate traits in Generator first.');
    }
  };

  const handleRunCycle = () => {
    if (activeMatrix.length === 0 && recessiveBuffer.length === 0) {
      const autoSeeded = seedFromCompanionTraits(
        traits,
        gating.physicalDirectiveWeight,
        gating.psychologicalDirectiveWeight
      );
      if (autoSeeded === 0) {
        showNotice('Matrix empty. Configure or roll companion traits first.');
        return;
      }
    }

    const cycle = runCentrifugeCycle(gating.mathematicalThreshold, gating.somaticDriftTolerance);
    executeSelectedTurnover();
    recordEngineMilestone('centrifuge_spun');
    showNotice(
      `Cycle Gen #${generation + 1}: +${cycle.promoted} fixated · -${cycle.pruned} degraded · ${cycle.activeCount} active · ${cycle.bufferCount} buffered.`
    );
  };

  const handleSyncToCompanion = () => {
    if (activeMatrix.length === 0) {
      showNotice('No fixated phenotypes in Active Matrix to sync yet.');
      return;
    }

    const existingGenerated = Array.isArray(traits?.generatedTraits) ? traits.generatedTraits : [];
    const byId = new Map(existingGenerated.map((t: any) => [t.id || t.name, t]));

    const syncedTraits = activeMatrix.map((gene) => {
      const prev = byId.get(gene.id) || byId.get(gene.phenotype);
      if (prev && typeof prev === 'object') {
        return {
          ...prev,
          baseWeight: Math.round(gene.baseAdvantage * 100),
          coreLogicImpact: gene.isDominant || gene.baseAdvantage >= 0.8,
        };
      }
      return {
        id: gene.id,
        name: String(gene.phenotype),
        category: gene.category === 'Psychological' ? 'Personality' : gene.category === 'Directive' ? 'Motivation' : gene.category,
        rarity: gene.baseAdvantage >= 0.88 ? 'Legendary' : gene.baseAdvantage >= 0.72 ? 'Epic' : 'Rare',
        baseWeight: Math.round(gene.baseAdvantage * 100),
        coreLogicImpact: gene.isDominant,
      };
    });

    if (traits && typeof traits === 'object') {
      setTraits({
        ...traits,
        generatedTraits: syncedTraits,
      });
    }

    if (profile) {
      const phenotypeSummary = `[FIXATED_PHENOTYPES: ${activeMatrix
        .map((g) => `${g.phenotype} (s=${g.baseAdvantage.toFixed(2)})`)
        .join(' | ')}]`;
      const currentFacts = String(profile.importantFacts || '').trim();
      const updatedFacts = /\[FIXATED_PHENOTYPES:[^\]]*\]/.test(currentFacts)
        ? currentFacts.replace(/\[FIXATED_PHENOTYPES:[^\]]*\]/, phenotypeSummary)
        : currentFacts
        ? `${currentFacts}\n${phenotypeSummary}`
        : phenotypeSummary;

      handleSetProfile(
        {
          ...profile,
          importantFacts: updatedFacts,
        },
        false,
        true
      );
    }

    recordEngineMilestone('centrifuge_spun');
    showNotice(`Synced ${activeMatrix.length} fixated phenotypes back to Companion Traits & Important Facts.`);
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header & Lifecycle Action Bar */}
      <div className="bg-zinc-900/70 border border-zinc-800 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400">
              <Dna className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-zinc-100 tracking-tight">
                Trait Centrifuge &amp; Haldane Fixation Engine
              </h2>
              <p className="text-xs font-mono text-zinc-400 tabular-nums mt-0.5">
                Haldane π(s) ≈ 2s / ρ² · Vox Day Saturation F_max = {fMax} · Gen #{generation} · Divergence {divergence}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSeedFromCompanion}
            className="px-3 py-2 rounded-lg bg-zinc-950 hover:bg-zinc-800 border border-zinc-700 text-xs font-mono text-zinc-200 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <Upload className="w-3.5 h-3.5 text-emerald-400" />
            <span>Seed from Companion</span>
          </button>

          <button
            type="button"
            onClick={handleRunCycle}
            className="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-mono font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <Tooltip
              align="center"
              content={
                <div className="text-left font-sans space-y-1">
                  <div className="font-semibold text-zinc-100">Direct Mutation &amp; Fixation Sync</div>
                  <p className="text-[11px] text-zinc-300 leading-snug">
                    Executes one Haldane/Vox Day selection step and immediately syncs fixated alleles into the active Evolutionary Matrix store.
                  </p>
                </div>
              }
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </Tooltip>
            <span>Run Centrifuge Cycle</span>
          </button>

          <button
            type="button"
            onClick={handleSyncToCompanion}
            disabled={activeMatrix.length === 0}
            className="px-3 py-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-40 border border-emerald-500/40 text-xs font-mono text-emerald-300 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <Tooltip
              align="center"
              content={
                <div className="text-left font-sans space-y-1">
                  <div className="font-semibold text-zinc-100">Direct Companion Trait Sync</div>
                  <p className="text-[11px] text-zinc-300 leading-snug">
                    Synchronizes all fixated phenotypes from the Centrifuge chamber directly into the active Companion Traits and Important Facts partitions.
                  </p>
                </div>
              }
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
            </Tooltip>
            <span>Sync Fixated to Companion</span>
          </button>

          <button
            type="button"
            onClick={() => {
              clearEvolutionMatrix();
              showNotice('Cleared evolutionary chambers and reset generation counter.');
            }}
            className="px-2.5 py-2 rounded-lg bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-xs font-mono text-zinc-400 hover:text-zinc-200 flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
            title="Reset Centrifuge Chambers"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>

          {onNavigateTab && (
            <button
              type="button"
              onClick={() => onNavigateTab('profile')}
              className="px-2.5 py-2 rounded-lg bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-xs font-mono text-zinc-300 flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
            >
              <span>Export Dock</span>
              <ArrowRight className="w-3.5 h-3.5 text-emerald-400" />
            </button>
          )}
        </div>
      </div>

      {statusMessage && (
        <div className="px-4 py-2.5 rounded-lg bg-emerald-950/40 border border-emerald-500/30 text-xs font-mono text-emerald-300 flex items-center justify-between">
          <span>{statusMessage}</span>
          <span className="text-[10px] text-emerald-400/80 tabular-nums">GEN #{generation}</span>
        </div>
      )}

      {/* Interactive Gating & Noise Directives */}
      <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
          <h3 className="text-zinc-100 font-mono text-sm font-bold flex items-center gap-2">
            <Sliders className="w-4 h-4 text-emerald-400" />
            Selective Pressure &amp; Variance Parameters
          </h3>
          <span className="text-xs font-mono text-zinc-400 tabular-nums">
            Companion Source: {traits?.name || profile?.name || 'Unseeded Blueprint'} · Active Traits:{' '}
            {Array.isArray(traits?.generatedTraits) ? traits.generatedTraits.length : 0}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="space-y-2">
            <div className="flex justify-between items-end font-mono text-xs tabular-nums">
              <label className="text-zinc-300">Physical Directive</label>
              <span className="text-emerald-400 font-bold">
                {(gating.physicalDirectiveWeight * 100).toFixed(0)}%
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={gating.physicalDirectiveWeight}
              onChange={(e) => updateGatingField('physicalDirectiveWeight', parseFloat(e.target.value))}
              className="w-full h-2 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-emerald-500"
            />
            <p className="text-[11px] text-zinc-500">
              Weights somatic quirks, motor skills, and embodied biomatrix cues.
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-end font-mono text-xs tabular-nums">
              <label className="text-zinc-300">Psychological Directive</label>
              <span className="text-amber-400 font-bold">
                {(gating.psychologicalDirectiveWeight * 100).toFixed(0)}%
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={gating.psychologicalDirectiveWeight}
              onChange={(e) => updateGatingField('psychologicalDirectiveWeight', parseFloat(e.target.value))}
              className="w-full h-2 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-amber-500"
            />
            <p className="text-[11px] text-zinc-500">
              Weights cognitive archetypes, motivations, and defense schemas.
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-end font-mono text-xs tabular-nums">
              <label className="text-zinc-300">Fixation Threshold</label>
              <span className="text-cyan-400 font-bold">
                {gating.mathematicalThreshold.toFixed(2)}
              </span>
            </div>
            <input
              type="range"
              min="0.40"
              max="0.95"
              step="0.05"
              value={gating.mathematicalThreshold}
              onChange={(e) => updateGatingField('mathematicalThreshold', parseFloat(e.target.value))}
              className="w-full h-2 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-cyan-500"
            />
            <p className="text-[11px] text-zinc-500">
              Minimum accumulated drift required to promote a buffered trait.
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-end font-mono text-xs tabular-nums">
              <label className="text-zinc-300">Variance Noise (ρ²)</label>
              <span className="text-emerald-300 font-bold">{varianceNoise.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0.50"
              max="2.50"
              step="0.05"
              value={varianceNoise}
              onChange={(e) => setVarianceNoise(parseFloat(e.target.value))}
              className="w-full h-2 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-emerald-400"
            />
            <p className="text-[11px] text-zinc-500">
              Higher ρ² suppresses weak traits into the recessive drift chamber.
            </p>
          </div>
        </div>
      </div>

      {/* Dual Evolutionary Chambers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Active Phenotype Matrix */}
        <div className="bg-zinc-900/50 border border-zinc-800 rounded-xl p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
            <h4 className="text-emerald-400 text-xs font-mono font-bold flex items-center gap-2">
              <Activity className="w-3.5 h-3.5" />
              Active Phenotype Matrix (Fixated)
            </h4>
            <span className="text-xs font-mono text-zinc-400 tabular-nums">
              {activeMatrix.length} Expressed
            </span>
          </div>

          {activeMatrix.length === 0 ? (
            <div className="p-6 text-center bg-zinc-950/60 rounded-lg border border-zinc-800/80 space-y-3">
              <p className="text-xs font-mono text-zinc-400">
                No phenotypes fixated yet. Seed traits from your active companion to separate dominant anchors from weak filler traits.
              </p>
              <button
                type="button"
                onClick={handleSeedFromCompanion}
                className="px-3.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-mono font-semibold transition-colors"
              >
                Seed Active Companion Traits
              </button>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
              {activeMatrix.map((gene) => {
                const haldaneProb = Math.min(
                  1,
                  (2 * gene.baseAdvantage) / Math.max(0.25, Math.pow(varianceNoise, 2))
                );
                return (
                  <div
                    key={gene.id}
                    className="bg-zinc-950/80 border border-emerald-500/30 rounded-lg p-3 flex flex-col gap-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-zinc-100 text-sm font-semibold block">
                          {gene.phenotype}
                        </span>
                        <span className="text-zinc-400 text-[11px] font-mono">
                          {gene.category} · {gene.isDominant ? 'Dominant Core' : 'Promoted'}
                        </span>
                      </div>
                      <div className="text-right font-mono text-xs tabular-nums">
                        <span className="text-emerald-400 font-bold block">
                          s = {gene.baseAdvantage.toFixed(2)}
                        </span>
                        <span className="text-[10px] text-zinc-500">
                          π(s) = {(haldaneProb * 100).toFixed(0)}%
                        </span>
                      </div>
                    </div>
                    <div className="w-full h-1.5 bg-zinc-900 rounded-full overflow-hidden">
                      <motion.div
                        initial={false}
                        animate={{ scaleX: Math.max(0.05, Math.min(1, gene.baseAdvantage)) }}
                        transition={{ duration: 0.2 }}
                        className="h-full w-full origin-left bg-emerald-400 rounded-full"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Recessive Drift Buffer */}
        <div className="bg-zinc-900/50 border border-zinc-800 rounded-xl p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
            <h4 className="text-amber-400 text-xs font-mono font-bold flex items-center gap-2">
              <ShieldAlert className="w-3.5 h-3.5" />
              Recessive Buffer (Latent Additive Drift)
            </h4>
            <span className="text-xs font-mono text-zinc-400 tabular-nums">
              {recessiveBuffer.length} Buffered · Threshold {gating.mathematicalThreshold.toFixed(2)}
            </span>
          </div>

          {recessiveBuffer.length === 0 ? (
            <div className="p-6 text-center bg-zinc-950/60 rounded-lg border border-zinc-800/80">
              <p className="text-xs font-mono text-zinc-400">
                Recessive chamber clear. Sub-threshold traits accumulate additive drift here across Centrifuge cycles until they either fixate or degrade out of token budget.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
              {recessiveBuffer.map((gene) => {
                const driftRatio = Math.max(
                  0.04,
                  Math.min(1, gene.accumulatedDrift / Math.max(0.1, gating.mathematicalThreshold))
                );
                return (
                  <div
                    key={gene.id}
                    className="bg-zinc-950/70 border border-zinc-800 rounded-lg p-3 flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="text-zinc-200 text-sm font-medium block">
                          {gene.phenotype}
                        </span>
                        <span className="text-[11px] font-mono text-zinc-500">
                          {gene.category} · Base s={gene.baseAdvantage.toFixed(2)}
                        </span>
                      </div>
                      <span className="text-xs font-mono tabular-nums text-amber-300 font-bold">
                        {gene.accumulatedDrift >= 0 ? '+' : ''}
                        {(gene.accumulatedDrift * 100).toFixed(0)}% drift
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-zinc-900 rounded-full overflow-hidden">
                      <motion.div
                        initial={false}
                        animate={{ scaleX: driftRatio }}
                        transition={{ duration: 0.2 }}
                        className="h-full w-full origin-left bg-amber-400/80 rounded-full"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
