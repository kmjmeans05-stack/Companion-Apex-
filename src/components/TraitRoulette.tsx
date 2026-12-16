import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Zap, Dices, Loader2, AlertTriangle, TrendingUp, TrendingDown } from 'lucide-react';
import { generateTraits } from '../services/traitGenerator';
import { useGeneratorStore } from '../store/generatorStore';

export function TraitRoulette({ traits, setTraits, onTraitPending, onIntegrate, level = 1 }: { traits: any, setTraits: any, onTraitPending: (trait: any) => void, onIntegrate?: () => void, level?: number }) {
  const [isSpinning, setIsSpinning] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [spinResultType, setSpinResultType] = useState<'new' | 'duplicate_buff' | 'duplicate_nerf' | 'conflict' | null>(null);
  const { addXp, rngOptions, options, traitGateManifest } = useGeneratorStore();

  const handleSpin = async () => {
    setIsSpinning(true);
    setResult(null);
    setSpinResultType(null);
    
    // Simulate spinning duration
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    try {
      const archetypes = [traits?.archetype1, traits?.archetype2, traits?.archetype3, traits?.mbti].filter(Boolean);
      
      // Implement Logic Burger Strictness cross-reference
      let filteredArchetypes = archetypes;
      if (options.logicBurgerStrictness === 'absolute') {
        filteredArchetypes = archetypes.slice(0, 1); // Highly deterministic, force core only
      } else if (options.logicBurgerStrictness === 'strict') {
        filteredArchetypes = archetypes.slice(0, 2); // Strict, allow primary/secondary
      }
      
      const generatedTraitsLog = generateTraits({
        seedStr: Math.random().toString(36),
        minTraits: 1,
        maxTraits: 1,
        archetypes: filteredArchetypes,
        conditionalLogic: rngOptions.conditionalLogic,
        algorithm: (rngOptions.algorithm as any) || 'sfc32',
        rarityBias: rngOptions.rarityBias || 'balanced',
        somaticDriftTolerance: rngOptions.traitGating?.somaticDriftTolerance ?? 0.2,
        sValue: rngOptions.sValue ?? 0.85,
        sigmoidKValue: rngOptions.sigmoidKValue ?? 5.0,
        enableRareAnomalyPenalty: rngOptions.enableRareAnomalyPenalty ?? true,
        traitGateManifest
      });
      
      const newTrait = generatedTraitsLog.traits[0];
      
      if (newTrait) {
        const existingTraits = traits.generatedTraits || [];
        const isDuplicate = existingTraits.some((t: any) => t.id === newTrait.id);
        
        if (isDuplicate) {
          // 50/50 chance to buff or nerf weight. Higher risk, higher reward.
          const isBuff = Math.random() > 0.5;
          if (isBuff) {
            setSpinResultType('duplicate_buff');
            setResult({ ...newTrait, modifier: 30 });
          } else {
            setSpinResultType('duplicate_nerf');
            setResult({ ...newTrait, modifier: -20 });
          }
        } else {
          // Check conflicts
          const hasConflict = existingTraits.some((t: any) => 
            t.mutuallyExclusive?.includes(newTrait.id) || newTrait.mutuallyExclusive?.includes(t.id)
          );
          if (hasConflict) {
            setSpinResultType('conflict');
            setResult(newTrait);
          } else {
            setSpinResultType('new');
            setResult(newTrait);
          }
        }
        onTraitPending(newTrait);
      }
    } catch (error) {
      console.error('Surprise Me (Trait Roulette) local execution error:', error);
    } finally {
      setIsSpinning(false);
    }
  };

  const getStatusColor = () => {
    switch (spinResultType) {
      case 'new': return 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10';
      case 'duplicate_buff': return 'text-blue-400 border-blue-500/30 bg-blue-500/10';
      case 'duplicate_nerf': return 'text-red-400 border-red-500/30 bg-red-500/10';
      case 'conflict': return 'text-amber-400 border-amber-500/30 bg-amber-500/10';
      default: return 'text-zinc-400 border-zinc-500/30';
    }
  };

  return (
    <div className="mb-8 p-6 bg-zinc-950 border border-zinc-800 rounded-xl relative overflow-hidden">
      <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-emerald-500 to-purple-500 opacity-30" />
      <div className="flex flex-col md:flex-row items-center gap-8">
        
        {/* Roulette Wheel UI */}
        <div className="relative w-48 h-48 shrink-0">
          <motion.div
            animate={isSpinning ? { rotate: 360 * 10 } : { rotate: 0 }}
            transition={isSpinning ? { duration: 2, ease: "circOut" } : { duration: 0 }}
            className="w-full h-full rounded-full border-[6px] border-zinc-800 relative flex items-center justify-center overflow-hidden shadow-[0_0_30px_rgba(16,185,129,0.1)]"
          >
            {/* Segments */}
            {[...Array(8)].map((_, i) => (
              <div 
                key={i} 
                className={`absolute w-full h-1/2 origin-bottom ${i % 2 === 0 ? 'bg-zinc-900' : 'bg-zinc-950'}`}
                style={{ 
                  top: 0, 
                  transform: `rotate(${i * 45}deg)`,
                  clipPath: 'polygon(50% 100%, 0 0, 100% 0)'
                }}
              />
            ))}
            
            <div className="absolute inset-0 rounded-full border-4 border-emerald-500/20 z-10" />
            <div className="z-20 p-3 bg-zinc-950 rounded-full border-2 border-emerald-500/50 shadow-[0_0_15px_rgba(16,185,129,0.3)]">
               <Dices size={32} className={`text-emerald-400 ${isSpinning ? 'animate-bounce' : ''}`} />
            </div>
            
            {/* Roulette pegs */}
            {[...Array(16)].map((_, i) => (
              <div 
                key={i} 
                className="absolute w-1.5 h-1.5 bg-zinc-600 rounded-full z-20"
                style={{ 
                  top: '50%', 
                  left: '50%', 
                  transform: `translate(-50%, -50%) rotate(${i * 22.5}deg) translateY(-85px)` 
                }}
              />
            ))}
          </motion.div>
          
          {/* Pointer */}
          <div className="absolute -top-3 left-1/2 -translate-x-1/2 w-6 h-8 shadow-lg z-30" style={{ clipPath: 'polygon(50% 100%, 0 0, 100% 0)', background: 'linear-gradient(to bottom, #10b981, #047857)' }} />
        </div>

        <div className="flex-1 text-center md:text-left">
          <h3 className="text-lg font-bold text-zinc-100 mb-2 flex items-center justify-center md:justify-start gap-2">
            <Zap size={20} className="text-emerald-400" />
            Trait Roulette
          </h3>
          <p className="text-sm text-zinc-400 mb-6">
            Spin the wheel to roll an archetype-aligned trait. Landing on existing traits carries risk—it may boost or drain weight/XP. Wait to integrate via the Resonance Analyzer.
          </p>
          
          <div className="flex flex-wrap gap-4 items-center justify-center md:justify-start">
            <button
              onClick={handleSpin}
              disabled={isSpinning}
              className="px-6 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold transition-all disabled:opacity-50 flex items-center gap-2 shadow-lg shadow-emerald-900/20"
            >
              {isSpinning ? <Loader2 size={18} className="animate-spin" /> : <Dices size={18} />}
              Spin Wheel
            </button>
            
            <AnimatePresence>
              {result && !isSpinning && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.9, x: -20 }}
                  animate={{ opacity: 1, scale: 1, x: 0 }}
                  exit={{ opacity: 0 }}
                  className={`px-4 py-2 border rounded-lg flex items-center gap-3 ${getStatusColor()}`}
                >
                  {spinResultType === 'new' && <Zap size={20} />}
                  {spinResultType === 'duplicate_buff' && <TrendingUp size={20} />}
                  {spinResultType === 'duplicate_nerf' && <TrendingDown size={20} />}
                  {spinResultType === 'conflict' && <AlertTriangle size={20} />}
                  
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-widest opacity-80">
                      {spinResultType === 'new' && 'Pending Integration'}
                      {spinResultType === 'duplicate_buff' && 'Familiar Synergy'}
                      {spinResultType === 'duplicate_nerf' && 'Familiar Fatigue'}
                      {spinResultType === 'conflict' && 'Tension Warning'}
                    </div>
                    <div className="text-sm font-mono font-bold flex items-center gap-2">
                      {result.name}
                      {result.modifier && (
                        <span className={result.modifier > 0 ? 'text-blue-400' : 'text-red-400'}>
                          ({result.modifier > 0 ? '+' : ''}{result.modifier} Weight)
                        </span>
                      )}
                    </div>
                  </div>
                  {onIntegrate && (
                    <div className="flex flex-col items-end gap-1 ml-2">
                       <button
                         onClick={() => {
                           if ((result.rarity === 'Legendary' && level < 5) || (result.rarity === 'Epic' && level < 3)) {
                             return; // Locked
                           }
                           onIntegrate();
                           setResult(null);
                           setSpinResultType(null);
                         }}
                         disabled={(result.rarity === 'Legendary' && level < 5) || (result.rarity === 'Epic' && level < 3)}
                         className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 disabled:opacity-50 disabled:hover:bg-zinc-800 text-zinc-100 text-xs font-bold rounded flex items-center transition-all border border-zinc-600"
                       >
                         Integrate
                       </button>
                       {result.rarity === 'Legendary' && level < 5 && (
                         <span className="text-[9px] text-red-400 font-mono">Requires Lvl 5</span>
                       )}
                       {result.rarity === 'Epic' && level < 3 && (
                         <span className="text-[9px] text-amber-400 font-mono">Requires Lvl 3</span>
                       )}
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}
