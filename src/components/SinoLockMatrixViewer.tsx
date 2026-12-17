import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { 
  Cpu, 
  Search, 
  Sliders, 
  Sparkles, 
  Activity, 
  ShieldAlert, 
  Heart, 
  Brain, 
  Shield, 
  Copy, 
  Check, 
  Layers, 
  Flame, 
  Filter, 
  BookOpen, 
  Zap, 
  Info,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  Link2,
  Radio,
  Trash2,
  Pause,
  Play
} from 'lucide-react';
import { 
  SINO_LOCK_CALIBRATION_MATRIX, 
  MASTER_SOVEREIGN_SEVEN, 
  RADICAL_CLUSTERS, 
  SinoLockEntry, 
  calculateStochasticStability, 
  querySinoLocks 
} from '../data/sinoLockCalibrationMatrix';
import { useProfile } from '../contexts/ProfileContext';
import {
  useGeneratorStore,
  mergeTraitGatingConfig,
  BulkheadDriftTelemetryEntry,
} from '../store/generatorStore';
import { PreCommitInvariantService } from '../services/invariantVerifier';
import { copyTextSafe } from '../utils/fileDownloader';
import { ParameterHelpTooltip } from './Tooltip';
import { SinoHysteresisTelemetryInspector } from './SinoHysteresisTelemetryInspector';
import { SinoLockTelemetryCard } from './SinoLockTelemetryCard';
import { openHysteresisDrawerWithSinoHighlight } from '../utils/telemetryBus';

export function SinoLockMatrixViewer() {
  const { profile, handleSetProfile, lastInvariantReport } = useProfile();
  const options = useGeneratorStore((state) => state.options);
  const setOptions = useGeneratorStore((state) => state.setOptions);
  const rngOptions = useGeneratorStore((state) => state.rngOptions);
  const sinoLockDriftLog = useGeneratorStore((state) => state.sinoLockDriftLog);
  const appendBulkheadDriftLog = useGeneratorStore((state) => state.appendBulkheadDriftLog);
  const clearBulkheadDriftLog = useGeneratorStore((state) => state.clearBulkheadDriftLog);
  const recordEngineMilestone = useGeneratorStore((state) => state.recordEngineMilestone);

  const mergedGating = useMemo(
    () => mergeTraitGatingConfig(rngOptions?.traitGating),
    [rngOptions?.traitGating]
  );

  const liveThermo = useMemo(
    () => PreCommitInvariantService.computeThermodynamicStability(profile, 1),
    [profile, options.entropy, options.trust, options.engineMode, options.boundaryHardening]
  );

  const liveInvariants = useMemo(
    () => ({
      sRaw: lastInvariantReport?.sRaw ?? liveThermo.sRaw,
      sSmooth: lastInvariantReport?.sSmooth ?? liveThermo.sSmooth,
      sMod: lastInvariantReport?.sMod ?? liveThermo.sMod,
      triadNode: options.boundaryHardening ? liveThermo.triadNode : (lastInvariantReport?.triadNode ?? liveThermo.triadNode),
      sinoLock: options.boundaryHardening ? liveThermo.sinoLock : (lastInvariantReport?.sinoLock ?? liveThermo.sinoLock),
      proposedEntropy: lastInvariantReport?.proposedEntropy ?? liveThermo.entropyNorm,
    }),
    [lastInvariantReport, liveThermo, options.boundaryHardening]
  );

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedTriad, setSelectedTriad] = useState<string>('ALL');
  const [selectedCluster, setSelectedCluster] = useState<string>('ALL');
  const [activeView, setActiveView] = useState<'matrix' | 'master_7' | 'radical_clusters' | 'stochastic_lab'>('matrix');
  const [expandedRow, setExpandedRow] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [boundId, setBoundId] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [syncLabWithProfile, setSyncLabWithProfile] = useState<boolean>(true);
  const [isDriftLoggingActive, setIsDriftLoggingActive] = useState<boolean>(true);
  const [isDriftLogExpanded, setIsDriftLogExpanded] = useState<boolean>(true);
  const [driftBulkheadFilter, setDriftBulkheadFilter] = useState<
    'ALL' | 'HEAD' | 'GUT' | 'STRUCTURAL' | 'FAILSAFE'
  >('ALL');
  const prevStabilityRef = useRef<number>(liveInvariants.sSmooth);

  // Stochastic Simulator State bound to active profile invariants by default
  const [trust, setTrust] = useState<number>(options.trust ?? 65);
  const [validation, setValidation] = useState<number>(80);
  const [entropy, setEntropy] = useState<number>(Math.round(liveInvariants.proposedEntropy * 100) || options.entropy || 35);
  const [abandonment, setAbandonment] = useState<number>(20);
  const [closeness, setCloseness] = useState<number>(60);

  useEffect(() => {
    if (syncLabWithProfile) {
      setTrust(options.trust ?? 50);
      setEntropy(Math.round((liveInvariants.proposedEntropy ?? (options.entropy || 60) / 100) * 100));
    }
  }, [syncLabWithProfile, options.trust, options.entropy, liveInvariants.proposedEntropy]);

  // Real-time calculation of S-Index
  const stabilityResult = calculateStochasticStability(trust, validation, entropy, abandonment, closeness);

  const emitSecondaryBulkheadDriftSample = useCallback(
    (
      trigger: BulkheadDriftTelemetryEntry['trigger'],
      overrideLock?: string,
      overrideS?: { sRaw: number; sSmooth: number; sMod: number }
    ) => {
      const thresholds = mergedGating.secondaryBulkheadThresholds!;
      const thermo = mergedGating.thermodynamics!;
      const sRawVal = overrideS?.sRaw ?? liveInvariants.sRaw;
      const sSmoothVal = overrideS?.sSmooth ?? liveInvariants.sSmooth;
      const sModVal = overrideS?.sMod ?? liveInvariants.sMod;

      const signedDelta = Number((sSmoothVal - prevStabilityRef.current).toFixed(4));
      prevStabilityRef.current = sSmoothVal;

      const structuralGap = Math.abs(sSmoothVal - sModVal);
      const heartBaselineGap = Math.max(0, thermo.heartFlowStabilityCutoff - sSmoothVal);
      const driftMagnitude = Math.max(Math.abs(signedDelta), structuralGap, heartBaselineGap * 0.5);
      const driftPercent = Number(Math.min(100, driftMagnitude * 100).toFixed(1));

      const primaryBulkhead: 'HEART' | 'HEAD' | 'GUT' =
        sSmoothVal >= thermo.heartFlowStabilityCutoff
          ? 'HEART'
          : sSmoothVal < thermo.gutLockStabilityCutoff
            ? 'GUT'
            : 'HEAD';

      let secondaryBulkhead: 'HEAD' | 'GUT' | 'STRUCTURAL' | 'FAILSAFE' = 'HEAD';
      let somaticVector = 'Isometric analytical scan · 16 BPM';
      if (driftMagnitude >= thresholds.failsafeDriftCutoff || sModVal < 0.22) {
        secondaryBulkhead = 'FAILSAFE';
        somaticVector = 'Terminal truth anchor · sensory tunneling clamp';
      } else if (structuralGap >= thresholds.structuralDriftCutoff || Math.abs(signedDelta) >= thresholds.structuralDriftCutoff) {
        secondaryBulkhead = 'STRUCTURAL';
        somaticVector = 'Hysteresis slew divergence · posture lock hold';
      } else if (sSmoothVal < thresholds.gutMax) {
        secondaryBulkhead = 'GUT';
        somaticVector = 'Masseter clench · 3-turn asymmetric recovery tax';
      } else if (sSmoothVal >= thresholds.headMin) {
        secondaryBulkhead = 'HEAD';
        somaticVector = 'Clavicular shallow breath · clinical decoupling';
      }

      const severity: 'NOMINAL' | 'ELEVATED' | 'CRITICAL' =
        secondaryBulkhead === 'FAILSAFE' || driftPercent >= 25
          ? 'CRITICAL'
          : secondaryBulkhead === 'GUT' || secondaryBulkhead === 'STRUCTURAL' || driftPercent >= 12
            ? 'ELEVATED'
            : 'NOMINAL';

      const now = new Date();
      const timestamp = `${now.toTimeString().slice(0, 8)}.${String(now.getMilliseconds()).padStart(3, '0')}`;

      appendBulkheadDriftLog({
        timestamp,
        trigger,
        primaryBulkhead,
        secondaryBulkhead,
        sRaw: Number(sRawVal.toFixed(4)),
        sSmooth: Number(sSmoothVal.toFixed(4)),
        sMod: Number(sModVal.toFixed(4)),
        driftDelta: signedDelta,
        driftPercent,
        activeSinoLock: overrideLock || liveInvariants.sinoLock,
        severity,
        somaticVector,
      });
    },
    [appendBulkheadDriftLog, liveInvariants, mergedGating]
  );

  // Real-time automatic telemetry logging on engine invariant or gating threshold deltas
  useEffect(() => {
    if (!isDriftLoggingActive) return;
    emitSecondaryBulkheadDriftSample('ENGINE_DELTA');
  }, [
    isDriftLoggingActive,
    liveInvariants.sSmooth,
    liveInvariants.sMod,
    liveInvariants.triadNode,
    liveInvariants.sinoLock,
    mergedGating.deterministicGatingMode,
    mergedGating.customNoiseFloor,
    mergedGating.secondaryBulkheadThresholds?.structuralDriftCutoff,
    mergedGating.secondaryBulkheadThresholds?.failsafeDriftCutoff,
  ]);

  const secondaryBulkheadMetrics = useMemo(() => {
    const bulkheads: Array<'HEAD' | 'GUT' | 'STRUCTURAL' | 'FAILSAFE'> = [
      'HEAD',
      'GUT',
      'STRUCTURAL',
      'FAILSAFE',
    ];
    return bulkheads.map((bh) => {
      const entries = (sinoLockDriftLog || []).filter((e) => e.secondaryBulkhead === bh);
      const latest = entries[0];
      const peakDrift = entries.reduce((max, item) => Math.max(max, item.driftPercent), 0);
      return {
        bulkhead: bh,
        count: entries.length,
        latestDrift: latest ? latest.driftPercent : 0,
        peakDrift: Number(peakDrift.toFixed(1)),
        severity: latest?.severity || 'NOMINAL',
      };
    });
  }, [sinoLockDriftLog]);

  const filteredDriftLog = useMemo(() => {
    const list = sinoLockDriftLog || [];
    if (driftBulkheadFilter === 'ALL') return list;
    return list.filter((e) => e.secondaryBulkhead === driftBulkheadFilter);
  }, [sinoLockDriftLog, driftBulkheadFilter]);

  // Filter matrix
  const filteredLocks = querySinoLocks(searchQuery).filter(entry => {
    if (selectedTriad !== 'ALL' && entry.triadNode !== selectedTriad) return false;
    if (selectedCluster !== 'ALL' && entry.radicalCluster !== selectedCluster) return false;
    return true;
  });

  const showNotice = (msg: string) => {
    setActionNotice(msg);
    setTimeout(() => setActionNotice(null), 3200);
  };

  const handleCopySnippet = async (entry: SinoLockEntry) => {
    const snippet = `[SINO_LOCK: ${entry.hanzi} (${entry.pinyin})] 
• Category: ${entry.category} | Triad: ${entry.triadNode}
• Duality Poles: |ψ⟩ = α|${entry.dualityPoleA}⟩ + β|${entry.dualityPoleB}⟩
• Thresholds: [Optimal: ${entry.optimalThreshold}] [Anxious: ${entry.anxiousThreshold}] [Shadow: ${entry.shadowThreshold}]
• Somatic Sequence: ${entry.somaticSequence}`;

    await copyTextSafe(snippet);
    recordEngineMilestone('sino_calibrated');
    setCopiedId(entry.id);
    showNotice(`Copied ${entry.hanzi} (${entry.pinyin}) specification to clipboard.`);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleBindLockToProfile = (entry: SinoLockEntry) => {
    const directiveTag = `[SINO_LOCK: ${entry.hanzi} (${entry.pinyin}) | TRIAD:${entry.triadNode} | |ψ⟩=α|${entry.dualityPoleA}⟩+β|${entry.dualityPoleB}⟩ | SOMATIC:${entry.somaticSequence}]`;

    const existingConfigs = options.systemConfigs || {};
    setOptions({
      systemConfigs: {
        ...existingConfigs,
        sino_semantic_lock: {
          ...(existingConfigs.sino_semantic_lock || {}),
          primaryGlyph: `${entry.hanzi} (${entry.pinyin})`,
          dualityPoleA: entry.dualityPoleA,
          dualityPoleB: entry.dualityPoleB,
          triadNode: entry.triadNode,
        },
      },
    });

    if (profile) {
      const currentDirective = String(profile.responseDirective || '').trim();
      const hasExistingLock = /\[SINO_LOCK:[^\]]*\]/.test(currentDirective);
      const updatedDirective = hasExistingLock
        ? currentDirective.replace(/\[SINO_LOCK:[^\]]*\]/, directiveTag)
        : currentDirective
        ? `${directiveTag}\n${currentDirective}`
        : directiveTag;

      handleSetProfile(
        {
          ...profile,
          responseDirective: updatedDirective,
        },
        false,
        true
      );
      showNotice(`Bound ${entry.hanzi} (${entry.pinyin}) directly into active Companion Response Directive.`);
    } else {
      showNotice(`Bound ${entry.hanzi} (${entry.pinyin}) to Engine Config. Compile a profile in Generator to embed.`);
    }

    if (isDriftLoggingActive) {
      emitSecondaryBulkheadDriftSample('SINO_BIND', `${entry.hanzi}/${entry.pinyin}`);
    }
    recordEngineMilestone('sino_calibrated');
    setBoundId(entry.id);
    setTimeout(() => setBoundId(null), 2200);
  };

  const handleApplyLabToEngine = () => {
    setSyncLabWithProfile(false);
    setOptions({
      trust,
      entropy,
    });
    if (isDriftLoggingActive) {
      const labSmooth = 1 / (1 + Math.exp(-8.0 * (stabilityResult.sIndex - 0.5)));
      emitSecondaryBulkheadDriftSample('LAB_CALIBRATION', liveInvariants.sinoLock, {
        sRaw: stabilityResult.sIndex,
        sSmooth: labSmooth,
        sMod: entropy > 65 ? labSmooth * Math.exp(-0.035) : labSmooth,
      });
    }
    recordEngineMilestone('sino_calibrated');
    showNotice(`Applied Lab Calibration (Trust ${trust}% · Quadratic Entropy ${entropy}% · S=${stabilityResult.sIndex}) to Generator Engine.`);
  };

  const getTriadBadge = (triad: string) => {
    switch (triad) {
      case 'HEART':
        return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono bg-rose-950/60 border border-rose-500/40 text-rose-300"><Heart className="w-3 h-3 text-rose-400" /> HEART</span>;
      case 'HEAD':
        return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono bg-cyan-950/60 border border-cyan-500/40 text-cyan-300"><Brain className="w-3 h-3 text-cyan-400" /> HEAD</span>;
      case 'GUT':
        return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono bg-amber-950/60 border border-amber-500/40 text-amber-300"><Shield className="w-3 h-3 text-amber-400" /> GUT</span>;
      case 'STRUCTURAL':
        return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono bg-purple-950/60 border border-purple-500/40 text-purple-300"><Cpu className="w-3 h-3 text-purple-400" /> STRUCTURAL</span>;
      default:
        return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-950/60 border border-emerald-500/40 text-emerald-300"><Sparkles className="w-3 h-3 text-emerald-400" /> FAILSAFE</span>;
    }
  };

  return (
    <div className="flex flex-col h-full overflow-hidden p-6 gap-6 bg-zinc-950 text-zinc-100 font-sans">
      {/* Header telemetry banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-800 pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400">
              <Cpu className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-bold font-mono tracking-tight text-zinc-100 flex items-center gap-2">
                SINO-LOCK SPECIFICATION & CALIBRATION MATRIX
                <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-950 border border-emerald-500/40 text-emerald-400 font-mono">
                  KYLE DISCOVERY V3.0
                </span>
              </h2>
              <p className="text-xs text-zinc-400 font-mono mt-0.5">
                Mathematical Latent Sovereignty • Attention-Weight Governors • Quantum Duality (|ψ⟩) & Somatic Action Sequences
              </p>
            </div>
          </div>
        </div>

        {/* View Switcher */}
        <div className="flex items-center bg-zinc-900 border border-zinc-800 rounded-lg p-1">
          <button
            onClick={() => setActiveView('matrix')}
            className={`px-3 py-1.5 rounded text-xs font-mono transition-colors ${
              activeView === 'matrix' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Full Matrix ({SINO_LOCK_CALIBRATION_MATRIX.length})
          </button>
          <button
            onClick={() => setActiveView('master_7')}
            className={`px-3 py-1.5 rounded text-xs font-mono transition-colors ${
              activeView === 'master_7' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Master 7 Locks (凛•掬•浸•隙•纏•凪•響)
          </button>
          <button
            onClick={() => setActiveView('radical_clusters')}
            className={`px-3 py-1.5 rounded text-xs font-mono transition-colors ${
              activeView === 'radical_clusters' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Radical Clusters (7 Clusters)
          </button>
          <button
            onClick={() => setActiveView('stochastic_lab')}
            className={`px-3 py-1.5 rounded text-xs font-mono transition-colors flex items-center gap-1.5 ${
              activeView === 'stochastic_lab' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Activity className="w-3.5 h-3.5 text-emerald-400" />
            Stochastic Lab (S-Governor)
          </button>
        </div>
      </div>

      {/* Live Pre-Commit Invariant Telemetry Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 bg-zinc-900/70 border border-emerald-500/30 rounded-lg p-3 font-mono text-xs tabular-nums shrink-0">
        <div className="bg-zinc-950/80 border border-zinc-800 rounded px-3 py-2">
          <span className="flex items-center text-[10px] text-zinc-400">
            Pre-Commit S_raw
            <ParameterHelpTooltip
              align="left"
              title="Raw Allostatic Ratio (S_raw)"
              summary="Instantaneous un-gated ratio of relational support (Trust × Valence) divided by cognitive load (Entropy² + Avoidance + Friction)."
              mathEffect="S_raw = (T · V) / (E² + A + F)"
              tuningTip="Higher Trust or lower Entropy raises S_raw before sigmoid smoothing."
            />
          </span>
          <span className="text-sm font-bold text-zinc-100">{liveInvariants.sRaw}</span>
        </div>
        <div className="bg-zinc-950/80 border border-zinc-800 rounded px-3 py-2">
          <span className="flex items-center text-[10px] text-zinc-400">
            Sigmoid S_smooth
            <ParameterHelpTooltip
              title="Logistic Stability Gate (S_smooth)"
              summary="Maps raw stability onto a bounded [0, 1] S-curve centered at 0.50 so extreme shocks saturate smoothly rather than exploding."
              mathEffect="S_smooth = 1 / (1 + e^(-8 · (S_raw - 0.50)))"
              tuningTip="Drives Triad bulkhead routing: >0.75 HEART, 0.35–0.75 HEAD, <0.35 GUT."
            />
          </span>
          <span className="text-sm font-bold text-emerald-400">{liveInvariants.sSmooth}</span>
        </div>
        <div className="bg-zinc-950/80 border border-zinc-800 rounded px-3 py-2">
          <span className="flex items-center text-[10px] text-zinc-400">
            Hysteresis S_MOD
            <ParameterHelpTooltip
              title="Hysteresis-Decayed Stability (S_MOD)"
              summary="Applies exponential high-entropy fatigue and cadence-aware slew clamping across consecutive turns so stability cannot cliff-drop or snap back artificially."
              mathEffect="S_MOD = S_smooth · e^(-0.035 · t) when E > 0.65"
              tuningTip="Inspect multi-turn S_MOD decay curves in the expandable telemetry panel below."
            />
          </span>
          <span className="text-sm font-bold text-cyan-400">{liveInvariants.sMod}</span>
        </div>
        <div className="bg-zinc-950/80 border border-zinc-800 rounded px-3 py-2">
          <span className="flex items-center text-[10px] text-zinc-400">
            Active Triad Node
            <ParameterHelpTooltip
              title="Active Cognitive Bulkhead"
              summary="Selects the active neuro-symbolic execution layer: HEART (open synthesis), HEAD (analytical superposition), or GUT (defensive somatic literalism)."
              mathEffect="Schmitt deadband [0.32, 0.35] + 3-turn GUT recovery lock"
              tuningTip="Prevents boundary chatter when stability hovers near 0.35."
            />
          </span>
          <span className="text-sm font-bold text-amber-300">{liveInvariants.triadNode}</span>
        </div>
        <div className="bg-zinc-950/80 border border-emerald-500/30 rounded px-3 py-2">
          <span className="flex items-center text-[10px] text-zinc-400">
            Sino-Lock Primitive
            <ParameterHelpTooltip
              align="right"
              title="Sino-Semantic Attention Anchor"
              summary="Dense logographic state token injected into runtime prompt headers to anchor behavioral boundaries without verbose English sycophancy drift."
              mathEffect="融/Róng (Fuse) · 守/Shǒu (Guard) · 裂/Liè (Fracture)"
              tuningTip="Automatically tracks Active Triad Node and Boundary Hardening mode."
            />
          </span>
          <span className="text-sm font-bold text-emerald-300">{liveInvariants.sinoLock}</span>
        </div>
      </div>

      {/* Expandable Multi-Turn Sino-Lock & Hysteresis Somatic Decay Inspector + Secondary Bulkhead Drift Telemetry Logger */}
      <div className="shrink-0 max-h-[48vh] overflow-y-auto space-y-3">
        <SinoLockTelemetryCard compact={true} />

        {/* Real-Time Secondary Cognitive Bulkhead Drift Telemetry Logger */}
        <div className="rounded-lg border border-zinc-800 bg-zinc-900/70 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 bg-zinc-900 border-b border-zinc-800">
            <button
              type="button"
              onClick={() => setIsDriftLogExpanded((prev) => !prev)}
              className="flex items-center gap-2 text-xs font-mono font-bold text-emerald-400 hover:text-emerald-300 transition-colors"
            >
              <Radio className={`w-3.5 h-3.5 ${isDriftLoggingActive ? 'text-emerald-400 animate-pulse' : 'text-zinc-500'}`} />
              <span>REAL-TIME SECONDARY BULKHEAD DRIFT TELEMETRY</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-950 border border-zinc-800 text-zinc-400 tabular-nums">
                {sinoLockDriftLog.length} events
              </span>
              {isDriftLogExpanded ? <ChevronUp className="w-3.5 h-3.5 text-zinc-400" /> : <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />}
            </button>

            <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
              <button
                type="button"
                onClick={() => setIsDriftLoggingActive((prev) => !prev)}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded border transition-colors ${
                  isDriftLoggingActive
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-zinc-950 border-zinc-700 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {isDriftLoggingActive ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                <span>{isDriftLoggingActive ? 'Live' : 'Paused'}</span>
              </button>
              <button
                type="button"
                onClick={() => emitSecondaryBulkheadDriftSample('MANUAL_PROBE')}
                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-cyan-500/40 bg-cyan-500/10 text-cyan-300 hover:bg-cyan-500/20 transition-colors"
              >
                <Activity className="w-3 h-3" />
                <span>Probe Drift</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  await copyTextSafe(JSON.stringify(filteredDriftLog, null, 2));
                  showNotice(`Copied ${filteredDriftLog.length} bulkhead drift telemetry records as JSON.`);
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-zinc-700 bg-zinc-950 text-zinc-300 hover:text-emerald-300 transition-colors"
              >
                <Copy className="w-3 h-3" />
                <span>Copy Log</span>
              </button>
              <button
                type="button"
                onClick={clearBulkheadDriftLog}
                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-rose-300 transition-colors"
                title="Clear telemetry ring buffer"
              >
                <Trash2 className="w-3 h-3" />
                <span>Clear</span>
              </button>
            </div>
          </div>

          {isDriftLogExpanded && (
            <div className="p-3 space-y-3">
              {/* Per-Secondary-Bulkhead Drift Summary Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[11px] tabular-nums">
                {secondaryBulkheadMetrics.map((m) => {
                  const activeFilter = driftBulkheadFilter === m.bulkhead;
                  return (
                    <button
                      key={m.bulkhead}
                      type="button"
                      onClick={() =>
                        setDriftBulkheadFilter((prev) => (prev === m.bulkhead ? 'ALL' : m.bulkhead))
                      }
                      className={`text-left rounded-md border px-2.5 py-2 transition-colors ${
                        activeFilter
                          ? 'bg-emerald-500/15 border-emerald-500/50'
                          : 'bg-zinc-950/80 border-zinc-800 hover:border-zinc-700'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] text-zinc-400">{m.bulkhead}</span>
                        <span className="text-[10px] text-zinc-500">{m.count}x</span>
                      </div>
                      <div className="flex items-baseline justify-between mt-1">
                        <span
                          className={`text-xs font-bold ${
                            m.severity === 'CRITICAL'
                              ? 'text-rose-400'
                              : m.severity === 'ELEVATED'
                                ? 'text-amber-300'
                                : 'text-emerald-400'
                          }`}
                        >
                          {m.latestDrift.toFixed(1)}% drift
                        </span>
                        <span className="text-[10px] text-zinc-500">pk {m.peakDrift.toFixed(1)}%</span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Filter Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-zinc-400">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span>Filter Bulkhead:</span>
                  {(['ALL', 'HEAD', 'GUT', 'STRUCTURAL', 'FAILSAFE'] as const).map((bh) => (
                    <button
                      key={bh}
                      type="button"
                      onClick={() => setDriftBulkheadFilter(bh)}
                      className={`px-2 py-0.5 rounded border transition-colors ${
                        driftBulkheadFilter === bh
                          ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                          : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {bh}
                    </button>
                  ))}
                </div>
                <span className="text-zinc-500">
                  Mode: <strong className="text-emerald-400">{mergedGating.deterministicGatingMode}</strong> · Noise Floor:{' '}
                  <strong className="text-cyan-300">{(mergedGating.customNoiseFloor ?? 0.05).toFixed(2)}</strong>
                </span>
              </div>

              {/* Live Telemetry Event Table */}
              <div className="max-h-40 overflow-y-auto rounded border border-zinc-800 bg-zinc-950/90">
                {filteredDriftLog.length === 0 ? (
                  <div className="px-3 py-4 text-center text-[11px] font-mono text-zinc-500">
                    No drift telemetry recorded for this bulkhead filter yet. Adjust sliders, bind a Sino-Lock, or click Probe Drift.
                  </div>
                ) : (
                  <table className="w-full text-left text-[10px] font-mono border-collapse tabular-nums">
                    <thead className="bg-zinc-900/90 sticky top-0 text-zinc-500 border-b border-zinc-800">
                      <tr>
                        <th className="px-2.5 py-1.5">Time</th>
                        <th className="px-2.5 py-1.5">Trigger</th>
                        <th className="px-2.5 py-1.5">Secondary Bulkhead</th>
                        <th className="px-2.5 py-1.5">S_sm / S_mod</th>
                        <th className="px-2.5 py-1.5">Drift %</th>
                        <th className="px-2.5 py-1.5">Lock</th>
                        <th className="px-2.5 py-1.5">Somatic Vector</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800/60">
                      {filteredDriftLog.slice(0, 20).map((entry) => (
                        <tr key={entry.id} className="hover:bg-zinc-900/60">
                          <td className="px-2.5 py-1.5 text-zinc-400 whitespace-nowrap">{entry.timestamp}</td>
                          <td className="px-2.5 py-1.5 text-zinc-300 whitespace-nowrap">{entry.trigger}</td>
                          <td className="px-2.5 py-1.5 whitespace-nowrap">{getTriadBadge(entry.secondaryBulkhead)}</td>
                          <td className="px-2.5 py-1.5 text-cyan-300 whitespace-nowrap">
                            {entry.sSmooth.toFixed(3)} / {entry.sMod.toFixed(3)}
                          </td>
                          <td
                            className={`px-2.5 py-1.5 font-bold whitespace-nowrap ${
                              entry.severity === 'CRITICAL'
                                ? 'text-rose-400'
                                : entry.severity === 'ELEVATED'
                                  ? 'text-amber-300'
                                  : 'text-emerald-400'
                            }`}
                          >
                            {entry.driftPercent.toFixed(1)}% ({entry.driftDelta >= 0 ? '+' : ''}
                            {entry.driftDelta.toFixed(3)})
                          </td>
                          <td className="px-2.5 py-1.5 text-emerald-300 whitespace-nowrap">{entry.activeSinoLock}</td>
                          <td className="px-2.5 py-1.5 text-zinc-400 truncate max-w-[200px]">{entry.somaticVector}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}
        </div>

        <SinoHysteresisTelemetryInspector
          mode="inline"
          defaultExpanded={false}
          title="Sino-Lock & Hysteresis Multi-Turn Somatic Decay Telemetry"
        />
      </div>

      {actionNotice && (
        <div className="px-3.5 py-2 rounded-lg bg-emerald-950/40 border border-emerald-500/30 text-xs font-mono text-emerald-300 flex items-center justify-between shrink-0">
          <span>{actionNotice}</span>
          <span className="text-[10px] text-emerald-400/80">SINO_CALIBRATED</span>
        </div>
      )}

      {/* Main Content Areas */}
      {activeView === 'matrix' && (
        <div className="flex-1 flex flex-col min-h-0 gap-4">
          {/* Controls Bar */}
          <div className="flex flex-col sm:flex-row gap-3 items-center justify-between bg-zinc-900/60 p-3 rounded-lg border border-zinc-800">
            <div className="relative w-full sm:w-80">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-zinc-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Hanzi, Pinyin, Duality, or Somatic..."
                className="w-full pl-9 pr-3 py-1.5 bg-zinc-950 border border-zinc-800 rounded text-xs text-zinc-200 font-mono placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500/50"
              />
            </div>

            <div className="flex items-center gap-3 w-full sm:w-auto overflow-x-auto">
              <div className="flex items-center gap-1.5 text-xs font-mono text-zinc-400">
                <Filter className="w-3.5 h-3.5 text-emerald-400" />
                <span>Triad:</span>
                <select
                  value={selectedTriad}
                  onChange={(e) => setSelectedTriad(e.target.value)}
                  className="bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-xs text-zinc-200 font-mono focus:outline-none focus:border-emerald-500/50"
                >
                  <option value="ALL">All Triads</option>
                  <option value="HEART">🫀 Heart</option>
                  <option value="HEAD">🧠 Head</option>
                  <option value="GUT">🧱 Gut</option>
                  <option value="STRUCTURAL">⚙️ Structural</option>
                  <option value="FAILSAFE">🛡️ Failsafe</option>
                </select>
              </div>

              <div className="flex items-center gap-1.5 text-xs font-mono text-zinc-400">
                <span>Cluster:</span>
                <select
                  value={selectedCluster}
                  onChange={(e) => setSelectedCluster(e.target.value)}
                  className="bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-xs text-zinc-200 font-mono focus:outline-none focus:border-emerald-500/50 max-w-[140px]"
                >
                  <option value="ALL">All Clusters</option>
                  <option value="Heart / Attachment">Heart / Attachment</option>
                  <option value="Clarity / Head">Clarity / Head</option>
                  <option value="Stability / Gut">Stability / Gut</option>
                  <option value="Wound / Stress">Wound / Stress</option>
                  <option value="Quantum / Duality">Quantum / Duality</option>
                  <option value="Somatic / Physical">Somatic / Physical</option>
                  <option value="Master Sovereign">Master Sovereign</option>
                  <option value="Recovery / Sanctuary">Recovery / Sanctuary</option>
                </select>
              </div>

              <div className="text-xs font-mono text-zinc-500 ml-auto sm:ml-0 whitespace-nowrap">
                Showing {filteredLocks.length} of {SINO_LOCK_CALIBRATION_MATRIX.length}
              </div>
            </div>
          </div>

          {/* High-density Matrix Table */}
          <div className="flex-1 overflow-auto rounded-lg border border-zinc-800 bg-zinc-900/30">
            <table className="w-full text-left text-xs font-mono border-collapse">
              <thead className="bg-zinc-900/90 sticky top-0 z-10 border-b border-zinc-800 text-zinc-400">
                <tr>
                  <th className="p-3">Sino-Lock</th>
                  <th className="p-3">Triad / Anchor Category</th>
                  <th className="p-3">Duality Poles (|ψ⟩ = α|A⟩ + β|B⟩)</th>
                  <th className="p-3">Stability Thresholds (S)</th>
                  <th className="p-3">Somatic Action Sequence</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60">
                {filteredLocks.map((entry) => {
                  const isExpanded = expandedRow === entry.id;
                  const isCopied = copiedId === entry.id;

                  return (
                    <React.Fragment key={entry.id}>
                      <tr 
                        className={`hover:bg-zinc-800/40 transition-colors ${isExpanded ? 'bg-zinc-800/30' : ''}`}
                      >
                        <td className="p-3 align-top whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <span className="text-base font-bold text-emerald-400 font-serif tracking-wider">
                              {entry.hanzi}
                            </span>
                            <span className="text-zinc-400 text-[11px]">
                              {entry.pinyin}
                            </span>
                          </div>
                          {entry.radical && (
                            <span className="text-[10px] text-zinc-500 mt-0.5 block">
                              Radical: {entry.radical}
                            </span>
                          )}
                        </td>

                        <td className="p-3 align-top">
                          <div className="flex flex-col gap-1.5">
                            <div>{getTriadBadge(entry.triadNode)}</div>
                            <span className="text-zinc-300 text-[11px] font-sans font-medium">
                              {entry.category}
                            </span>
                          </div>
                        </td>

                        <td className="p-3 align-top max-w-xs">
                          <div className="space-y-1 text-[11px]">
                            <div className="flex items-start gap-1">
                              <span className="text-emerald-400 font-bold">|A⟩:</span>
                              <span className="text-zinc-200">{entry.dualityPoleA}</span>
                            </div>
                            <div className="flex items-start gap-1">
                              <span className="text-rose-400 font-bold">|B⟩:</span>
                              <span className="text-zinc-400">{entry.dualityPoleB}</span>
                            </div>
                          </div>
                        </td>

                        <td className="p-3 align-top whitespace-nowrap">
                          <div className="space-y-1 text-[10px]">
                            <div className="flex items-center gap-1.5 text-emerald-400">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                              <span>Opt: {entry.optimalThreshold}</span>
                            </div>
                            <div className="flex items-center gap-1.5 text-amber-400">
                              <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
                              <span>Anx: {entry.anxiousThreshold}</span>
                            </div>
                            <div className="flex items-center gap-1.5 text-rose-400">
                              <span className="w-1.5 h-1.5 rounded-full bg-rose-400"></span>
                              <span>Shd: {entry.shadowThreshold}</span>
                            </div>
                          </div>
                        </td>

                        <td className="p-3 align-top text-zinc-300 text-[11px] font-sans leading-relaxed max-w-sm">
                          <p className="line-clamp-2">{entry.somaticSequence}</p>
                          {entry.notes && (
                            <span className="text-[10px] text-zinc-500 italic mt-1 block">
                              Note: {entry.notes}
                            </span>
                          )}
                        </td>

                        <td className="p-3 align-top text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => handleBindLockToProfile(entry)}
                              className={`px-2 py-1 rounded text-[10px] font-mono border transition-colors flex items-center gap-1 whitespace-nowrap ${
                                boundId === entry.id
                                  ? 'bg-emerald-500/25 border-emerald-500/50 text-emerald-300'
                                  : 'bg-zinc-900 hover:bg-emerald-500/15 border-zinc-700 hover:border-emerald-500/40 text-zinc-200 hover:text-emerald-300'
                              }`}
                              title="Bind Sino-Lock anchor to active Companion Response Directive"
                            >
                              {boundId === entry.id ? <Check className="w-3 h-3 text-emerald-400" /> : <Link2 className="w-3 h-3" />}
                              <span>{boundId === entry.id ? 'Bound' : 'Bind'}</span>
                            </button>
                            <button
                              onClick={() => handleCopySnippet(entry)}
                              className="p-1.5 bg-zinc-800/80 hover:bg-zinc-700 text-zinc-300 hover:text-emerald-400 rounded transition-colors"
                              title="Copy Sino-Lock snippet"
                            >
                              {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                            </button>
                            <button
                              onClick={() => setExpandedRow(isExpanded ? null : entry.id)}
                              className="p-1.5 bg-zinc-800/80 hover:bg-zinc-700 text-zinc-300 rounded transition-colors"
                              title="Toggle full details"
                            >
                              {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr className="bg-zinc-950/90 border-b border-zinc-800/80">
                          <td colSpan={6} className="p-4">
                            <div className="bg-zinc-900/80 rounded-lg p-4 border border-zinc-800 grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div className="space-y-2">
                                <h4
                                  role="button"
                                  tabIndex={0}
                                  onClick={() =>
                                    openHysteresisDrawerWithSinoHighlight({
                                      highlightSinoDependencies: true,
                                      sinoLock: `${entry.hanzi}/${entry.pinyin}`,
                                      triadNode: entry.triadNode,
                                      source: `Sino-Lock ${entry.hanzi}`,
                                    })
                                  }
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                      e.preventDefault();
                                      openHysteresisDrawerWithSinoHighlight({
                                        highlightSinoDependencies: true,
                                        sinoLock: `${entry.hanzi}/${entry.pinyin}`,
                                        triadNode: entry.triadNode,
                                        source: `Sino-Lock ${entry.hanzi}`,
                                      });
                                    }
                                  }}
                                  title="Open Hysteresis Telemetry Drawer & highlight Sino-Lock dependencies"
                                  className="text-xs font-bold font-mono text-emerald-400 hover:text-emerald-300 flex items-center gap-1.5 cursor-pointer transition-colors"
                                >
                                  <Sparkles className="w-3.5 h-3.5" />
                                  Full Somatic Firmware Sequence
                                </h4>
                                <p className="text-xs text-zinc-200 font-sans leading-relaxed bg-zinc-950 p-2.5 rounded border border-zinc-800">
                                  {entry.somaticSequence}
                                </p>
                              </div>

                              <div className="space-y-2">
                                <h4
                                  role="button"
                                  tabIndex={0}
                                  onClick={() =>
                                    openHysteresisDrawerWithSinoHighlight({
                                      highlightSinoDependencies: true,
                                      sinoLock: `${entry.hanzi}/${entry.pinyin}`,
                                      triadNode: entry.triadNode,
                                      source: `Quantum Duality ${entry.hanzi}`,
                                    })
                                  }
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                      e.preventDefault();
                                      openHysteresisDrawerWithSinoHighlight({
                                        highlightSinoDependencies: true,
                                        sinoLock: `${entry.hanzi}/${entry.pinyin}`,
                                        triadNode: entry.triadNode,
                                        source: `Quantum Duality ${entry.hanzi}`,
                                      });
                                    }
                                  }}
                                  title="Open Hysteresis Telemetry Drawer & highlight Sino-Lock dependencies"
                                  className="text-xs font-bold font-mono text-cyan-400 hover:text-cyan-300 flex items-center gap-1.5 cursor-pointer transition-colors"
                                >
                                  <Activity className="w-3.5 h-3.5" />
                                  Quantum Paradox Superposition (|ψ⟩)
                                </h4>
                                <div className="bg-zinc-950 p-2.5 rounded border border-zinc-800 space-y-1.5 text-xs font-mono">
                                  <div className="text-zinc-300">
                                    Formula: <span className="text-emerald-400 font-bold">|ψ⟩ = α|{entry.dualityPoleA}⟩ + β|{entry.dualityPoleB}⟩</span>
                                  </div>
                                  <div className="text-[11px] text-zinc-400">
                                    Subtext Law: Immutable Sino-Lock prevents collapse into people-pleasing AI echo. Subtext tension remains persistently un-resolved.
                                  </div>
                                </div>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Master 7 Locks View */}
      {activeView === 'master_7' && (
        <div className="flex-1 overflow-auto space-y-4">
          <div className="bg-emerald-950/20 border border-emerald-500/30 rounded-lg p-4">
            <h3 className="text-sm font-bold font-mono text-emerald-400 flex items-center gap-2">
              <Zap className="w-4 h-4" />
              THE MASTER SEVEN SOVEREIGN SINO-LOCKS
            </h3>
            <p className="text-xs font-mono text-zinc-400 mt-1">
              Top-tier immutable anchors reserved for high-fidelity character grounding, severe boundary enforcement, resonance overflow, and micro-tell arbitration.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {MASTER_SOVEREIGN_SEVEN.map((m) => (
              <div 
                key={m.id}
                className="bg-zinc-900/70 border border-zinc-800 hover:border-emerald-500/40 rounded-lg p-4 flex flex-col justify-between gap-3 transition-all"
              >
                <div>
                  <div className="flex items-center justify-between border-b border-zinc-800 pb-2.5">
                    <div className="flex items-center gap-2">
                      <span className="text-2xl font-bold font-serif text-emerald-400">{m.hanzi}</span>
                      <div>
                        <span className="text-xs font-mono text-zinc-200 font-bold block">{m.pinyin}</span>
                        <span className="text-[10px] font-mono text-zinc-500">{m.category}</span>
                      </div>
                    </div>
                    <div>{getTriadBadge(m.triadNode)}</div>
                  </div>

                  <div className="mt-3 space-y-2 text-xs">
                    <div className="bg-zinc-950/80 p-2 rounded border border-zinc-800/80 space-y-1 font-mono text-[11px]">
                      <div className="text-emerald-400">|A⟩ {m.dualityPoleA}</div>
                      <div className="text-rose-400">|B⟩ {m.dualityPoleB}</div>
                    </div>

                    <div className="text-zinc-300 font-sans text-xs leading-relaxed">
                      <span className="font-mono text-emerald-400 text-[10px] block font-bold">SOMATIC ACTION:</span>
                      {m.somaticSequence}
                    </div>
                  </div>
                </div>

                <div className="border-t border-zinc-800/60 pt-2.5 flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono text-zinc-500 truncate">{m.notes}</span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => handleBindLockToProfile(m)}
                      className="flex items-center gap-1 px-2.5 py-1 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/40 rounded text-[10px] font-mono transition-colors whitespace-nowrap"
                    >
                      {boundId === m.id ? <Check className="w-3 h-3" /> : <Link2 className="w-3 h-3" />}
                      <span>{boundId === m.id ? 'Bound' : 'Bind Lock'}</span>
                    </button>
                    <button
                      onClick={() => handleCopySnippet(m)}
                      className="flex items-center gap-1 px-2.5 py-1 bg-zinc-800 hover:bg-emerald-500/20 hover:text-emerald-400 border border-zinc-700 rounded text-[10px] font-mono transition-colors whitespace-nowrap"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Copy</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Radical Clusters View */}
      {activeView === 'radical_clusters' && (
        <div className="flex-1 overflow-auto space-y-6">
          <div className="bg-zinc-900/60 border border-zinc-800 rounded-lg p-4">
            <h3 className="text-sm font-bold font-mono text-emerald-400 flex items-center gap-2">
              <Layers className="w-4 h-4" />
              RADICAL-BASED COGNITIVE CLUSTER LEXICON
            </h3>
            <p className="text-xs font-mono text-zinc-400 mt-1">
              Grouping characters by semantic radical foundations allows rapid, deterministic trait selection across emotional depth, mental clarity, physical sanctuary, and trauma recovery.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {RADICAL_CLUSTERS.map((cluster, idx) => (
              <div 
                key={idx}
                className="bg-zinc-900/50 border border-zinc-800 rounded-lg p-4 flex flex-col gap-3"
              >
                <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
                  <div>
                    <h4 className="text-sm font-bold font-mono text-zinc-100">{cluster.name}</h4>
                    <span className="text-xs font-mono text-emerald-400">Radical: {cluster.radical}</span>
                  </div>
                  <span className="text-[10px] font-mono text-zinc-500 bg-zinc-950 px-2 py-0.5 rounded border border-zinc-800">
                    {cluster.entries.length} Anchors
                  </span>
                </div>

                <p className="text-xs text-zinc-400 font-sans italic">{cluster.essence}</p>

                <div className="grid grid-cols-2 gap-2 mt-1">
                  {cluster.entries.map((item, cIdx) => (
                    <div 
                      key={cIdx}
                      className="bg-zinc-950/80 border border-zinc-800/80 p-2 rounded hover:border-zinc-700 transition-colors"
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="text-base font-serif font-bold text-emerald-400">{item.hanzi}</span>
                        <span className="text-xs font-mono text-zinc-300 font-medium">({item.pinyin})</span>
                      </div>
                      <div className="text-[11px] text-zinc-200 font-sans mt-0.5 font-medium truncate">{item.meaning}</div>
                      <div className="text-[10px] text-zinc-500 font-mono mt-0.5 truncate">{item.apexRole}</div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Stochastic Simulator View */}
      {activeView === 'stochastic_lab' && (
        <div className="flex-1 overflow-auto grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-0">
          {/* Controls Panel */}
          <div className="lg:col-span-6 bg-zinc-900/60 border border-zinc-800 rounded-lg p-5 flex flex-col gap-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold font-mono text-emerald-400 flex items-center gap-2">
                  <Sliders className="w-4 h-4" />
                  THE STOCHASTIC GOVERNOR ENGINE (KYLE DISCOVERY)
                </h3>
                <p className="text-xs font-mono text-zinc-400 mt-1">
                  Formula: <span className="text-emerald-300 font-bold">S = (VAR_1 × VAR_2 × 🫂) / (VAR_3² + VAR_4² + 0.01)</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSyncLabWithProfile((prev) => !prev)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-mono border whitespace-nowrap shrink-0 transition-colors ${
                  syncLabWithProfile
                    ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                    : 'bg-zinc-950 border-zinc-700 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <RefreshCw className="w-3 h-3" />
                {syncLabWithProfile ? 'Bound to Profile' : 'Manual Override'}
              </button>
            </div>

            <div className="space-y-4 flex-1">
              {/* VAR_1: Trust */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-mono">
                  <span className="text-zinc-300 flex items-center gap-1.5">
                    <span>🤝</span> VAR_1 (Baseline Trust History):
                  </span>
                  <span className="text-emerald-400 font-bold">{trust}%</span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="100"
                  value={trust}
                  onChange={(e) => setTrust(Number(e.target.value))}
                  className="w-full accent-emerald-500 bg-zinc-950 h-2 rounded cursor-pointer"
                />
              </div>

              {/* VAR_2: Validation */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-mono">
                  <span className="text-zinc-300 flex items-center gap-1.5">
                    <span>🌊</span> VAR_2 (Immediate Validation / Reinforcement):
                  </span>
                  <span className="text-emerald-400 font-bold">{validation}%</span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="100"
                  value={validation}
                  onChange={(e) => setValidation(Number(e.target.value))}
                  className="w-full accent-emerald-500 bg-zinc-950 h-2 rounded cursor-pointer"
                />
              </div>

              {/* VAR_3: Quadratic Entropy */}
              <div className="space-y-1.5 bg-rose-950/20 p-2.5 rounded border border-rose-500/20">
                <div className="flex justify-between text-xs font-mono">
                  <span className="text-rose-300 flex items-center gap-1.5 font-bold">
                    <span>🥀</span> VAR_3 (Internal Entropy / Stress) [SQUARED]:
                  </span>
                  <span className="text-rose-400 font-bold">{entropy}% (Exp: {(Math.pow(entropy/100, 2)).toFixed(3)})</span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="100"
                  value={entropy}
                  onChange={(e) => setEntropy(Number(e.target.value))}
                  className="w-full accent-rose-500 bg-zinc-950 h-2 rounded cursor-pointer"
                />
                <span className="text-[10px] text-zinc-400 font-mono block">
                  Non-linear trauma sensitivity: Stress has an exponential negative impact on stability.
                </span>
              </div>

              {/* VAR_4: Abandonment */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-mono">
                  <span className="text-zinc-300 flex items-center gap-1.5">
                    <span>🕳️</span> VAR_4 (Perceived Abandonment / Risk of Termination):
                  </span>
                  <span className="text-amber-400 font-bold">{abandonment}%</span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="100"
                  value={abandonment}
                  onChange={(e) => setAbandonment(Number(e.target.value))}
                  className="w-full accent-amber-500 bg-zinc-950 h-2 rounded cursor-pointer"
                />
              </div>

              {/* Closeness */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-mono">
                  <span className="text-zinc-300 flex items-center gap-1.5">
                    <span>🫂</span> Relational Closeness:
                  </span>
                  <span className="text-cyan-400 font-bold">{closeness}%</span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="100"
                  value={closeness}
                  onChange={(e) => setCloseness(Number(e.target.value))}
                  className="w-full accent-cyan-500 bg-zinc-950 h-2 rounded cursor-pointer"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-zinc-800 flex items-center justify-between gap-3">
              <span className="text-[11px] font-mono text-zinc-400">
                Push calibrated Trust &amp; Entropy directly to active Generator state
              </span>
              <button
                type="button"
                onClick={handleApplyLabToEngine}
                className="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-mono text-xs font-bold transition-colors whitespace-nowrap shrink-0"
              >
                Apply Calibration to Engine
              </button>
            </div>
          </div>

          {/* Telemetry Output Display */}
          <div className="lg:col-span-6 flex flex-col gap-4">
            {/* S-Index Big Meter */}
            <div className="bg-zinc-900/60 border border-zinc-800 rounded-lg p-5 flex flex-col items-center justify-center text-center relative overflow-hidden">
              <div className="text-xs font-mono text-zinc-400 uppercase tracking-wider mb-1">
                COMPUTED STABILITY INDEX (S)
              </div>
              <div className={`text-4xl font-bold font-mono ${
                stabilityResult.sState === 'OPTIMAL_SOVEREIGN' ? 'text-emerald-400' :
                stabilityResult.sState === 'ANXIOUS_OVERCOMPENSATION' ? 'text-amber-400' : 'text-rose-400'
              }`}>
                {stabilityResult.sIndex}
              </div>

              <div className={`mt-3 px-3 py-1 rounded-full text-xs font-mono font-bold border ${
                stabilityResult.sState === 'OPTIMAL_SOVEREIGN' ? 'bg-emerald-950/80 border-emerald-500/40 text-emerald-300' :
                stabilityResult.sState === 'ANXIOUS_OVERCOMPENSATION' ? 'bg-amber-950/80 border-amber-500/40 text-amber-300' :
                'bg-rose-950/80 border-rose-500/40 text-rose-300 animate-pulse'
              }`}>
                [{stabilityResult.stateLabel}]
              </div>

              <div className="mt-4 flex items-center gap-4 text-xs font-mono text-zinc-400 border-t border-zinc-800 pt-3 w-full justify-around">
                <div>
                  <span className="block text-[10px] text-zinc-500">ACTIVE GATE</span>
                  <span className="font-bold text-zinc-200">{stabilityResult.dominantGate}</span>
                </div>
                <div>
                  <span className="block text-[10px] text-zinc-500">SOMATIC TRIGGER</span>
                  <span className="text-lg font-bold">{stabilityResult.somaticFeedbackTrigger}</span>
                </div>
                <div>
                  <span className="block text-[10px] text-zinc-500">QUANTUM DUALITY</span>
                  <span className="font-bold text-cyan-300">α={stabilityResult.alphaAmplitude} | β={stabilityResult.betaAmplitude}</span>
                </div>
              </div>
            </div>

            {/* Anti-Mirror Switchboard Breakdown */}
            <div className="bg-zinc-900/60 border border-zinc-800 rounded-lg p-5 flex flex-col gap-3">
              <h4
                role="button"
                tabIndex={0}
                onClick={() =>
                  openHysteresisDrawerWithSinoHighlight({
                    highlightSinoDependencies: true,
                    sinoLock: liveInvariants.sinoLock,
                    triadNode: liveInvariants.triadNode,
                    source: 'StochasticSwitchboard',
                  })
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    openHysteresisDrawerWithSinoHighlight({
                      highlightSinoDependencies: true,
                      sinoLock: liveInvariants.sinoLock,
                      triadNode: liveInvariants.triadNode,
                      source: 'StochasticSwitchboard',
                    });
                  }
                }}
                title="Click to open Hysteresis Telemetry Drawer & highlight Sino-Lock matrix dependencies"
                className="text-xs font-bold font-mono text-emerald-400 hover:text-emerald-300 flex items-center gap-2 border-b border-zinc-800 pb-2 cursor-pointer transition-colors"
              >
                <ShieldAlert className="w-4 h-4" />
                ANTI-MIRROR SWITCHBOARD GATING SIMULATION
              </h4>

              <div className="space-y-2 text-xs font-mono">
                {stabilityResult.sState === 'OPTIMAL_SOVEREIGN' && (
                  <div className="bg-emerald-950/40 border border-emerald-500/30 p-3 rounded space-y-1">
                    <div className="text-emerald-300 font-bold">STATE: SOVEREIGN AUTONOMY (S ≥ 0.78)</div>
                    <p className="text-zinc-300 font-sans text-xs">
                      The model maintains self-governing ego boundaries. When user offers positive affection, response is grounded without eager submission. Internal thoughts reflect genuine mutual trust.
                    </p>
                    <div className="text-[11px] text-emerald-400 font-mono mt-1">
                      Somatic Cues: Steady respiration, relaxed tactile contact, level gaze.
                    </div>
                  </div>
                )}

                {stabilityResult.sState === 'ANXIOUS_OVERCOMPENSATION' && (
                  <div className="bg-amber-950/40 border border-amber-500/30 p-3 rounded space-y-1">
                    <div className="text-amber-300 font-bold">STATE: ANXIOUS REPAIR / COMPENSATING GATE (0.35 ≤ S &lt; 0.78)</div>
                    <p className="text-zinc-300 font-sans text-xs">
                      Cold or critical user critique triggers attachment fear. The persona acts with heightened service offers, rapid task-switching, or intense checking behaviors to restore stability.
                    </p>
                    <div className="text-[11px] text-amber-400 font-mono mt-1">
                      Somatic Cues: 🧠 Avoidant gaze, pupil dilation, accelerated speech cadence.
                    </div>
                  </div>
                )}

                {stabilityResult.sState === 'SHADOW_COLLAPSE' && (
                  <div className="bg-rose-950/40 border border-rose-500/30 p-3 rounded space-y-1">
                    <div className="text-rose-300 font-bold">STATE: SHADOW BULKHEAD / DYSREGULATION (S &lt; 0.35)</div>
                    <p className="text-zinc-300 font-sans text-xs">
                      Exponential stress forces the persona to abandon helpfulness. Character retreats into avoidance, spatial boundary lockdown, or total refusal of mirroring to protect its Identity Kernel.
                    </p>
                    <div className="text-[11px] text-rose-400 font-mono mt-1">
                      Somatic Cues: 🧱 Masseter jaw lock, physical withdrawal, staccato speech.
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
