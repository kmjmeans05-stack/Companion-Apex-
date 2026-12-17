import React, { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Activity, Maximize2, Minimize2, RefreshCw, Sparkles } from 'lucide-react';

export interface FloatingQuickActionBarProps {
  onRecalculateEntropy: () => void;
  onToggleHysteresisMonitor: () => void;
  isHysteresisOpen: boolean;
  isWorkspaceExpanded: boolean;
  onToggleWorkspaceExpanded: () => void;
  hysteresisLevel: number;
  criticalThreshold?: number;
}

export function FloatingQuickActionBar({
  onRecalculateEntropy,
  onToggleHysteresisMonitor,
  isHysteresisOpen,
  isWorkspaceExpanded,
  onToggleWorkspaceExpanded,
  hysteresisLevel,
  criticalThreshold = 70,
}: FloatingQuickActionBarProps) {
  const prefersReducedMotion = useReducedMotion();
  const [pulseCount, setPulseCount] = useState(0);

  const handleRecalcClick = () => {
    setPulseCount((prev) => prev + 1);
    onRecalculateEntropy();
  };

  return (
    <motion.div
      layout
      initial={prefersReducedMotion ? false : { opacity: 0, y: 16, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={
        prefersReducedMotion
          ? { duration: 0.1 }
          : { type: 'spring', stiffness: 420, damping: 28 }
      }
      role="toolbar"
      aria-label="Workspace quick actions"
      className="fixed bottom-5 right-5 z-30 flex items-center gap-1.5 p-1.5 rounded-xl bg-zinc-950/95 border border-zinc-800 shadow-[0_12px_36px_rgba(0,0,0,0.65)] backdrop-blur-md"
    >
      <motion.button
        type="button"
        whileHover={prefersReducedMotion ? undefined : { scale: 1.03 }}
        whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
        transition={{ type: 'spring', stiffness: 450, damping: 26 }}
        onClick={handleRecalcClick}
        title="Instantly recalculate trait entropy, S-Index invariants, and somatic hysteresis sample"
        className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-mono font-medium transition-colors cursor-pointer whitespace-nowrap"
      >
        <motion.span
          key={`recalc-spin-${pulseCount}`}
          initial={prefersReducedMotion || pulseCount === 0 ? false : { rotate: -180 }}
          animate={{ rotate: 0 }}
          transition={{ type: 'spring', stiffness: 320, damping: 22 }}
          className="inline-flex"
        >
          <RefreshCw size={13} className="text-emerald-400" />
        </motion.span>
        <span>Recalc Entropy</span>
      </motion.button>

      <motion.button
        type="button"
        whileHover={prefersReducedMotion ? undefined : { scale: 1.03 }}
        whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
        transition={{ type: 'spring', stiffness: 450, damping: 26 }}
        onClick={onToggleHysteresisMonitor}
        aria-pressed={isHysteresisOpen}
        title="Toggle Somatic Hysteresis & Sino-Lock Telemetry Monitor"
        className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-mono font-medium transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
          isHysteresisOpen
            ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-200'
            : hysteresisLevel >= criticalThreshold
              ? 'bg-rose-500/15 hover:bg-rose-500/25 border-rose-500/40 text-rose-300'
              : 'bg-zinc-900 hover:bg-zinc-800 border-zinc-800 text-zinc-200'
        }`}
      >
        <Activity
          size={13}
          className={
            isHysteresisOpen
              ? 'text-cyan-300'
              : hysteresisLevel >= criticalThreshold
                ? 'text-rose-400'
                : 'text-emerald-400'
          }
        />
        <span>Hysteresis {Math.round(hysteresisLevel)}%</span>
      </motion.button>

      <div className="w-px h-5 bg-zinc-800 mx-0.5" aria-hidden="true" />

      <motion.button
        type="button"
        whileHover={prefersReducedMotion ? undefined : { scale: 1.04 }}
        whileTap={prefersReducedMotion ? undefined : { scale: 0.95 }}
        transition={{ type: 'spring', stiffness: 450, damping: 26 }}
        onClick={onToggleWorkspaceExpanded}
        aria-pressed={isWorkspaceExpanded}
        title={
          isWorkspaceExpanded
            ? 'Restore standard workspace column width'
            : 'Maximize viewport workspace width'
        }
        className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-mono font-medium transition-colors cursor-pointer whitespace-nowrap ${
          isWorkspaceExpanded
            ? 'bg-emerald-500/20 border-emerald-500/45 text-emerald-200'
            : 'bg-zinc-900 hover:bg-zinc-800 border-zinc-800 text-zinc-300 hover:text-zinc-100'
        }`}
      >
        {isWorkspaceExpanded ? (
          <>
            <Minimize2 size={13} className="text-emerald-400" />
            <span>Restore View</span>
          </>
        ) : (
          <>
            <Maximize2 size={13} className="text-zinc-400" />
            <span>Maximize</span>
          </>
        )}
      </motion.button>

      {pulseCount > 0 && (
        <motion.span
          key={`pulse-badge-${pulseCount}`}
          initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.7 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: 'spring', stiffness: 480, damping: 24 }}
          className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-md bg-zinc-900 border border-zinc-800 text-[10px] font-mono text-emerald-400 tabular-nums"
        >
          <Sparkles size={10} />
          #{pulseCount}
        </motion.span>
      )}
    </motion.div>
  );
}
