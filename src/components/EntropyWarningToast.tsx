import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { AlertTriangle, X } from 'lucide-react';
import { useProfile } from '../contexts/ProfileContext';

interface WarningEventDetail {
  newProfile: any;
  isNewGeneration: boolean;
  entropyDelta: number;
  proposedEntropy: number;
  sSmooth?: number;
  triadNode?: string;
}

export const EntropyWarningToast: React.FC = () => {
  const [warningData, setWarningData] = useState<WarningEventDetail | null>(null);
  const { handleSetProfile } = useProfile();

  useEffect(() => {
    const handleEvent = (event: CustomEvent<WarningEventDetail>) => {
      if (event.detail) {
        setWarningData(event.detail);
      }
    };

    window.addEventListener('apex:high-entropy-warning' as any, handleEvent as any);
    return () => {
      window.removeEventListener('apex:high-entropy-warning' as any, handleEvent as any);
    };
  }, []);

  const handleForceAccept = () => {
    if (warningData) {
      handleSetProfile(warningData.newProfile, warningData.isNewGeneration, true);
      setWarningData(null);
    }
  };

  const handleDiscard = () => {
    setWarningData(null);
  };

  if (!warningData) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: 50, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 20, scale: 0.9 }}
        transition={{ duration: 0.3, ease: 'easeOut' }}
        className="fixed bottom-6 right-6 w-96 max-w-[90vw] bg-zinc-950/95 border border-red-500/60 rounded-xl shadow-2xl shadow-red-950/50 backdrop-blur-lg z-50 overflow-hidden font-mono"
      >
        <div className="px-3 py-2 bg-red-950/40 border-b border-red-500/30 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className="p-1 bg-red-500/20 rounded border border-red-500/40 animate-pulse">
              <AlertTriangle className="w-3.5 h-3.5 text-red-400" />
            </div>
            <span className="text-[11px] font-bold text-red-400 tracking-wider uppercase">
              High-Entropy Warning
            </span>
          </div>
          <button
            onClick={handleDiscard}
            className="text-zinc-400 hover:text-zinc-200 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <p className="text-xs text-zinc-300">
            A proposed state transformation exceeds safety limits.
          </p>
          <div className="bg-black/50 p-2 rounded border border-red-500/20 space-y-1">
            <div className="flex justify-between text-xs">
              <span className="text-zinc-500">Proposed Entropy:</span>
              <span className="text-red-400 font-bold">{(warningData.proposedEntropy * 100).toFixed(1)}%</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-zinc-500">Entropy Delta:</span>
              <span className="text-orange-400">{warningData.entropyDelta > 0 ? '+' : ''}{(warningData.entropyDelta * 100).toFixed(1)}%</span>
            </div>
            {warningData.sSmooth !== undefined && (
              <div className="flex justify-between text-xs pt-1 border-t border-red-500/10">
                <span className="text-zinc-500">Predicted S_smooth:</span>
                <span className="text-emerald-400 font-bold">
                  {warningData.sSmooth.toFixed(3)} [{warningData.triadNode || 'GUT'}]
                </span>
              </div>
            )}
          </div>
          
          <p className="text-[10px] text-zinc-500 italic">
            Applying this transformation may fracture core identity boundaries. 
            Proceed with structural integrity risk?
          </p>
          
          <div className="flex items-center gap-2 pt-2">
            <button
              onClick={handleForceAccept}
              className="flex-1 py-1.5 px-3 bg-red-500/20 hover:bg-red-500/30 text-red-300 border border-red-500/50 rounded text-[10px] font-bold transition-all uppercase"
            >
              Force Accept
            </button>
            <button
              onClick={handleDiscard}
              className="flex-1 py-1.5 px-3 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-zinc-600 rounded text-[10px] transition-all uppercase"
            >
              Discard
            </button>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
