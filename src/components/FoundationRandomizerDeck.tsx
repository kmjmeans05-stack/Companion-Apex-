import React from 'react';
import {
  Dices,
  RefreshCw,
  RotateCcw,
  Undo2,
  Unlock,
  ShieldCheck,
  AlertTriangle,
  Compass,
  SlidersHorizontal,
  Cpu,
} from 'lucide-react';
import {
  useGeneratorStore,
  mergeFoundationRandomizerConfig,
  type FoundationRandomizerSections,
  type WorkspaceMode,
} from '../store/generatorStore';
import type { AlignmentMode, ArchetypePoolMode } from '../data/archetypePsychologyLibrary';

interface FoundationRandomizerDeckProps {
  onFillMissing: () => void;
  onRerollGenerated: () => void;
  onResetUnlocked: () => void;
  onUndo: () => void;
  onSyncFlaggedDependents: () => void;
  lastRandomizeSummary?: {
    actionLabel: string;
    randomizedCount: number;
    preservedCount: number;
    seedUsed: string;
    coherenceScore?: number;
  } | null;
}

const WORKSPACE_MODES: Array<{
  id: WorkspaceMode;
  label: string;
  tagline: string;
  icon: React.ReactNode;
}> = [
  {
    id: 'guided',
    label: 'Guided',
    tagline: 'Plain-language companion builder — no math or psychology theory required.',
    icon: <Compass size={13} className="shrink-0" />,
  },
  {
    id: 'studio',
    label: 'Studio',
    tagline: 'Full psychology blueprint, HEXACO, tritype health, archetypes, and causality.',
    icon: <SlidersHorizontal size={13} className="shrink-0" />,
  },
  {
    id: 'architect',
    label: 'Architect',
    tagline: 'Complete APEX engine controls, trait gating baselines, macros, and allostatic tuning.',
    icon: <Cpu size={13} className="shrink-0" />,
  },
];

const ALIGNMENT_MODES: Array<{ id: AlignmentMode; label: string; guidedLabel: string }> = [
  { id: 'relational', label: 'Relational Sanctuary', guidedLabel: 'Warm & Relational' },
  { id: 'ethical', label: 'Ethical Stance', guidedLabel: 'Grounded & Realistic' },
  { id: 'mixed', label: 'Mixed', guidedLabel: 'Surprise Mix' },
];

const ARCHETYPE_POOL_MODES: Array<{ id: ArchetypePoolMode; label: string; guidedLabel: string }> = [
  { id: 'wing_matched', label: 'Wing-Matched', guidedLabel: 'Personality-Matched' },
  { id: 'romantic_sensual', label: 'Romantic & Sensual', guidedLabel: 'Intimate & Devoted' },
  { id: 'full_mix', label: 'Full Mix', guidedLabel: 'Broad Variety' },
];

const SECTION_SCOPES: Array<{ key: keyof FoundationRandomizerSections; label: string }> = [
  { key: 'identity', label: 'Identity' },
  { key: 'psychology', label: 'Psychology & Triads' },
  { key: 'drivers', label: 'Core Drivers' },
];

export function FoundationRandomizerDeck({
  onFillMissing,
  onRerollGenerated,
  onResetUnlocked,
  onUndo,
  onSyncFlaggedDependents,
  lastRandomizeSummary,
}: FoundationRandomizerDeckProps) {
  const {
    foundationRandomizer,
    updateFoundationRandomizer,
    setWorkspaceMode,
    unlockAllFields,
  } = useGeneratorStore();

  const config = mergeFoundationRandomizerConfig(foundationRandomizer);
  const workspaceMode = config.workspaceMode;
  const lockedCount = config.lockedFields.length;
  const editedCount = config.editedFields.length;
  const invalidatedCount = config.invalidatedFields.length;
  const undoCount = config.undoStack.length;

  const activeModeMeta =
    WORKSPACE_MODES.find((m) => m.id === workspaceMode) || WORKSPACE_MODES[1];

  const toggleSection = (key: keyof FoundationRandomizerSections) => {
    updateFoundationRandomizer({
      enabledSections: {
        ...config.enabledSections,
        [key]: !config.enabledSections[key],
      },
    });
  };

  return (
    <section
      aria-label="Companion Foundation Randomizer and Workspace Mode"
      className="rounded-xl bg-zinc-900/75 border border-zinc-800 p-4 space-y-3.5 mb-6"
    >
      {/* Progressive Workspace Mode Switcher */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-zinc-800/80">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-mono uppercase tracking-wider text-emerald-400 font-semibold">
              Workspace Mode
            </span>
            <span className="text-xs text-zinc-400">{activeModeMeta.tagline}</span>
          </div>
        </div>
        <div
          role="group"
          aria-label="Workspace complexity mode"
          className="inline-flex items-center rounded-lg bg-zinc-950 p-1 border border-zinc-800 shrink-0 self-start md:self-auto"
        >
          {WORKSPACE_MODES.map((mode) => {
            const active = workspaceMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                aria-pressed={active}
                onClick={() => setWorkspaceMode(mode.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-mono flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                  active
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-semibold'
                    : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                }`}
              >
                {mode.icon}
                {mode.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Primary Foundation Randomizer Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Dices size={15} className="text-emerald-400 shrink-0" />
            <h2 className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-100">
              {workspaceMode === 'guided'
                ? 'Quick Companion Starter'
                : 'Stage 0 · Deterministic Foundation Randomizer'}
            </h2>
            <span className="text-[11px] font-mono tabular-nums text-zinc-400">
              · {lockedCount} locked · {editedCount} edited
              {workspaceMode !== 'guided' && lastRandomizeSummary?.seedUsed
                ? ` · Seed ${lastRandomizeSummary.seedUsed}`
                : ''}
              {workspaceMode !== 'guided' ? ` · ${config.genomeVersion}` : ''}
            </span>
          </div>
          <p className="text-xs text-zinc-400 mt-0.5">
            {workspaceMode === 'guided'
              ? 'Fill in anything you want to decide yourself, or let the starter roll the rest while keeping your choices and locked details safe.'
              : 'Each field uses an isolated deterministic RNG stream. Locked fields are never overwritten without an explicit unlock.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onFillMissing}
            className="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-mono text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
          >
            <Dices size={14} />
            Fill Missing
          </button>
          <button
            type="button"
            onClick={onRerollGenerated}
            className="px-3 py-2 rounded-lg bg-zinc-950 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 font-mono text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            title="Reroll previously generated fields while preserving your manual edits and locked fields"
          >
            <RefreshCw size={13} />
            Reroll Generated
          </button>
          <button
            type="button"
            onClick={onResetUnlocked}
            className="px-3 py-2 rounded-lg bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 font-mono text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            title="Reset all unlocked fields (including manual edits) to fresh rolls; locked fields stay untouched"
          >
            <RotateCcw size={13} />
            Reset Unlocked
          </button>
          <button
            type="button"
            onClick={onUndo}
            disabled={undoCount === 0}
            aria-label={`Undo last randomizer change (${undoCount} available)`}
            className="px-2.5 py-2 rounded-lg bg-zinc-950 hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed border border-zinc-800 text-zinc-300 font-mono text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            <Undo2 size={13} />
            Undo{undoCount > 0 ? ` (${undoCount})` : ''}
          </button>
          {lockedCount > 0 && (
            <button
              type="button"
              onClick={unlockAllFields}
              className="px-2.5 py-2 rounded-lg bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-zinc-200 font-mono text-[11px] flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              <Unlock size={12} />
              Unlock All ({lockedCount})
            </button>
          )}
        </div>
      </div>

      {/* Invalidated Dependents Banner (Coherence Resolver) */}
      {invalidatedCount > 0 && (
        <div
          role="status"
          className="rounded-lg bg-amber-950/30 border border-amber-500/35 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs"
        >
          <div className="flex items-center gap-2 text-amber-200 min-w-0">
            <AlertTriangle size={14} className="text-amber-400 shrink-0" />
            <span>
              <strong className="font-mono">
                {invalidatedCount} dependent field{invalidatedCount === 1 ? '' : 's'}
              </strong>{' '}
              ({config.invalidatedFields.join(', ')}) were preserved because you edited or locked them, and may now be out of sync with the updated personality root.
            </span>
          </div>
          <button
            type="button"
            onClick={onSyncFlaggedDependents}
            className="px-2.5 py-1 rounded-md bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 font-mono text-[11px] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Sync Edited Dependents
          </button>
        </div>
      )}

      {/* Controls Strip: Progressive Disclosure by Mode */}
      <div className="pt-3 border-t border-zinc-800/80 grid grid-cols-1 xl:grid-cols-12 gap-3 items-center">
        {workspaceMode !== 'guided' && (
          <div className="xl:col-span-4 flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 mr-1">
              Scope
            </span>
            {SECTION_SCOPES.map((sec) => {
              const active = config.enabledSections[sec.key];
              return (
                <button
                  key={sec.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleSection(sec.key)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-mono border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-500 hover:text-zinc-300'
                  }`}
                >
                  {sec.label}
                </button>
              );
            })}
          </div>
        )}

        <div
          className={`${
            workspaceMode === 'guided' ? 'xl:col-span-6' : 'xl:col-span-4'
          } flex flex-wrap items-center gap-1.5`}
        >
          <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 mr-1">
            {workspaceMode === 'guided' ? 'Relational Feel' : 'Alignment'}
          </span>
          <div
            role="group"
            aria-label="Alignment randomization style"
            className="inline-flex flex-wrap items-center rounded-lg bg-zinc-950 p-0.5 border border-zinc-800"
          >
            {ALIGNMENT_MODES.map((mode) => {
              const active = config.alignmentMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => updateFoundationRandomizer({ alignmentMode: mode.id })}
                  className={`px-2 py-1 rounded-md text-[11px] font-mono transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-zinc-800 text-emerald-300'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {workspaceMode === 'guided' ? mode.guidedLabel : mode.label}
                </button>
              );
            })}
          </div>
        </div>

        <div
          className={`${
            workspaceMode === 'guided' ? 'xl:col-span-6' : 'xl:col-span-4'
          } flex flex-wrap items-center gap-1.5 xl:justify-end`}
        >
          <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 mr-1">
            {workspaceMode === 'guided' ? 'Personality Flavor' : 'Triad Pool'}
          </span>
          <div
            role="group"
            aria-label="Archetype triad pool mode"
            className="inline-flex flex-wrap items-center rounded-lg bg-zinc-950 p-0.5 border border-zinc-800"
          >
            {ARCHETYPE_POOL_MODES.map((mode) => {
              const active = config.archetypePoolMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => updateFoundationRandomizer({ archetypePoolMode: mode.id })}
                  className={`px-2 py-1 rounded-md text-[11px] font-mono transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-zinc-800 text-emerald-300'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {workspaceMode === 'guided' ? mode.guidedLabel : mode.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Footer Line: Auto-Fill & Provenance Summary */}
      <div className="pt-2 border-t border-zinc-800/60 flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono text-zinc-400">
        <div className="flex flex-wrap items-center gap-4">
          <label className="inline-flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={config.autoRandomizeUnpickedOnGenerate}
              onChange={(e) =>
                updateFoundationRandomizer({ autoRandomizeUnpickedOnGenerate: e.target.checked })
              }
              className="accent-emerald-500 rounded cursor-pointer"
            />
            <span className="text-zinc-300">
              {workspaceMode === 'guided'
                ? 'Automatically fill blank details when generating'
                : 'Auto-fill UNSET fields at Stage 0 before generation'}
            </span>
          </label>
          {workspaceMode !== 'guided' && (
            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={config.respectEditedFields}
                onChange={(e) =>
                  updateFoundationRandomizer({ respectEditedFields: e.target.checked })
                }
                className="accent-emerald-500 rounded cursor-pointer"
              />
              <span className="text-zinc-300">Preserve USER_EDITED picks on Fill/Reroll</span>
            </label>
          )}
        </div>

        <div className="flex items-center gap-1.5 text-zinc-400 tabular-nums">
          <ShieldCheck size={13} className="text-emerald-400 shrink-0" />
          {lastRandomizeSummary ? (
            <span>
              {lastRandomizeSummary.actionLabel}: {lastRandomizeSummary.randomizedCount} rolled ·{' '}
              {lastRandomizeSummary.preservedCount} preserved
              {typeof lastRandomizeSummary.coherenceScore === 'number'
                ? ` · Coherence ${lastRandomizeSummary.coherenceScore}%`
                : ''}
            </span>
          ) : (
            <span>
              {workspaceMode === 'guided'
                ? 'Psychology and emotional pacing are calibrated automatically behind the scenes.'
                : 'Validated 1 Adverb + 1 Adjective + 1 Noun triads · Causal pre-compilation active'}
            </span>
          )}
        </div>
      </div>
    </section>
  );
}
