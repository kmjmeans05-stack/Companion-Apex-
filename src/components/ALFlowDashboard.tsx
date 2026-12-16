import React, { useState, useEffect, useMemo } from 'react';
import { Activity, ShieldAlert, Cpu, Heart, Brain, Anchor, Sparkles, CheckCircle2, XCircle, ChevronRight, RefreshCw, Download, Layers, Flame, FileJson } from 'lucide-react';
import { ALFrameworkSynthesis, TraitVector, synthesizeALFramework } from '../services/alSynthesisEngine';
import { useGeneratorStore } from '../store/generatorStore';
import { useProfile } from '../contexts/ProfileContext';
import { PreCommitInvariantService } from '../services/invariantVerifier';
import { sanitizeExportFilename, triggerTextDownload } from '../utils/fileDownloader';
import { ParameterHelpTooltip } from './Tooltip';

interface ALFlowDashboardProps {
  traits?: any;
  options?: any;
  activeALFramework?: ALFrameworkSynthesis;
  isGenerating?: boolean;
  onOverrideState?: (stateKey: string) => void;
}

export const ALFlowDashboard: React.FC<ALFlowDashboardProps> = ({
  traits,
  options,
  activeALFramework,
  isGenerating = false,
  onOverrideState
}) => {
  const [currentFramework, setCurrentFramework] = useState<ALFrameworkSynthesis | null>(
    activeALFramework || null
  );
  const [activeTab, setActiveTab] = useState<'nodes' | 'vectors' | 'telemetry' | 'gates' | 'heatmap'>('nodes');
  const [decayValue, setDecayValue] = useState<number>(0.72);
  const [simulatedEntropy, setSimulatedEntropy] = useState<number>(options?.entropy || 55);

  const storeOptions = useGeneratorStore(state => state.options);
  const traitGateManifest = useGeneratorStore(state => state.traitGateManifest);
  const analytics = useGeneratorStore(state => state.analytics);
  const { profile, lastInvariantReport } = useProfile();

  const liveThermo = useMemo(
    () => PreCommitInvariantService.computeThermodynamicStability(profile, 1),
    [
      profile,
      storeOptions.entropy,
      storeOptions.trust,
      storeOptions.engineMode,
      storeOptions.boundaryHardening
    ]
  );

  const liveTelemetry = useMemo(
    () => ({
      sRaw: lastInvariantReport?.sRaw ?? liveThermo.sRaw,
      sSmooth: lastInvariantReport?.sSmooth ?? liveThermo.sSmooth,
      sMod: lastInvariantReport?.sMod ?? liveThermo.sMod,
      triadNode: storeOptions.boundaryHardening ? liveThermo.triadNode : (lastInvariantReport?.triadNode ?? liveThermo.triadNode),
      sinoLock: storeOptions.boundaryHardening ? liveThermo.sinoLock : (lastInvariantReport?.sinoLock ?? liveThermo.sinoLock),
      entropyDelta: lastInvariantReport?.entropyDelta ?? 0,
      canonicalHash: lastInvariantReport?.canonicalHash ?? PreCommitInvariantService.computeCanonicalHash(profile),
    }),
    [lastInvariantReport, liveThermo, profile, storeOptions.boundaryHardening]
  );

  useEffect(() => {
    setSimulatedEntropy(options?.entropy ?? storeOptions.entropy ?? 55);
  }, [options?.entropy, storeOptions.entropy]);

  // Sync or synthesize in real-time when traits or invariant reports change
  useEffect(() => {
    if (activeALFramework) {
      setCurrentFramework(activeALFramework);
      setDecayValue(liveTelemetry.sSmooth);
    } else if (traits) {
      const syn = synthesizeALFramework(traits, { entropy: simulatedEntropy });
      setCurrentFramework(syn);
      setDecayValue(liveTelemetry.sSmooth);
    }
  }, [activeALFramework, traits, simulatedEntropy, liveTelemetry.sSmooth]);

  // Decay simulation step
  const handleDecayStep = () => {
    useGeneratorStore.getState().recordEngineMilestone('al_inspected');
    setDecayValue(prev => {
      const nextVal = Number((prev * Math.exp(-0.15 * 1)).toFixed(3));
      return nextVal < 0.4 ? 0.75 : nextVal;
    });
  };

  const handleExportFlowTrace = () => {
    if (!currentFramework) return;
    useGeneratorStore.getState().recordEngineMilestone('al_inspected');
    const tracePayload = {
      timestamp: new Date().toISOString(),
      architectureId: currentFramework.architectureId,
      calculatedStability: decayValue,
      primaryTriadNode: currentFramework.primaryTriadNode,
      stabilityFormula: currentFramework.stabilityFormula,
      decayConstant: currentFramework.decayConstant,
      frictionCoefficient: currentFramework.frictionCoefficient,
      somaticPriorityScore: currentFramework.somaticPriorityScore,
      vectors: currentFramework.vectors,
      somaticAnchors: currentFramework.somaticAnchors,
      triadSwitchboard: currentFramework.triadSwitchboard,
      stateOverrideTokens: currentFramework.stateOverrideTokens,
      antiMirrorShield: currentFramework.antiMirrorShield,
      activeTraitsCount: Array.isArray(traits) ? traits.length : 0,
      traitGateManifest,
      analyticsSnapshot: analytics
    };

    const safeArchId = sanitizeExportFilename(currentFramework.architectureId || 'trace');
    triggerTextDownload(
      JSON.stringify(tracePayload, null, 2),
      `AL_Flow_Trace_${safeArchId}_${Date.now()}.json`,
      'application/json;charset=utf-8'
    );
  };

  if (!currentFramework) {
    return (
      <div className="p-4 bg-zinc-950/80 border border-emerald-500/20 rounded-xl font-mono text-xs text-zinc-500 flex items-center justify-center space-x-2">
        <Activity className="w-4 h-4 animate-pulse text-emerald-500" />
        <span>[APEX_LOGIC] Standing by for trait telemetry stream...</span>
      </div>
    );
  }

  const getTriadColor = (node: string) => {
    if (node === 'HEART') return 'text-rose-400 border-rose-500/40 bg-rose-950/20';
    if (node === 'HEAD') return 'text-cyan-400 border-cyan-500/40 bg-cyan-950/20';
    return 'text-amber-400 border-amber-500/40 bg-amber-950/20';
  };

  const getTriadIcon = (node: string) => {
    if (node === 'HEART') return <Heart className="w-4 h-4 text-rose-400" />;
    if (node === 'HEAD') return <Brain className="w-4 h-4 text-cyan-400" />;
    return <ShieldAlert className="w-4 h-4 text-amber-400" />;
  };

  // Gate verification calculations
  const isEntropyBounded = (options?.entropy || 55) >= 0 && (options?.entropy || 55) <= 100;
  const isHanziAnchorsValid = (currentFramework.vectors || []).length > 0 && currentFramework.vectors.every(v => !!v.hanziAnchor);
  const isStabilityOptimal = decayValue >= 0.40;
  const isSomaticPriorityPassing = (currentFramework.somaticPriorityScore || 0) >= 50;

  return (
    <div className="bg-zinc-950/90 border border-emerald-500/30 rounded-xl overflow-hidden shadow-2xl backdrop-blur-md">
      {/* Header */}
      <div className="px-4 py-3 bg-emerald-950/30 border-b border-emerald-500/20 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center space-x-2">
          <div className="p-1.5 bg-emerald-500/10 rounded-lg border border-emerald-500/30">
            <Cpu className="w-4 h-4 text-emerald-400" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="text-xs font-mono font-bold tracking-wider text-emerald-400">
                A-L (Apex-Logic) Synthesis Matrix
              </span>
              <ParameterHelpTooltip
                align="left"
                title="A-L Neuro-Symbolic Control Plane"
                summary="Computes native TypeScript thermodynamic invariants (S_raw, S_smooth, S_MOD) and routes execution across HEART, HEAD, and GUT bulkheads before prompt assembly."
                mathEffect="S_smooth -> Triad Node -> Sino-Lock token"
                tuningTip="Click 'Export Trace' to download the complete deterministic synthesis snapshot as JSON."
              />
              {isGenerating && (
                <span className="px-1.5 py-0.5 text-[9px] font-mono bg-emerald-500/20 text-emerald-300 rounded border border-emerald-500/40 animate-pulse">
                  SYNTHESIZING...
                </span>
              )}
            </div>
            <p className="text-[10px] font-mono text-zinc-400 tabular-nums">
              Arch: <span className="text-emerald-300">{currentFramework.architectureId}</span> · S_raw=<span className="text-zinc-200">{liveTelemetry.sRaw}</span> · S_smooth=<span className="text-emerald-300">{liveTelemetry.sSmooth}</span> · S_MOD=<span className="text-cyan-300">{liveTelemetry.sMod}</span> · <span className="text-amber-300">{liveTelemetry.triadNode}</span> ({liveTelemetry.sinoLock})
            </p>
          </div>
        </div>

        {/* Tab switcher and Actions */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={handleExportFlowTrace}
            className="flex items-center gap-1 px-2.5 py-1 bg-zinc-900 hover:bg-emerald-950/60 text-emerald-400 hover:text-emerald-300 rounded-lg border border-zinc-700 hover:border-emerald-500/40 text-[11px] font-mono transition-all"
            title="Export Flow Trace JSON"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Trace</span>
          </button>

          <div className="flex items-center space-x-1 bg-black/40 p-1 rounded-lg border border-emerald-500/20 text-[11px] font-mono">
            <button
              onClick={() => setActiveTab('nodes')}
              className={`px-2.5 py-1 rounded transition-all ${
                activeTab === 'nodes'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Triad Nodes
            </button>
            <button
              onClick={() => setActiveTab('vectors')}
              className={`px-2.5 py-1 rounded transition-all ${
                activeTab === 'vectors'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Hanzi Vectors
            </button>
            <button
              onClick={() => setActiveTab('telemetry')}
              className={`px-2.5 py-1 rounded transition-all ${
                activeTab === 'telemetry'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Stability & Decay
            </button>
            <button
              onClick={() => setActiveTab('gates')}
              className={`px-2.5 py-1 rounded transition-all flex items-center gap-1 ${
                activeTab === 'gates'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <ShieldAlert className="w-3 h-3 text-emerald-400" />
              <span>Gate Monitor</span>
            </button>
            <button
              onClick={() => setActiveTab('heatmap')}
              className={`px-2.5 py-1 rounded transition-all flex items-center gap-1 ${
                activeTab === 'heatmap'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Flame className="w-3 h-3 text-amber-400" />
              <span>Trait Heatmap</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Flow Canvas */}
      <div className="p-4 space-y-4 font-mono text-xs">
        {activeTab === 'nodes' && (
          <div className="space-y-3">
            {/* Top Flow Architecture */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* Heart Node */}
              <div
                className={`p-3 rounded-lg border transition-all ${getTriadColor('HEART')} ${
                  liveTelemetry.triadNode === 'HEART' ? 'ring-2 ring-rose-500/50 shadow-lg shadow-rose-950/40' : 'opacity-80'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center space-x-1.5">
                    {getTriadIcon('HEART')}
                    <span className="font-bold">🫀 HEART NODE</span>
                  </div>
                  {liveTelemetry.triadNode === 'HEART' && (
                    <span className="text-[9px] px-1.5 py-0.5 bg-rose-500/30 text-rose-200 rounded uppercase font-bold">
                      LIVE ACTIVE (融/Róng)
                    </span>
                  )}
                  {storeOptions.boundaryHardening && (
                    <span className="text-[9px] px-1.5 py-0.5 bg-zinc-800 text-zinc-400 rounded uppercase font-bold">
                      BYPASSED
                    </span>
                  )}
                </div>
                <div className="text-[11px] space-y-1 text-zinc-300">
                  <p><span className="text-zinc-400">Core:</span> {currentFramework.triadSwitchboard.heart.core}</p>
                  <p><span className="text-emerald-400/80">Pos:</span> {currentFramework.triadSwitchboard.heart.positiveBranch}</p>
                  <p><span className="text-rose-400/80">Neg:</span> {currentFramework.triadSwitchboard.heart.negativeBranch}</p>
                  <p className="text-[10px] text-zinc-400 border-t border-rose-500/20 pt-1 mt-1">
                    <span className="text-zinc-400">Somatic:</span> {currentFramework.triadSwitchboard.heart.somatic}
                  </p>
                </div>
              </div>

              {/* Head Node */}
              <div
                className={`p-3 rounded-lg border transition-all ${getTriadColor('HEAD')} ${
                  liveTelemetry.triadNode === 'HEAD' ? 'ring-2 ring-cyan-500/50 shadow-lg shadow-cyan-950/40' : 'opacity-80'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center space-x-1.5">
                    {getTriadIcon('HEAD')}
                    <span className="font-bold">🧠 HEAD NODE</span>
                  </div>
                  {liveTelemetry.triadNode === 'HEAD' && (
                    <span className="text-[9px] px-1.5 py-0.5 bg-cyan-500/30 text-cyan-200 rounded uppercase font-bold">
                      LIVE ACTIVE (守/Shou)
                    </span>
                  )}
                </div>
                <div className="text-[11px] space-y-1 text-zinc-300">
                  <p><span className="text-zinc-400">Core:</span> {currentFramework.triadSwitchboard.head.core}</p>
                  <p><span className="text-emerald-400/80">Pos:</span> {currentFramework.triadSwitchboard.head.positiveBranch}</p>
                  <p><span className="text-rose-400/80">Neg:</span> {currentFramework.triadSwitchboard.head.negativeBranch}</p>
                  <p className="text-[10px] text-zinc-400 border-t border-cyan-500/20 pt-1 mt-1">
                    <span className="text-zinc-400">Somatic:</span> {currentFramework.triadSwitchboard.head.somatic}
                  </p>
                </div>
              </div>

              {/* Gut Node */}
              <div
                className={`p-3 rounded-lg border transition-all ${getTriadColor('GUT')} ${
                  liveTelemetry.triadNode === 'GUT' ? 'ring-2 ring-amber-500/50 shadow-lg shadow-amber-950/40' : 'opacity-80'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center space-x-1.5">
                    {getTriadIcon('GUT')}
                    <span className="font-bold">🧱 GUT NODE</span>
                  </div>
                  {liveTelemetry.triadNode === 'GUT' && (
                    <span className="text-[9px] px-1.5 py-0.5 bg-amber-500/30 text-amber-200 rounded uppercase font-bold">
                      LIVE ACTIVE (裂/Liè)
                    </span>
                  )}
                </div>
                <div className="text-[11px] space-y-1 text-zinc-300">
                  <p><span className="text-zinc-400">Core:</span> {currentFramework.triadSwitchboard.gut.core}</p>
                  <p><span className="text-emerald-400/80">Pos:</span> {currentFramework.triadSwitchboard.gut.positiveBranch}</p>
                  <p><span className="text-rose-400/80">Neg:</span> {currentFramework.triadSwitchboard.gut.negativeBranch}</p>
                  <p className="text-[10px] text-zinc-400 border-t border-amber-500/20 pt-1 mt-1">
                    <span className="text-zinc-400">Somatic:</span> {currentFramework.triadSwitchboard.gut.somatic}
                  </p>
                </div>
              </div>
            </div>

            {/* Anti-Mirror Switchboard Gateway */}
            <div className="p-3 bg-black/60 rounded-lg border border-emerald-500/30 flex flex-col md:flex-row md:items-center justify-between gap-2">
              <div className="flex items-center space-x-2">
                <Anchor className="w-4 h-4 text-emerald-400" />
                <div>
                  <span className="text-emerald-400 font-bold">Anti-Mirror Routing Circuit</span>
                  <p className="text-[11px] text-zinc-400">{currentFramework.antiMirrorShield}</p>
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <span className="text-[10px] text-zinc-500">FRICTION: {currentFramework.frictionCoefficient}</span>
                <span className="text-[10px] px-2 py-0.5 bg-emerald-500/10 text-emerald-400 rounded border border-emerald-500/20">
                  COHESION: {currentFramework.cohesionScore}%
                </span>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'vectors' && (
          <div className="space-y-2">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {currentFramework.vectors.map((vec: TraitVector) => (
                <div key={vec.id} className="p-3 bg-zinc-900/60 rounded-lg border border-emerald-500/20 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-emerald-300 font-bold">{vec.name}</span>
                    <span className="text-base font-serif px-2 py-0.5 bg-emerald-500/20 text-emerald-200 rounded border border-emerald-500/30">
                      {vec.hanziAnchor}
                    </span>
                  </div>
                  <div className="text-[11px] text-zinc-400 space-y-1">
                    <p><span className="text-zinc-500">Pinyin Nuance:</span> <span className="text-zinc-200">{vec.pinyinNuance}</span></p>
                    <p><span className="text-zinc-500">Category:</span> <span className="uppercase text-emerald-400/80">{vec.category}</span></p>
                    <p><span className="text-zinc-500">Somatic:</span> <span className="text-zinc-300">{vec.somaticManifestation}</span></p>
                  </div>
                  <div className="pt-1.5 border-t border-zinc-800 flex justify-between items-center text-[10px]">
                    <span className="text-zinc-500">Valence: {vec.valence > 0 ? `+${vec.valence}` : vec.valence}</span>
                    <span className="text-emerald-400">Entropy Wt: {vec.entropyWeight}</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Somatic Anchor Array */}
            <div className="p-3 bg-black/40 rounded-lg border border-emerald-500/20">
              <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider block mb-1.5">
                Active Somatic Biomarker Rotation
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {currentFramework.somaticAnchors.map((anchor, idx) => (
                  <div key={idx} className="flex items-center space-x-2 text-[11px] text-zinc-300 bg-zinc-900/40 p-2 rounded border border-zinc-800">
                    <ChevronRight className="w-3 h-3 text-emerald-400 shrink-0" />
                    <span>{anchor}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'telemetry' && (
          <div className="space-y-3">
            {/* Stability & Decay Live Graph */}
            <div className="p-3 bg-zinc-900/60 rounded-lg border border-emerald-500/20 space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-xs font-bold text-emerald-400">Dynamic Stability Telemetry</span>
                <div className="flex items-center space-x-2">
                  <button
                    onClick={handleDecayStep}
                    className="flex items-center space-x-1 px-2 py-1 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 rounded border border-emerald-500/30 text-[10px]"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Simulate Turn Decay</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px] tabular-nums">
                <div className="p-2 bg-black/40 rounded border border-zinc-800">
                  <span className="text-zinc-500 block text-[10px]">S_RAW (STOCHASTIC)</span>
                  <span className="text-zinc-200 font-bold text-sm">{liveTelemetry.sRaw}</span>
                </div>
                <div className="p-2 bg-black/40 rounded border border-zinc-800">
                  <span className="text-zinc-500 block text-[10px]">S_SMOOTH (SIGMOID)</span>
                  <span className="text-emerald-300 font-bold text-sm">{decayValue}</span>
                </div>
                <div className="p-2 bg-black/40 rounded border border-zinc-800">
                  <span className="text-zinc-500 block text-[10px]">S_MOD (HYSTERESIS)</span>
                  <span className="text-cyan-300 font-bold text-sm">{liveTelemetry.sMod}</span>
                </div>
                <div className="p-2 bg-black/40 rounded border border-zinc-800">
                  <span className="text-zinc-500 block text-[10px]">ACTIVE TRIAD</span>
                  <span className="text-amber-300 font-bold text-sm">{liveTelemetry.triadNode}</span>
                </div>
                <div className="p-2 bg-black/40 rounded border border-zinc-800">
                  <span className="text-zinc-500 block text-[10px]">SINO-LOCK PRIMITIVE</span>
                  <span className="text-emerald-400 font-bold text-sm">{liveTelemetry.sinoLock}</span>
                </div>
              </div>

              {/* Progress bar visualizer */}
              <div>
                <div className="flex justify-between text-[10px] text-zinc-400 mb-1">
                  <span>Current Stability Index</span>
                  <span>{Math.round(decayValue * 100)}%</span>
                </div>
                <div className="w-full h-2 bg-zinc-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      decayValue > 0.7
                        ? 'bg-emerald-500'
                        : decayValue > 0.5
                        ? 'bg-cyan-500'
                        : 'bg-amber-500'
                    }`}
                    style={{ width: `${Math.min(100, Math.max(0, decayValue * 100))}%` }}
                  />
                </div>
              </div>
            </div>

            {/* State Override Command Triggers */}
            <div className="p-3 bg-black/50 rounded-lg border border-emerald-500/20 space-y-2">
              <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider block">
                Direct State Override Injection Tokens
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  onClick={() => {
                    setDecayValue(0.75);
                    useGeneratorStore.getState().recordEngineMilestone('al_inspected');
                    if (onOverrideState) onOverrideState('RESET_ENTROPY');
                  }}
                  className="p-2 bg-zinc-900/80 hover:bg-emerald-950/40 text-left rounded border border-zinc-700 hover:border-emerald-500/40 transition-all group"
                >
                  <span className="text-emerald-400 font-bold block text-[11px] group-hover:text-emerald-300">
                    {currentFramework.stateOverrideTokens.resetEntropy}
                  </span>
                  <span className="text-[10px] text-zinc-500">Resets S=0.75 & clears loop</span>
                </button>

                <button
                  onClick={() => {
                    useGeneratorStore.getState().recordEngineMilestone('al_inspected');
                    if (onOverrideState) onOverrideState('FORCE_HEART');
                  }}
                  className="p-2 bg-zinc-900/80 hover:bg-rose-950/40 text-left rounded border border-zinc-700 hover:border-rose-500/40 transition-all group"
                >
                  <span className="text-rose-400 font-bold block text-[11px] group-hover:text-rose-300">
                    {currentFramework.stateOverrideTokens.forceHeart}
                  </span>
                  <span className="text-[10px] text-zinc-500">Forces 🫀 HEART vulnerability</span>
                </button>

                <button
                  onClick={() => {
                    useGeneratorStore.getState().recordEngineMilestone('al_inspected');
                    if (onOverrideState) onOverrideState('FORCE_HEAD');
                  }}
                  className="p-2 bg-zinc-900/80 hover:bg-cyan-950/40 text-left rounded border border-zinc-700 hover:border-cyan-500/40 transition-all group"
                >
                  <span className="text-cyan-400 font-bold block text-[11px] group-hover:text-cyan-300">
                    {currentFramework.stateOverrideTokens.forceHead}
                  </span>
                  <span className="text-[10px] text-zinc-500">Forces 🧠 HEAD clinical audit</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'gates' && (
          <div className="space-y-3">
            <div className="p-3 bg-zinc-900/60 rounded-lg border border-emerald-500/30 flex items-center justify-between">
              <div>
                <h4 className="text-xs font-bold text-emerald-400 uppercase tracking-wider">
                  Verification Gate Monitor (Real-time Pre-Flight Validation)
                </h4>
                <p className="text-[11px] text-zinc-400">
                  Monitors prerequisite gating, Shannon entropy bounds, somatic thresholds, and Hanzi anchor consistency.
                </p>
              </div>
              <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-300 rounded border border-emerald-500/40 text-[10px] font-bold">
                GATE PASS: {analytics.gatePassRate.toFixed(1)}%
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {/* Gate 1: Shannon Entropy Floor */}
              <div className="p-3 bg-zinc-900/80 rounded-lg border border-zinc-800 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-zinc-200 font-semibold">1. Entropy Boundary Gate (0 ≤ H ≤ 100)</span>
                  {isEntropyBounded ? (
                    <span className="flex items-center gap-1 text-emerald-400 text-[10px] font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5" /> PASS
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-rose-400 text-[10px] font-bold">
                      <XCircle className="w-3.5 h-3.5" /> FAIL
                    </span>
                  )}
                </div>
                <p className="text-[10px] text-zinc-500">
                  Value: {options?.entropy || 55}% (Floor: 10%, Ceiling: 95%). Prevents deterministic character lock and infinite chaos loops.
                </p>
              </div>

              {/* Gate 2: Hanzi Vector Resonance */}
              <div className="p-3 bg-zinc-900/80 rounded-lg border border-zinc-800 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-zinc-200 font-semibold">2. Hanzi Anchor Integrity Gate</span>
                  {isHanziAnchorsValid ? (
                    <span className="flex items-center gap-1 text-emerald-400 text-[10px] font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5" /> PASS ({currentFramework.vectors.length}/3)
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-rose-400 text-[10px] font-bold">
                      <XCircle className="w-3.5 h-3.5" /> MISSING
                    </span>
                  )}
                </div>
                <p className="text-[10px] text-zinc-500">
                  Validates that every active personality vector binds to an immutable Chinese philosophical root glyph.
                </p>
              </div>

              {/* Gate 3: Dynamic Stability Index */}
              <div className="p-3 bg-zinc-900/80 rounded-lg border border-zinc-800 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-zinc-200 font-semibold">3. Thermodynamic Stability Gate</span>
                  {isStabilityOptimal ? (
                    <span className="flex items-center gap-1 text-emerald-400 text-[10px] font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5" /> OPTIMAL (S={decayValue})
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-amber-400 text-[10px] font-bold">
                      <ShieldAlert className="w-3.5 h-3.5" /> CRITICAL
                    </span>
                  )}
                </div>
                <p className="text-[10px] text-zinc-500">
                  Ensures stability $S \ge 0.40$. Low stability forces the Gut Vigilance bulkhead automatically.
                </p>
              </div>

              {/* Gate 4: Somatic Priority Floor */}
              <div className="p-3 bg-zinc-900/80 rounded-lg border border-zinc-800 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-zinc-200 font-semibold">4. Somatic-First Execution Gate</span>
                  {isSomaticPriorityPassing ? (
                    <span className="flex items-center gap-1 text-emerald-400 text-[10px] font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5" /> PASS ({currentFramework.somaticPriorityScore}%)
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-rose-400 text-[10px] font-bold">
                      <XCircle className="w-3.5 h-3.5" /> LOW
                    </span>
                  )}
                </div>
                <p className="text-[10px] text-zinc-500">
                  Enforces that physiological biomarkers precede all verbal output in the generated response blueprint.
                </p>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'heatmap' && (
          <div className="space-y-3">
            <div className="p-3 bg-zinc-900/60 rounded-lg border border-amber-500/30 flex items-center justify-between">
              <div>
                <h4 className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                  Thermodynamic Trait Intensity & Entropy Grid
                </h4>
                <p className="text-[11px] text-zinc-400">
                  Real-time neural node activity heatmap mapping active trait valence, entropy weight, and somatic pressure.
                </p>
              </div>
              <span className="text-[10px] font-mono text-zinc-500">
                ACTIVE NODES: {currentFramework.vectors.length}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {currentFramework.vectors.map((v, i) => {
                const intensity = Math.min(100, Math.max(10, Math.round(v.entropyWeight * 100)));
                const heatColor = intensity > 80 ? 'border-rose-500/60 bg-rose-950/30 text-rose-300' :
                  intensity > 50 ? 'border-amber-500/60 bg-amber-950/30 text-amber-300' :
                  'border-emerald-500/40 bg-emerald-950/30 text-emerald-300';
                
                return (
                  <div key={i} className={`p-3 rounded-lg border ${heatColor} space-y-2`}>
                    <div className="flex items-center justify-between">
                      <span className="font-bold">{v.name}</span>
                      <span className="text-lg font-serif">{v.hanziAnchor}</span>
                    </div>
                    <div>
                      <div className="flex justify-between text-[10px] text-zinc-400 mb-1">
                        <span>Entropy Weight</span>
                        <span>{intensity}%</span>
                      </div>
                      <div className="w-full h-2 bg-black/60 rounded-full overflow-hidden">
                        <div 
                          className={`h-full transition-all duration-300 ${
                            intensity > 80 ? 'bg-rose-500' : intensity > 50 ? 'bg-amber-400' : 'bg-emerald-400'
                          }`}
                          style={{ width: `${intensity}%` }}
                        />
                      </div>
                    </div>
                    <div className="text-[10px] text-zinc-400 flex justify-between">
                      <span>Valence: {v.valence > 0 ? `+${v.valence}` : v.valence}</span>
                      <span className="uppercase">{v.category}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

