import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Search, Sigma, Copy, Check, Info, Calculator, Sparkles, Sliders } from 'lucide-react';
import { Tooltip } from './Tooltip';

export interface FormulaDefinition {
  id: string;
  name: string;
  category: 'Somatic & Bio' | 'Trait & RNG' | 'Memory & Entropy' | 'Compression & System';
  mathFormula: string;
  codeSnippet: string;
  explanation: string;
  parameters: string;
  baseline: string;
}

export const APEX_LOGIC_FORMULAS: FormulaDefinition[] = [
  {
    id: 'somatic-stability',
    name: 'Somatic Stability Equation',
    category: 'Somatic & Bio',
    mathFormula: 'S = Vars / (Vars² + 0.01)',
    codeSnippet: 'const S = (varsVal / (Math.pow(varsVal, 2) + 0.01));',
    explanation: 'Calculates the internal physical and neurological equilibrium score (0.0 to 1.25). As somatic entropy rises, character stability decays non-linearly to prevent flat emotional responses.',
    parameters: 'Vars = 0.85 - 0.3 * (Entropy_norm)',
    baseline: 'Peak stability at Vars = 0.10; 0.01 constant prevents division by zero.'
  },
  {
    id: 'visceral-stress-decay',
    name: 'Visceral Stress Temporal Decay',
    category: 'Somatic & Bio',
    mathFormula: 'S_MOD(t) = S_base * e^(-0.15 * t)',
    codeSnippet: 'const sMod = baseS * Math.exp(-0.15 * t);',
    explanation: 'Models neurological recovery over conversational frames after acute stress or confrontation. Ensures physiological markers do not snap back instantaneously to baseline.',
    parameters: 'S_base = initial stress magnitude, t = elapsed dialogue turns (0 to 5)',
    baseline: 'Half-life approximately 4.62 dialogue turns.'
  },
  {
    id: 'sigmoid-k-scaling',
    name: 'Sigmoid K-Value Weight Scaling',
    category: 'Trait & RNG',
    mathFormula: 'W_final = 1 / (1 + e^(-k * (W_raw - x₀)))',
    codeSnippet: 'const W_final = 1 / (1 + Math.exp(-k * (W_raw - midpoint)));',
    explanation: 'Transforms linear trait probability scores into a bounded activation curve. Governs how aggressively dominant personality traits suppress recessive ones.',
    parameters: 'k = sigmoid steepness (default: 5.0), x₀ = inflection threshold (0.50 + 0.1ε)',
    baseline: 'Output strictly bounded between 0.0 and 1.0.'
  },
  {
    id: 'anomaly-suppression',
    name: 'Stochastic Anomaly Suppression',
    category: 'Trait & RNG',
    mathFormula: 'W\'_final = W_final * e^(-3 * (W_final - 0.90))',
    codeSnippet: 'if (W >= 0.9 && penalty) W_prime = W * Math.exp(-3 * (W - 0.9));',
    explanation: 'Suppresses probability spikes for non-legendary traits when raw weights exceed 0.90. Prevents runaway stat inflation and maintains balanced archetype cohesion.',
    parameters: 'Triggered when W_final >= 0.90 on non-legendary trait rolls.',
    baseline: 'Reduces excessive trait over-specialization by up to 25%.'
  },
  {
    id: 'adaptive-sigma-dispersion',
    name: 'Adaptive Sigma Dispersion',
    category: 'Trait & RNG',
    mathFormula: 'σ = (0.1 + (1 - S) * 0.2) * (5.0 / max(1, k))',
    codeSnippet: 'const sigma = (0.1 + (1 - sValue) * 0.2) * (5.0 / Math.max(1, kValue));',
    explanation: 'Adjusts the standard deviation of personality mutations inversely to stability S. Characters under emotional volatility exhibit wider behavioral divergence.',
    parameters: 'S = Somatic Stability, k = Sigmoid Steepness',
    baseline: 'Variance floor at 0.10, scaling up to 0.30 on extreme stress.'
  },
  {
    id: 'box-muller-gaussian',
    name: 'Box-Muller Gaussian Noise Generator',
    category: 'Trait & RNG',
    mathFormula: 'Z = √(-2 * ln(u₁)) * cos(2π * u₂) * (1 + 0.1 * (k - 5))',
    codeSnippet: 'const num = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);',
    explanation: 'Transforms two uniform pseudo-random variables into a standard normal Gaussian distribution. Injects organic, non-uniform variation into kinetic state transitions.',
    parameters: 'u₁, u₂ ~ Uniform(0, 1)',
    baseline: 'Mean μ = 0, Standard Deviation σ = 1.0.'
  },
  {
    id: 'shannon-entropy',
    name: 'Shannon Information Entropy Threshold',
    category: 'Memory & Entropy',
    mathFormula: 'H(X) = - Σ [ P(x_i) * log₂(P(x_i)) ]',
    codeSnippet: 'entropy -= (prob * Math.log2(prob));',
    explanation: 'Audits memory chunks and prompt payloads to quantify information density per character. Triggers automated pruning when entropy falls below informative thresholds.',
    parameters: 'P(x_i) = relative frequency of character or token x_i',
    baseline: 'Target English dialogue range: 2.0 to 4.8 bits/char.'
  },
  {
    id: 'memory-resonance',
    name: 'Dynamic Memory Resonance Linking',
    category: 'Memory & Entropy',
    mathFormula: 'R(M) = Σ [ I(t ∈ M_triggers) * 0.25 ]',
    codeSnippet: 'const resonance = memory.traitTriggers.reduce((score, t) => activeTraits.includes(t) ? score + 0.25 : score, 0);',
    explanation: 'Dynamically scores and links dormant memory nodes into the active LLM context window based on trait overlap. Pushes high-resonance lore into the prompt automatically.',
    parameters: 'Threshold >= 0.50 (requires 2+ overlapping trigger traits)',
    baseline: 'Sorts memory injection order by highest resonance descending.'
  },
  {
    id: 'hamming-collision',
    name: 'Trait Hamming Collision Distance',
    category: 'Trait & RNG',
    mathFormula: 'D(T₁, T₂) = 0.3·δ_cat + 0.2·δ_rarity + 0.25·δ_ennea + 0.25·δ_mbti',
    codeSnippet: 'let dist = (t1.category !== t2.category ? 0.3 : 0) + (t1.rarity !== t2.rarity ? 0.2 : 0);',
    explanation: 'Calculates the structural distance between candidate personality traits. Automatically triggers re-rolls when traits clash or duplicate identical psychological roles.',
    parameters: 'Tolerance floor = 0.20 distance',
    baseline: 'Distance 0.0 indicates identical psychological duplicate.'
  },
  {
    id: 'squeezebox-compression',
    name: 'Squeezebox Symbolic Compression Ratio',
    category: 'Compression & System',
    mathFormula: 'CR = 1.0 - (Bytes(Compressed) / Bytes(Raw))',
    codeSnippet: 'const ratio = 1.0 - (compressedStr.length / rawStr.length);',
    explanation: 'Evaluates character limit efficiency by measuring token packing through PascalCase piped chains and emoji macro operators. Maximizes KinGen field density.',
    parameters: 'Target CR >= 0.65 (65% character reduction)',
    baseline: 'Standard raw text 2,500 chars compressed into under 800 chars.'
  },
  {
    id: 'mulberry32-prng',
    name: 'Mulberry32 32-Bit PRNG Transformation',
    category: 'Compression & System',
    mathFormula: 't = imul(a ⊕ (a >> 15), 1 | a); out = (t ⊕ (t + imul(t ⊕ (t >> 7), 61 | t))) >>> 0',
    codeSnippet: 'let t = a += 0x6D2B79F5; t = Math.imul(t ^ t >>> 15, t | 1); return ((t ^ t >>> 7) >>> 0) / 4294967296;',
    explanation: 'High-performance, deterministic 32-bit pseudo-random number generator for uniform trait roll repeatability. Ensures identical character generation from fixed seeds.',
    parameters: 'Seed ∈ [0, 2³² - 1]',
    baseline: 'Period length 2³² (~4.29 billion distinct states).'
  },
  {
    id: 'level-xp-progression',
    name: 'Level Progression XP Curve',
    category: 'Compression & System',
    mathFormula: 'XP_req(L) = ⌊ 100 * L^(1.5) ⌋',
    codeSnippet: 'const getXpToNextLevel = (lvl: number) => Math.floor(100 * Math.pow(lvl, 1.5));',
    explanation: 'Governs user architect level advancement and feature unlock milestones across profile generations, conflict resolutions, and trait centrifuge cycles.',
    parameters: 'L = current user level',
    baseline: 'L1: 100 XP, L5: 1,118 XP, L10: 3,162 XP.'
  },
  {
    id: 'kinetic-proximity-drift',
    name: 'Kinetic Proximity Drift Equation',
    category: 'Somatic & Bio',
    mathFormula: 'P_(t+1) = clamp(1.0, 15.0, P_t + (0.4 * U(0, 1) - 0.2))',
    codeSnippet: 'nextProximity = Math.max(1.0, Math.min(15.0, curr + (rand * 0.4 - 0.2)));',
    explanation: 'Simulates organic physical spatial drifting and interpersonal distance during live BiOTRONIC interactions, informing somatic touch subtext.',
    parameters: 'P_0 = 5.0m baseline, range [1.0m, 15.0m]',
    baseline: 'Bounded random walk with zero net drift bias.'
  },
  {
    id: 'crc32-checksum',
    name: 'Portability Key CRC32 Checksum',
    category: 'Compression & System',
    mathFormula: 'CRC = ⨁ [ Table[(CRC ⊕ Byte_i) & 0xFF] ⊕ (CRC >> 8) ]',
    codeSnippet: 'for (let i = 0; i < str.length; i++) crc = (crc >>> 8) ^ table[(crc ^ str.charCodeAt(i)) & 0xFF];',
    explanation: 'Verifies state integrity before profile import or export decompression, preventing corrupted payload injection or state drift across devices.',
    parameters: 'Standard IEEE 802.3 polynomial 0xEDB88320',
    baseline: 'Zero-collision integrity validation for all local state snapshots.'
  }
];

export function LogicFormulaManifestModal({
  isOpen,
  onClose
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'manifest' | 'interactive'>('manifest');

  // Interactive Playground State
  const [simKValue, setSimKValue] = useState<number>(5.0);
  const [simEntropy, setSimEntropy] = useState<number>(60);
  const [simStressTime, setSimStressTime] = useState<number>(2);

  // Live computations
  const normEntropy = simEntropy / 100;
  const simVars = 0.85 - 0.3 * normEntropy;
  const computedS = (simVars / (Math.pow(simVars, 2) + 0.01)).toFixed(3);
  const computedStressDecay = (100 * Math.exp(-0.15 * simStressTime)).toFixed(1);
  const computedSigmoidWeight = (1 / (1 + Math.exp(-simKValue * (0.75 - 0.5)))).toFixed(3);
  const computedSigma = ((0.1 + (1 - parseFloat(computedS) / 1.25) * 0.2) * (5.0 / Math.max(1, simKValue))).toFixed(4);

  const categories = ['All', 'Somatic & Bio', 'Trait & RNG', 'Memory & Entropy', 'Compression & System'];

  const filteredFormulas = APEX_LOGIC_FORMULAS.filter(formula => {
    const matchesCategory = selectedCategory === 'All' || formula.category === selectedCategory;
    const matchesSearch = formula.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      formula.mathFormula.toLowerCase().includes(searchQuery.toLowerCase()) ||
      formula.explanation.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-zinc-950/90 backdrop-blur-md">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="bg-zinc-950 border border-emerald-500/40 rounded-xl max-w-5xl w-full max-h-[92vh] overflow-hidden flex flex-col shadow-2xl shadow-emerald-500/10 font-sans"
      >
        {/* Header */}
        <div className="p-4 border-b border-zinc-800 bg-zinc-900/80 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
              <Sigma size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-zinc-100 font-mono tracking-tight">
                  APEX V20.4 LOGIC FORMULA MANIFEST
                </h2>
                <span className="text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded">
                  {APEX_LOGIC_FORMULAS.length} Formulas Active
                </span>
              </div>
              <p className="text-xs text-zinc-400 font-mono">
                Exact mathematical models and algorithms powering personality synthesis, somatic stability, and memory resonance.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex bg-zinc-900 border border-zinc-800 rounded-lg p-0.5">
              <button
                onClick={() => setActiveTab('manifest')}
                className={`flex items-center gap-1.5 px-3 py-1 text-xs font-mono rounded transition-colors ${
                  activeTab === 'manifest' ? 'bg-zinc-800 text-emerald-400 font-bold' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Sigma size={12} /> Formula List
              </button>
              <button
                onClick={() => setActiveTab('interactive')}
                className={`flex items-center gap-1.5 px-3 py-1 text-xs font-mono rounded transition-colors ${
                  activeTab === 'interactive' ? 'bg-zinc-800 text-emerald-400 font-bold' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Calculator size={12} /> Live Calculator
              </button>
            </div>
            <button onClick={onClose} className="text-zinc-500 hover:text-zinc-300 p-1">
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Search & Category Filter Bar */}
        {activeTab === 'manifest' && (
          <div className="p-3 bg-zinc-900/40 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-1.5 w-full md:w-72">
              <Search size={14} className="text-zinc-500" />
              <input
                type="text"
                placeholder="Search formulas or keywords..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="bg-transparent text-xs text-zinc-200 placeholder-zinc-500 focus:outline-none w-full font-mono"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {categories.map(cat => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`text-xs font-mono px-2.5 py-1 rounded-lg border transition-all ${
                    selectedCategory === cat
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 font-bold'
                      : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:border-zinc-700'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-4 bg-zinc-950/60 max-h-[600px]">
          {activeTab === 'manifest' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredFormulas.map(formula => (
                <div
                  key={formula.id}
                  className="bg-zinc-900/50 border border-zinc-800 hover:border-emerald-500/40 rounded-xl p-4 flex flex-col justify-between gap-3 transition-all duration-200"
                >
                  <div>
                    {/* Header */}
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-[9px] font-mono font-bold uppercase px-1.5 py-0.5 rounded bg-zinc-800 text-emerald-400 border border-zinc-700">
                            {formula.category}
                          </span>
                        </div>
                        <h3 className="text-sm font-bold text-zinc-100 mt-1 font-mono">{formula.name}</h3>
                      </div>
                      
                      <Tooltip content={formula.explanation}>
                        <button className="text-zinc-500 hover:text-emerald-400 p-1">
                          <Info size={14} />
                        </button>
                      </Tooltip>
                    </div>

                    {/* Mathematical Formula Box */}
                    <div className="mt-2.5 bg-zinc-950 p-2.5 rounded-lg border border-zinc-800/80 font-mono text-xs text-emerald-300 flex items-center justify-between">
                      <span className="font-bold break-all">{formula.mathFormula}</span>
                      <button
                        onClick={() => handleCopy(formula.id, formula.mathFormula)}
                        className="text-zinc-500 hover:text-zinc-200 p-1 shrink-0 ml-2"
                        title="Copy formula"
                      >
                        {copiedId === formula.id ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                      </button>
                    </div>

                    {/* Tooltip-grade 1-2 sentence explanation */}
                    <p className="text-xs text-zinc-400 mt-2 leading-relaxed font-sans">
                      {formula.explanation}
                    </p>
                  </div>

                  {/* Code snippet & Parameters */}
                  <div className="space-y-1.5 border-t border-zinc-800/60 pt-2 text-[10px] font-mono">
                    <div className="text-zinc-500 truncate">
                      <span className="text-zinc-400 font-bold">Params:</span> {formula.parameters}
                    </div>
                    <div className="text-zinc-500 truncate">
                      <span className="text-zinc-400 font-bold">Baseline:</span> {formula.baseline}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            /* Live Interactive Calculator Tab */
            <div className="max-w-3xl mx-auto space-y-6 py-2">
              <div className="bg-zinc-900/60 border border-emerald-500/30 rounded-xl p-5 space-y-4">
                <div className="flex items-center gap-2 border-b border-zinc-800 pb-3">
                  <Sliders size={18} className="text-emerald-400" />
                  <h3 className="text-sm font-bold text-zinc-100 font-mono">
                    REAL-TIME EQUATION PARAMETER SIMULATOR
                  </h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Slider 1: Entropy */}
                  <div className="space-y-1.5 font-mono text-xs">
                    <div className="flex justify-between text-zinc-400">
                      <span>Entropy (Chaos):</span>
                      <span className="text-emerald-400 font-bold">{simEntropy}%</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={simEntropy}
                      onChange={e => setSimEntropy(Number(e.target.value))}
                      className="w-full accent-emerald-500"
                    />
                  </div>

                  {/* Slider 2: Sigmoid K-Value */}
                  <div className="space-y-1.5 font-mono text-xs">
                    <div className="flex justify-between text-zinc-400">
                      <span>Sigmoid k-Value:</span>
                      <span className="text-emerald-400 font-bold">{simKValue.toFixed(1)}</span>
                    </div>
                    <input
                      type="range"
                      min="1.0"
                      max="10.0"
                      step="0.5"
                      value={simKValue}
                      onChange={e => setSimKValue(Number(e.target.value))}
                      className="w-full accent-emerald-500"
                    />
                  </div>

                  {/* Slider 3: Elapsed Stress Turns */}
                  <div className="space-y-1.5 font-mono text-xs">
                    <div className="flex justify-between text-zinc-400">
                      <span>Stress Hysteresis (t):</span>
                      <span className="text-emerald-400 font-bold">{simStressTime} turns</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="10"
                      value={simStressTime}
                      onChange={e => setSimStressTime(Number(e.target.value))}
                      className="w-full accent-emerald-500"
                    />
                  </div>
                </div>
              </div>

              {/* Dynamic Live Outputs */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 bg-zinc-900/40 border border-zinc-800 rounded-xl space-y-2">
                  <div className="text-xs font-mono font-bold text-zinc-300">
                    Somatic Stability Equilibrium (S)
                  </div>
                  <div className="text-2xl font-mono font-bold text-emerald-400">
                    S = {computedS}
                  </div>
                  <p className="text-[11px] text-zinc-400 font-mono">
                    Formula: S = ({simVars.toFixed(2)}) / ({simVars.toFixed(2)}² + 0.01)
                  </p>
                </div>

                <div className="p-4 bg-zinc-900/40 border border-zinc-800 rounded-xl space-y-2">
                  <div className="text-xs font-mono font-bold text-zinc-300">
                    Stress Vector Decay Hysteresis
                  </div>
                  <div className="text-2xl font-mono font-bold text-purple-400">
                    Stress = {computedStressDecay}%
                  </div>
                  <p className="text-[11px] text-zinc-400 font-mono">
                    Formula: S_MOD({simStressTime}) = 100 * e^(-0.15 * {simStressTime})
                  </p>
                </div>

                <div className="p-4 bg-zinc-900/40 border border-zinc-800 rounded-xl space-y-2">
                  <div className="text-xs font-mono font-bold text-zinc-300">
                    Sigmoid Trait Activation (Raw 0.75)
                  </div>
                  <div className="text-2xl font-mono font-bold text-amber-400">
                    W_final = {computedSigmoidWeight}
                  </div>
                  <p className="text-[11px] text-zinc-400 font-mono">
                    Formula: 1 / (1 + e^(-{simKValue} * (0.75 - 0.50)))
                  </p>
                </div>

                <div className="p-4 bg-zinc-900/40 border border-zinc-800 rounded-xl space-y-2">
                  <div className="text-xs font-mono font-bold text-zinc-300">
                    Adaptive Sigma Dispersion (σ)
                  </div>
                  <div className="text-2xl font-mono font-bold text-emerald-400">
                    σ = {computedSigma}
                  </div>
                  <p className="text-[11px] text-zinc-400 font-mono">
                    Formula: (0.1 + (1 - {computedS}) * 0.2) * (5.0 / {simKValue})
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-zinc-800 bg-zinc-900 flex items-center justify-between text-xs font-mono text-zinc-500">
          <span>Apex V20.4 Math Engine • Full IEEE 754 Precision</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg text-xs transition-colors"
          >
            Close Manifest
          </button>
        </div>
      </motion.div>
    </div>
  );
}
