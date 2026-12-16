import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sparkles, TrendingUp, Cpu, Heart, Brain, ShieldAlert, X, CheckCircle2 } from 'lucide-react';

export interface EvolutionaryImpactData {
  stabilityBefore?: number;
  stabilityAfter: number;
  stabilityDeltaPercent: string;
  entropyBefore?: number;
  entropyAfter: number;
  entropyDeltaPercent: string;
  triadBefore?: string;
  triadAfter: string;
  dominantHanzi: string;
  pinyinNuance: string;
  frictionCoefficient: number;
  somaticBiomarkersCount: number;
  cohesionScore: number;
  timestamp: string;
}

export const EvolutionaryImpactToast: React.FC = () => {
  const [impact, setImpact] = useState<EvolutionaryImpactData | null>(null);
  const [show, setShow] = useState(false);

  useEffect(() => {
    const handleImpactEvent = (event: CustomEvent<EvolutionaryImpactData>) => {
      if (event.detail) {
        setImpact(event.detail);
        setShow(true);
        const timer = setTimeout(() => setShow(false), 7000);
        return () => clearTimeout(timer);
      }
    };

    window.addEventListener('apex:evolutionary-impact' as any, handleImpactEvent as any);
    return () => {
      window.removeEventListener('apex:evolutionary-impact' as any, handleImpactEvent as any);
    };
  }, []);

  if (!show || !impact) return null;

  const isPositiveStability = !impact.stabilityDeltaPercent.startsWith('-');

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: 50, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 20, scale: 0.9 }}
        transition={{ duration: 0.3, ease: 'easeOut' }}
        className="fixed bottom-6 right-6 w-96 max-w-[90vw] bg-zinc-950/95 border border-emerald-500/40 rounded-xl shadow-2xl shadow-emerald-950/50 backdrop-blur-lg z-50 overflow-hidden font-mono"
      >
        {/* Top Header */}
        <div className="px-3 py-2 bg-emerald-950/40 border-b border-emerald-500/30 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className="p-1 bg-emerald-500/20 rounded border border-emerald-500/40 animate-pulse">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
            </div>
            <span className="text-[11px] font-bold text-emerald-400 tracking-wider uppercase">
              Evolutionary Impact Delta
            </span>
          </div>
          <button
            onClick={() => setShow(false)}
            className="text-zinc-400 hover:text-zinc-200 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-3.5 space-y-2.5 text-xs">
          {/* Triad Shift & Hanzi Focus */}
          <div className="p-2 bg-black/60 rounded-lg border border-emerald-500/20 flex items-center justify-between">
            <div className="flex items-center space-x-2">
              {impact.triadAfter === 'HEART' ? (
                <Heart className="w-4 h-4 text-rose-400" />
              ) : impact.triadAfter === 'HEAD' ? (
                <Brain className="w-4 h-4 text-cyan-400" />
              ) : (
                <ShieldAlert className="w-4 h-4 text-amber-400" />
              )}
              <div>
                <span className="text-[10px] text-zinc-400 block">Triad Bulkhead</span>
                <span className="font-bold text-zinc-200 text-xs">
                  {impact.triadBefore ? `${impact.triadBefore} → ` : ''}
                  <span className="text-emerald-300">{impact.triadAfter}</span>
                </span>
              </div>
            </div>

            <div className="text-right">
              <span className="text-[10px] text-zinc-400 block">Anchor Hanzi</span>
              <span className="text-sm font-serif px-1.5 py-0.5 bg-emerald-500/20 text-emerald-300 rounded border border-emerald-500/30">
                {impact.dominantHanzi} <span className="text-[9px] font-mono text-zinc-300 font-normal">({impact.pinyinNuance})</span>
              </span>
            </div>
          </div>

          {/* Delta Metric Grid */}
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            {/* Somatic Stability Shift */}
            <div className="p-2 bg-zinc-900/80 rounded border border-zinc-800">
              <div className="flex items-center justify-between text-zinc-400 text-[10px] mb-1">
                <span>Stability Index</span>
                <TrendingUp className="w-3 h-3 text-emerald-400" />
              </div>
              <div className="flex items-baseline justify-between">
                <span className="text-zinc-200 font-bold">S = {impact.stabilityAfter}</span>
                <span className={`text-[10px] font-bold ${isPositiveStability ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {impact.stabilityDeltaPercent}
                </span>
              </div>
            </div>

            {/* Entropy Delta */}
            <div className="p-2 bg-zinc-900/80 rounded border border-zinc-800">
              <div className="flex items-center justify-between text-zinc-400 text-[10px] mb-1">
                <span>RNG Entropy</span>
                <Cpu className="w-3 h-3 text-cyan-400" />
              </div>
              <div className="flex items-baseline justify-between">
                <span className="text-zinc-200 font-bold">{impact.entropyAfter}%</span>
                <span className="text-[10px] text-cyan-400 font-bold">
                  {impact.entropyDeltaPercent}
                </span>
              </div>
            </div>
          </div>

          {/* Cohesion & Partition Security Bar */}
          <div className="flex items-center justify-between pt-1 border-t border-zinc-800/80 text-[10px] text-zinc-400">
            <span className="flex items-center space-x-1">
              <CheckCircle2 className="w-3 h-3 text-emerald-400" />
              <span>KinGen Partition Ceilings: Verified</span>
            </span>
            <span className="text-emerald-400 font-bold">Cohesion: {impact.cohesionScore}%</span>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
