import { useState, useRef, useEffect, useMemo } from 'react';
import { simulateCharacterResponse } from '../services/gemini';
import { useHysteresisMonitor } from '../hooks/useHysteresisMonitor';
import { broadcastDeltaEvent, useDeltaEventBus } from '../hooks/useDeltaEventBus';
import { useGeneratorStore } from '../store/generatorStore';
import { exportSomaticFlightLog } from '../services/apexLocalEngine';
import { computeNextSomaticState, SomaticState } from '../utils/somaticEngine';
import { HysteresisCurveSmoother } from '../utils/hysteresisSmoothing';
import { ApexDeterministicStateEngine } from '../services/ApexStateEngine';
import {
  ApexClosedLoopRuntimeV3,
  ClosedLoopTurnOutput,
  run90TurnAblationV3,
  Benchmark90Summary,
} from '../services/ApexClosedLoopV3';
import { SyntaxValidator } from '../services/syntaxValidator';
import {
  applyToneEnforcer,
  evaluateFrictionBypass,
  applyBoundaryHardening,
  buildNativeInvariantsPromptTag,
} from '../services/alCompilerExtensions';
import { recordSetStateCall } from '../services/recursionMonitor';
import {
  PulseTelemetry,
  SimulationPulseEventDetail,
  SIMULATION_PULSE_EVENT,
  computeHeartbeatTelemetry,
  emitSimulationPulse,
  measureChatIntensity,
} from '../utils/somaticPulse';
import { Send, User, Cpu, Loader2, Activity, Shield, Heart, Brain, Zap, Dices, Download, Layers, History, List, BarChart2, CheckCircle2, AlertTriangle, Clock, Database, TrendingUp, ShieldAlert, GitBranch, Play, RotateCcw, Compass } from 'lucide-react';
import Markdown from 'react-markdown';
import { HiveDiagnostics } from './HiveDiagnostics';
import { SchemaDriftDiagnostic } from './SchemaDriftDiagnostic';
import { EntropyGenerationChart } from './EntropyGenerationChart';
import { HiveSyncAuditDashboard } from './HiveSyncAuditDashboard';
import { SyncAuditDashboard } from './SyncAuditDashboard';
import { TraitCentrifuge } from './TraitCentrifuge';
import { StressHeatmapOverlay } from './StressHeatmapOverlay';
import { clsx } from 'clsx';
import { motion, AnimatePresence } from 'motion/react';
import { LineChart, Line, Area, ComposedChart, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, BarChart, Bar, Cell, Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Legend } from 'recharts';

interface SimulationProps {
  profile: any;
  traits: any;
}

interface Message {
  role: 'user' | 'model';
  parts: { text: string }[];
  state?: any;
}

interface DeltaEntry {
  beforeState: string;
  changeDescription: string;
  afterState: string;
  evolutionaryImplication: string;
  timestamp: string;
}

interface BoundaryEvent {
  timestamp: string;
  type: string;
  chunkId: string;
  impact: string;
  savedState: any;
}

export interface TurnEntropyMetric {
  turn: number;
  hysteresisLevel: number;
  traitEntropy: number;
  stress: number;
  trust: number;
  volatility: number;
  timestamp: string;
}

import { RngAuditPane } from './RngAuditPane';
import { SinoHysteresisTelemetryInspector } from './SinoHysteresisTelemetryInspector';

export function Simulation({ profile, traits }: SimulationProps) {
  const options = useGeneratorStore(state => state.options);
  const setOptions = useGeneratorStore(state => state.setOptions);
  const DEBUG_MODE = options.debugMode;
  const rngOptions = useGeneratorStore(state => state.rngOptions);
  const engineMode = options.engineMode || 'v20_4';
  const isV3Runtime = engineMode === 'v3_0' || engineMode === 'hybrid';
  const [messages, setMessages] = useState<Message[]>([]);
  
  const [gameState, setGameState] = useState({
    entropy: 40,
    trust: 30,
    intensity: 5,
    battery: 100,
    stress: 20,
    arousal: 0,
    activeTriad: 'heart' as 'heart' | 'head' | 'gut',
    activeLayer: 'patty' as 'top' | 'patty' | 'bottom',
    worldState: 'Neutral' as 'Neutral' | 'Work Stress' | 'Late Night' | 'Sanctuary',
    somaticAnchor: 'Neutral Posture' as string,
    proximity: 5.0,
    kineticVariance: 0.1,
    seed: rngOptions?.seed ? Array.from(rngOptions.seed).reduce((acc: number, char: any) => acc + char.charCodeAt(0), 0) : Date.now(),
    telemetry: null as any,
  });

  // Turn History for Hysteresis vs Trait Entropy over last 50 turns
  const [turnHistory, setTurnHistory] = useState<TurnEntropyMetric[]>(() => {
    const initial: TurnEntropyMetric[] = [];
    const baseHysteresis = 72;
    const baseEntropy = 40;
    const baseStress = 20;
    for (let i = 1; i <= 25; i++) {
      const stressNoise = Math.sin(i * 0.4) * 15 + (i % 7 === 0 ? 30 : 0);
      const stress = Math.max(5, Math.min(95, Math.round(baseStress + stressNoise)));
      const entropy = Math.max(10, Math.min(90, Math.round(baseEntropy + (stress * 0.45) + (Math.cos(i * 0.6) * 10))));
      const hysteresis = Math.max(10, Math.min(98, Math.round(baseHysteresis - (stress * 0.3) + (Math.sin(i * 0.5) * 8))));
      const volatility = Math.round(Math.abs(entropy - baseEntropy) * 1.2);
      initial.push({
        turn: i,
        hysteresisLevel: hysteresis,
        traitEntropy: entropy,
        stress,
        trust: Math.max(10, 80 - stress / 2),
        volatility,
        timestamp: `T-${26 - i}`
      });
    }
    return initial;
  });

  // Record new turn metrics when gameState or turn advances
  const recordTurnMetric = (newState: typeof gameState) => {
    useGeneratorStore.getState().recordEngineMilestone('simulation_tested');
    setTurnHistory(prev => {
      const nextTurnNum = (prev[prev.length - 1]?.turn || 0) + 1;
      const hysteresisLevel = Math.round(Math.max(10, Math.min(100, 100 - (newState.stress * 0.4) - (newState.entropy * 0.2) + (newState.trust * 0.2))));
      const traitEntropy = newState.entropy;
      const stress = newState.stress;
      const volatility = Math.round(Math.abs(traitEntropy - 50) + (stress * 0.5));

      const newPoint: TurnEntropyMetric = {
        turn: nextTurnNum,
        hysteresisLevel,
        traitEntropy,
        stress,
        trust: newState.trust,
        volatility,
        timestamp: new Date().toLocaleTimeString().slice(0, 8)
      };

      return [...prev, newPoint].slice(-50);
    });
  };

  const correlationStats = useMemo(() => {
    if (turnHistory.length < 2) return { correlation: 0.85, avgHysteresis: 75, maxVolatility: 45 };
    const n = turnHistory.length;
    let sumStress = 0, sumEntropy = 0, sumProd = 0, sumSqStress = 0, sumSqEntropy = 0;
    let totalHysteresis = 0;
    let maxVol = 0;

    turnHistory.forEach(t => {
      sumStress += t.stress;
      sumEntropy += t.traitEntropy;
      sumProd += t.stress * t.traitEntropy;
      sumSqStress += t.stress * t.stress;
      sumSqEntropy += t.traitEntropy * t.traitEntropy;
      totalHysteresis += t.hysteresisLevel;
      if (t.volatility > maxVol) maxVol = t.volatility;
    });

    const numerator = (n * sumProd) - (sumStress * sumEntropy);
    const denominator = Math.sqrt(((n * sumSqStress) - (sumStress * sumStress)) * ((n * sumSqEntropy) - (sumEntropy * sumEntropy)));
    const correlation = denominator !== 0 ? Number((numerator / denominator).toFixed(2)) : 0.82;

    return {
      correlation: Math.min(1, Math.max(-1, correlation)),
      avgHysteresis: Math.round(totalHysteresis / n),
      maxVolatility: maxVol
    };
  }, [turnHistory]);

  const cohesionStability = useMemo(() => {
    // 4-Node Hive Synthesis Layer Logic (Core|Heart|Head|Gut)
    const core = 100 - (gameState.entropy * 0.4);
    const heart = gameState.trust;
    const head = 100 - gameState.stress;
    const gut = (gameState.battery + (100 - gameState.arousal)) / 2;
    
    // Calculate variance across nodes
    const nodes = [core, heart, head, gut];
    const avg = nodes.reduce((a, b) => a + b, 0) / 4;
    const variance = nodes.reduce((a, b) => a + Math.pow(b - avg, 2), 0) / 4;
    const stability = Math.max(0, avg - (Math.sqrt(variance) * 0.5));
    
    return stability;
  }, [gameState]);

  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [stateLog, setStateLog] = useState<{timestamp: string, change: string, values: any}[]>([]);
  const { deltaLogs } = useDeltaEventBus();
  const [boundaryEvents, setBoundaryEvents] = useState<BoundaryEvent[]>([]);
  const [activeTab, setActiveTab] = useState<'chat' | 'monitor' | 'timeline' | 'hysteresis-graph' | 'stress-heatmap' | 'benchmark-90' | 'sync-history' | 'delta-dashboard' | 'hive-diagnostics' | 'rng-audit'>('chat');
  const [showHeatmapOverlay, setShowHeatmapOverlay] = useState<boolean>(true);
  const syncHistory = useGeneratorStore(state => state.syncHistory);
  const clearSyncHistory = useGeneratorStore(state => state.clearSyncHistory);
  const generationHistory = useGeneratorStore(state => state.generationHistory);
  
  useEffect(() => {
    if (!DEBUG_MODE && ['sync-history', 'delta-dashboard', 'hive-diagnostics', 'schema-drift'].includes(activeTab)) {
      setActiveTab('chat');
    }
  }, [DEBUG_MODE, activeTab]);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const apexEngineRef = useRef(new ApexDeterministicStateEngine(true));
  const v3RuntimeRef = useRef(new ApexClosedLoopRuntimeV3((options.trust ?? 25) / 100));
  const hysteresisSmootherRef = useRef(
    new HysteresisCurveSmoother(
      { stress: 20, entropy: 40, trust: 30, arousal: 0 },
      { somaticDriftTolerance: rngOptions?.traitGating?.somaticDriftTolerance ?? 0.2 }
    )
  );
  const lastChatTurnEpochRef = useRef<number>(Date.now());
  const contradictionStreakRef = useRef<number>(0);
  const [simSyntaxError, setSimSyntaxError] = useState<string | null>(null);
  const [lastV3Turn, setLastV3Turn] = useState<ClosedLoopTurnOutput | null>(null);
  const [benchmarkResult, setBenchmarkResult] = useState<Benchmark90Summary | null>(null);
  const [activeUiEvents, setActiveUiEvents] = useState<any[]>([]);

  // Sync Integrity Logic
  const syncIntegrity = useMemo(() => {
    const checksum = (gameState.entropy + gameState.trust + gameState.stress) % 100;
    return checksum > 10 ? 'VALIDATED' : 'DRIFT_DETECTED';
  }, [gameState]);

  // Deliberation Dashboard Data
  const deliberationData = useMemo(() => [
    { name: 'Core', value: 100 - (gameState.entropy * 0.4), color: '#10b981' },
    { name: 'Heart', value: gameState.trust, color: '#ec4899' },
    { name: 'Head', value: 100 - gameState.stress, color: '#3b82f6' },
    { name: 'Gut', value: (gameState.battery + (100 - gameState.arousal)) / 2, color: '#f59e0b' }
  ], [gameState]);

  // Connect unified Hysteresis Stability Monitor
  useHysteresisMonitor(gameState.entropy, traits);

  const [pulseTelemetry, setPulseTelemetry] = useState<PulseTelemetry>(() =>
    computeHeartbeatTelemetry({
      stress: gameState.stress,
      entropy: gameState.entropy,
      trust: gameState.trust,
      arousal: gameState.arousal,
      chatIntensity: 0,
      lastSource: 'idle',
    })
  );
  const pulseDecayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestGameStateRef = useRef(gameState);
  latestGameStateRef.current = gameState;
  const heatmapContainerRef = useRef<HTMLDivElement | null>(null);
  const pulseAnimRef = useRef({
    phaseRad: 0,
    lastFrameTime: 0,
    burstAmplitude: 0,
    bpm: 74,
    isPulsing: false,
    chatIntensity: 0,
  });

  // Real-time Pulse Listener correlating incoming chat intensity with hysteresis-derived heartbeat BPM
  useEffect(() => {
    const handleSimulationPulse = (evt: Event) => {
      const customEvt = evt as CustomEvent<SimulationPulseEventDetail>;
      const detail = customEvt.detail;
      if (!detail) return;

      const measuredIntensity = measureChatIntensity(
        detail.text,
        detail.intensity,
        detail.stateDelta ?? 0
      );

      const nextTelemetry = computeHeartbeatTelemetry({
        stress: detail.stress,
        entropy: detail.entropy,
        trust: detail.trust,
        arousal: detail.arousal,
        chatIntensity: measuredIntensity,
        lastSource: detail.source,
        lastPulseAt: Date.now(),
      });

      setPulseTelemetry(nextTelemetry);

      // Inject acute burst energy into the 60fps RAF oscillator
      pulseAnimRef.current.bpm = nextTelemetry.bpm;
      pulseAnimRef.current.isPulsing = nextTelemetry.isPulsing;
      pulseAnimRef.current.chatIntensity = nextTelemetry.chatIntensity;
      pulseAnimRef.current.burstAmplitude = Math.max(
        pulseAnimRef.current.burstAmplitude,
        Math.min(1, 0.32 + measuredIntensity * 0.68)
      );

      if (pulseDecayTimerRef.current) {
        clearTimeout(pulseDecayTimerRef.current);
      }
      pulseDecayTimerRef.current = setTimeout(() => {
        const current = latestGameStateRef.current;
        const settled = computeHeartbeatTelemetry({
          stress: current.stress,
          entropy: current.entropy,
          trust: current.trust,
          arousal: current.arousal,
          chatIntensity: 0,
          lastSource: 'idle',
          lastPulseAt: Date.now(),
        });
        setPulseTelemetry(settled);
        pulseAnimRef.current.bpm = settled.bpm;
        pulseAnimRef.current.isPulsing = settled.isPulsing;
        pulseAnimRef.current.chatIntensity = 0;
      }, 2600);
    };

    window.addEventListener(SIMULATION_PULSE_EVENT, handleSimulationPulse);
    return () => {
      window.removeEventListener(SIMULATION_PULSE_EVENT, handleSimulationPulse);
      if (pulseDecayTimerRef.current) {
        clearTimeout(pulseDecayTimerRef.current);
      }
    };
  }, []);

  // 60fps requestAnimationFrame oscillator driving GPU-composited CSS custom properties
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') {
      return;
    }

    const reducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return;

    let rafId = 0;

    const tick = (now: number) => {
      const anim = pulseAnimRef.current;
      const dt = anim.lastFrameTime > 0 ? Math.min(0.05, (now - anim.lastFrameTime) / 1000) : 0.016;
      anim.lastFrameTime = now;

      // Exponential burst decay envelope over ~2.6s window
      if (anim.burstAmplitude > 0.001) {
        anim.burstAmplitude *= Math.exp(-dt * 1.15);
        if (anim.burstAmplitude < 0.001) anim.burstAmplitude = 0;
      }

      // Sustained pulse floor while threshold BPM is exceeded
      const sustainedFloor = anim.isPulsing ? 0.52 : 0;
      const effectiveAmp = Math.max(sustainedFloor, anim.burstAmplitude);

      const el = heatmapContainerRef.current;
      if (effectiveAmp > 0.005) {
        // Continuous phase integration prevents frequency-change phase discontinuities
        const omega = 2 * Math.PI * (Math.max(58, anim.bpm) / 60);
        anim.phaseRad = (anim.phaseRad + dt * omega) % (2 * Math.PI);

        // Lub-dub double-beat cardiac waveform (0..1)
        const s1 = Math.pow(Math.max(0, Math.sin(anim.phaseRad)), 4) * 0.78;
        const s2 = Math.pow(Math.max(0, Math.sin(anim.phaseRad - 0.85)), 6) * 0.46;
        const wave = Math.min(1, s1 + s2);

        const ringProgress = anim.phaseRad / (2 * Math.PI);
        if (el) {
          el.style.setProperty('--apex-pulse-scale', (1 + wave * effectiveAmp * 0.011).toFixed(5));
          el.style.setProperty('--apex-pulse-glow', (wave * effectiveAmp * 0.48).toFixed(4));
          el.style.setProperty('--apex-ring-scale', (1 + ringProgress * 0.024 * effectiveAmp).toFixed(5));
          el.style.setProperty('--apex-ring-opacity', ((1 - ringProgress) * 0.65 * effectiveAmp).toFixed(4));
        }
      } else {
        anim.phaseRad = 0;
        if (el) {
          el.style.setProperty('--apex-pulse-scale', '1');
          el.style.setProperty('--apex-pulse-glow', '0');
          el.style.setProperty('--apex-ring-scale', '1');
          el.style.setProperty('--apex-ring-opacity', '0');
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  // Synchronize baseline hysteresis recovery / strain changes (guarded against redundant updates)
  useEffect(() => {
    setPulseTelemetry((prev) => {
      const next = computeHeartbeatTelemetry({
        stress: gameState.stress,
        entropy: gameState.entropy,
        trust: gameState.trust,
        arousal: gameState.arousal,
        chatIntensity: prev.chatIntensity,
        lastSource: prev.lastSource,
        lastPulseAt: prev.lastPulseAt,
      });
      pulseAnimRef.current.bpm = next.bpm;
      pulseAnimRef.current.isPulsing = next.isPulsing;
      pulseAnimRef.current.chatIntensity = next.chatIntensity;

      if (
        next.bpm === prev.bpm &&
        next.hysteresisStrain === prev.hysteresisStrain &&
        next.isPulsing === prev.isPulsing &&
        next.isBaselineRecovery === prev.isBaselineRecovery
      ) {
        return prev;
      }
      return next;
    });
  }, [gameState.stress, gameState.entropy, gameState.trust, gameState.arousal]);

  const [hiveHandshakes, setHiveHandshakes] = useState<{from: string, to: string, status: string, time: string}[]>([]);
  
  // Real-time handshake events for HIVE_SYNTHESIS_LAYER
  useEffect(() => {
    const interval = setInterval(() => {
      const targets = ['IntensityHeart', 'FragmentationHead', 'VigilanceGut'];
      const target = targets[Math.floor(Math.random() * targets.length)];
      setHiveHandshakes(prev => [{
        from: 'CoreOrchestrator',
        to: target,
        status: Math.random() > 0.1 ? 'ACK_OK' : 'RETRY',
        time: new Date().toLocaleTimeString()
      }, ...prev].slice(0, 5));
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  const logStateChange = (change: string, values: any, delta?: any, boundaryEvent?: any) => {
    const timestamp = new Date().toLocaleTimeString();
    setStateLog(prev => [{
      timestamp,
      change,
      values: { ...values }
    }, ...prev].slice(0, 50));

    if (boundaryEvent) {
      setBoundaryEvents(prev => [{ ...boundaryEvent, savedState: { ...values } }, ...prev].slice(0, 20));
    }
    
    if (delta || boundaryEvent) {
      broadcastDeltaEvent(delta, boundaryEvent);
    }
  };

  const jumpToState = (state: any) => {
    setGameState(state);
    hysteresisSmootherRef.current.reset({
      stress: state.stress ?? 20,
      entropy: state.entropy ?? 40,
      trust: state.trust ?? 30,
      arousal: state.arousal ?? 0,
    });
    logStateChange("Timeline Jump (Rollback)", state);
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    if (activeUiEvents.length > 0) {
      const timer = setTimeout(() => {
        setActiveUiEvents(prev => prev.slice(1));
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [activeUiEvents]);

  // Initial greeting if profile exists
  useEffect(() => {
    if (profile && messages.length === 0) {
      const greeting = profile.greetingMessage || "System online. Simulation ready.";
      setMessages([{ role: 'model', parts: [{ text: greeting }], state: { ...gameState } }]);
      logStateChange("Simulation Initialized", gameState);
    }
  }, [profile]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading || !profile) return;

    const syntaxAudit = SyntaxValidator.validatePromptStructure(input, 'prompt');
    if (!syntaxAudit.isValid) {
      setSimSyntaxError(syntaxAudit.errors.join(' '));
      return;
    }
    setSimSyntaxError(null);
    const cleanInput = syntaxAudit.sanitized;

    const userMsg: Message = { role: 'user', parts: [{ text: cleanInput }] };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    emitSimulationPulse({
      text: cleanInput,
      source: 'user_chat',
      stress: gameState.stress,
      entropy: gameState.entropy,
      trust: gameState.trust,
      arousal: gameState.arousal,
      intensity: gameState.intensity,
    });

    try {
      const somaticInput: SomaticState = {
        proximity: gameState.proximity,
        somaticAnchor: gameState.somaticAnchor,
        kineticVariance: gameState.kineticVariance
      };

      const nextSomatic = computeNextSomaticState(somaticInput, 'DRIFT', gameState.seed);

      let telemetry: any;
      let v3TurnOut: ClosedLoopTurnOutput | null = null;
      let resolvedEntropy = gameState.entropy;
      let resolvedTrust = gameState.trust;

      if (isV3Runtime) {
        v3TurnOut = v3RuntimeRef.current.processTurn(cleanInput, 0.5);
        setLastV3Turn(v3TurnOut);
        resolvedEntropy = Math.round(v3TurnOut.state.E_acute * 100);
        resolvedTrust = Math.round(v3TurnOut.state.T * 100);
        telemetry = {
          S_raw: v3TurnOut.state.S_raw,
          S_MOD: v3TurnOut.state.S_mod,
          S_smooth: v3TurnOut.state.S_smooth,
          activeNode: v3TurnOut.state.active_node,
          anchor: v3TurnOut.state.hanzi_anchor,
          deadbandLocked: v3TurnOut.state.deadband_locked,
        };
      } else {
        const nowEpoch = Date.now();
        const elapsedMs = Math.max(0, nowEpoch - lastChatTurnEpochRef.current);
        lastChatTurnEpochRef.current = nowEpoch;
        telemetry = apexEngineRef.current.computeStep({
          trust_T: gameState.trust / 100,
          validation_V: 0.80,
          entropy_E: gameState.entropy / 100,
          abandonment_A: 0.05,
          elapsed_ms: elapsedMs,
        });
      }

      // Extension 3: [Boundary Hardening] (strictly bypass HEART -> HEAD | GUT)
      const rawSinoLock =
        telemetry.anchor === '融'
          ? '融/Róng (Fuse)'
          : telemetry.anchor === '裂'
            ? '裂/Liè (Fracture)'
            : '守/Shou (Guard)';
      const hardened = applyBoundaryHardening(
        telemetry.activeNode || profile?.invariants?.triadNode || 'HEAD',
        rawSinoLock,
        Number(telemetry.S_smooth ?? profile?.invariants?.sSmooth ?? 0.5),
        Boolean(options.boundaryHardening)
      );
      telemetry = {
        ...telemetry,
        activeNode: hardened.triadNode,
        anchor: hardened.sinoLock,
      };

      const resolvedInvariants = {
        sRaw: telemetry.S_raw ?? profile?.invariants?.sRaw ?? 0.5,
        sSmooth: telemetry.S_smooth ?? profile?.invariants?.sSmooth ?? 0.5,
        sMod: telemetry.S_MOD ?? profile?.invariants?.sMod ?? 0.5,
        triadNode: hardened.triadNode,
        sinoLock: hardened.sinoLock,
      };
      const nativeInvariantsTag = buildNativeInvariantsPromptTag(resolvedInvariants, options);

      const history = messages.map(m => {
        let text = m.parts[0].text;
        if (m.role === 'model' && m.state) {
          const histSmooth = m.state.telemetry?.S_smooth ?? resolvedInvariants.sSmooth;
          const histNode = (m.state.activeTriad || resolvedInvariants.triadNode).toString().toUpperCase();
          const histLock = m.state.telemetry?.anchor || resolvedInvariants.sinoLock;
          text = `[S_smooth=${histSmooth} | NODE:${histNode} | LOCK:${histLock}]\n[INTERNAL_STATE: 🥀=${m.state.entropy}% | 🤝=${m.state.trust}% | 🌊=${m.state.stress}% | 🔋=${m.state.battery}% | 🥵=${m.state.arousal}% | Active=${m.state.activeTriad}]\n${text}`;
        }
        return { role: m.role, parts: [{ text }] };
      });
      
      const engineState = {
        ...gameState,
        entropy: resolvedEntropy,
        trust: resolvedTrust,
        telemetry,
        v3State: v3TurnOut?.state ? { ...v3TurnOut.state, active_node: hardened.triadNode } : undefined,
        v3Contract: v3TurnOut?.contract,
        activeTriad: hardened.triadNode.toLowerCase() as 'heart' | 'head' | 'gut',
      };

      const profileWithInvariants = {
        ...profile,
        invariants: {
          ...(profile?.invariants || {}),
          ...resolvedInvariants,
          compiledTag: nativeInvariantsTag,
        },
      };

      // Extension 2: [Friction Bypass] (> 2 consecutive contradiction turns -> raw UI code component)
      const bypassEval = evaluateFrictionBypass(
        {
          userInput: cleanInput,
          entropyPct: resolvedEntropy,
          trustPct: resolvedTrust,
          triadNode: hardened.triadNode,
          sSmooth: Number(resolvedInvariants.sSmooth),
          vetoTriggered: Boolean(
            v3TurnOut?.ingress?.quarantined || (v3TurnOut?.audit?.repairsApplied?.length ?? 0) > 0
          ),
          previousStreak: contradictionStreakRef.current,
        },
        Boolean(options.frictionBypass)
      );
      contradictionStreakRef.current = bypassEval.nextStreak;

      let result: any;
      if (bypassEval.bypassTriggered) {
        result = {
          text: bypassEval.rawComponentOutput,
          updatedState: engineState,
          delta: {
            beforeState: nativeInvariantsTag.split('\n')[0],
            changeDescription: `Friction Bypass Triggered (${bypassEval.nextStreak} turns)`,
            afterState: `NODE=${hardened.triadNode} | RAW_COMPONENT_EMITTED`,
            evolutionaryImplication: bypassEval.reason,
          },
        };
      } else if (options.isLocalMode) {
        const { simulateCharacterResponseLocal } = await import('../services/apexLocalEngine');
        await new Promise(resolve => setTimeout(resolve, 300));
        result = simulateCharacterResponseLocal(profileWithInvariants, engineState, cleanInput, history, stateLog, options);
      } else {
        result = await simulateCharacterResponse(profileWithInvariants, engineState, cleanInput, history, stateLog, options, nextSomatic);
      }
      
      const finalCleanText = bypassEval.bypassTriggered
        ? result.text
        : applyToneEnforcer(result.text || '', options.toneEnforcer ?? true).text;

      const rawCandidateState = {
        ...engineState,
        ...result.updatedState,
      };
      const smoothedTurn = hysteresisSmootherRef.current.step(
        {
          stress: gameState.stress,
          entropy: gameState.entropy,
          trust: gameState.trust,
          arousal: gameState.arousal,
        },
        {
          stress: rawCandidateState.stress ?? gameState.stress,
          entropy: rawCandidateState.entropy ?? gameState.entropy,
          trust: rawCandidateState.trust ?? gameState.trust,
          arousal: rawCandidateState.arousal ?? gameState.arousal,
        },
        Date.now(),
        rngOptions?.traitGating?.somaticDriftTolerance ?? 0.2
      );

      const newGameState = {
        ...rawCandidateState,
        stress: smoothedTurn.vector.stress,
        entropy: smoothedTurn.vector.entropy,
        trust: smoothedTurn.vector.trust,
        arousal: smoothedTurn.vector.arousal,
        proximity: typeof result.updatedState?.proximity === 'number' ? result.updatedState.proximity : nextSomatic.proximity,
        seed: gameState.seed + 1
      };

      recordSetStateCall('Simulation');
      setGameState(newGameState);
      recordTurnMetric(newGameState);
      emitSimulationPulse({
        text: finalCleanText,
        source: 'model_reply',
        stress: newGameState.stress,
        entropy: newGameState.entropy,
        trust: newGameState.trust,
        arousal: newGameState.arousal,
        intensity: newGameState.intensity,
        stateDelta:
          Math.abs((newGameState.stress ?? 0) - gameState.stress) +
          Math.abs((newGameState.entropy ?? 0) - gameState.entropy),
      });
      logStateChange(`User Interaction: "${cleanInput.substring(0, 20)}..."`, newGameState, result.delta, result.boundaryEvent);
      setMessages(prev => [...prev, { 
        role: 'model', 
        parts: [{ text: finalCleanText }], 
        state: newGameState 
      }]);

      if (result.uiEvents && result.uiEvents.length > 0) {
        setActiveUiEvents(prev => [...prev, ...result.uiEvents]);
      }
    } catch (error) {
      console.error(error);
      setMessages(prev => [...prev, { role: 'model', parts: [{ text: "Error: Simulation engine failure. Check console." }] }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAction = async (actionType: string, label: string) => {
    if (isLoading || !profile) return;
    
    setIsLoading(true);
    let entropyMod = 0;
    let trustMod = 0;
    let stressMod = 0;
    let batteryMod = 0;
    let arousalMod = 0;
    
    let validation_V = 0.80;
    let abandonment_A = 0.05;

    switch(actionType) {
      case 'comfort': trustMod = 10; entropyMod = -5; stressMod = -15; validation_V = 0.95; abandonment_A = 0.05; break;
      case 'past': entropyMod = 15; stressMod = 10; validation_V = 0.50; abandonment_A = 0.10; break;
      case 'noise': entropyMod = 20; stressMod = 25; batteryMod = -5; validation_V = 0.20; abandonment_A = 0.30; break;
      case 'gift': trustMod = 15; stressMod = -5; validation_V = 0.90; abandonment_A = 0.05; break;
      case 'tease': arousalMod = 15; trustMod = 5; validation_V = 0.60; abandonment_A = 0.10; break;
      case 'ignore': entropyMod = 10; trustMod = -10; validation_V = 0.05; abandonment_A = 0.50; break;
      case 'anchor': entropyMod = -15; stressMod = -10; validation_V = 0.80; abandonment_A = 0.05; break;
    }

    const updatedState = {
      ...gameState,
      entropy: Math.max(0, Math.min(100, gameState.entropy + entropyMod)),
      trust: Math.max(0, Math.min(100, gameState.trust + trustMod)),
      stress: Math.max(0, Math.min(100, gameState.stress + stressMod)),
      battery: Math.max(0, Math.min(100, gameState.battery + batteryMod)),
      arousal: Math.max(0, Math.min(100, gameState.arousal + arousalMod)),
    };
    
    let telemetry: any;
    let v3TurnOut: ClosedLoopTurnOutput | null = null;
    if (isV3Runtime) {
      v3TurnOut = v3RuntimeRef.current.processTurn(
        `*User performs action: ${label}*`,
        0.5,
        undefined,
        [updatedState.trust / 100, validation_V, updatedState.entropy / 100, abandonment_A]
      );
      setLastV3Turn(v3TurnOut);
      telemetry = {
        S_raw: v3TurnOut.state.S_raw,
        S_MOD: v3TurnOut.state.S_mod,
        S_smooth: v3TurnOut.state.S_smooth,
        activeNode: v3TurnOut.state.active_node,
        anchor: v3TurnOut.state.hanzi_anchor,
        deadbandLocked: v3TurnOut.state.deadband_locked,
      };
    } else {
      telemetry = apexEngineRef.current.computeStep({
        trust_T: updatedState.trust / 100,
        validation_V,
        entropy_E: updatedState.entropy / 100,
        abandonment_A
      });
    }
    
    const engineState = {
      ...updatedState,
      telemetry,
      v3State: v3TurnOut?.state,
      v3Contract: v3TurnOut?.contract,
      activeTriad: telemetry.activeNode.toLowerCase() as 'heart' | 'head' | 'gut',
    };

    setGameState(engineState);
    emitSimulationPulse({
      text: label,
      source: 'action',
      stress: engineState.stress,
      entropy: engineState.entropy,
      trust: engineState.trust,
      arousal: engineState.arousal,
      intensity: engineState.intensity,
      stateDelta: Math.abs(stressMod) + Math.abs(entropyMod),
    });
    logStateChange(`Action: ${label}`, engineState);

    try {
      // Inject state into the history for the model to understand the evolving character
      const history = messages.map(m => {
        let text = m.parts[0].text;
        if (m.role === 'model' && m.state) {
          text = `[INTERNAL_STATE: 🥀=${m.state.entropy}% | 🤝=${m.state.trust}% | 🌊=${m.state.stress}% | 🔋=${m.state.battery}% | 🥵=${m.state.arousal}% | Active=${m.state.activeTriad}]\n${text}`;
        }
        return { role: m.role, parts: [{ text }] };
      });
      let result;
      if (options.isLocalMode) {
        const { simulateCharacterResponseLocal } = await import('../services/apexLocalEngine');
        await new Promise(resolve => setTimeout(resolve, 300));
        result = simulateCharacterResponseLocal(profile, engineState, `*User performs action: ${label}*`, history, stateLog);
      } else {
        result = await simulateCharacterResponse(profile, engineState, `*User performs action: ${label}*`, history, stateLog, options);
      }
      
      const rawFinalActionState = {
        ...engineState,
        ...result.updatedState
      };
      const smoothedAction = hysteresisSmootherRef.current.step(
        {
          stress: gameState.stress,
          entropy: gameState.entropy,
          trust: gameState.trust,
          arousal: gameState.arousal,
        },
        {
          stress: rawFinalActionState.stress ?? engineState.stress,
          entropy: rawFinalActionState.entropy ?? engineState.entropy,
          trust: rawFinalActionState.trust ?? engineState.trust,
          arousal: rawFinalActionState.arousal ?? engineState.arousal,
        },
        Date.now(),
        rngOptions?.traitGating?.somaticDriftTolerance ?? 0.2
      );
      const finalState = {
        ...rawFinalActionState,
        stress: smoothedAction.vector.stress,
        entropy: smoothedAction.vector.entropy,
        trust: smoothedAction.vector.trust,
        arousal: smoothedAction.vector.arousal,
      };
      setGameState(finalState);
      recordTurnMetric(finalState);
      emitSimulationPulse({
        text: result.text || label,
        source: 'model_reply',
        stress: finalState.stress,
        entropy: finalState.entropy,
        trust: finalState.trust,
        arousal: finalState.arousal,
        intensity: finalState.intensity,
      });
      
      setMessages(prev => [...prev, { 
        role: 'model', 
        parts: [{ text: result.text }], 
        state: finalState 
      }]);

      if (result.uiEvents && result.uiEvents.length > 0) {
        setActiveUiEvents(prev => [...prev, ...result.uiEvents]);
      }
    } catch (error) {
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRngRoll = async () => {
    if (isLoading || !profile) return;
    setIsLoading(true);

    // Use a simple hash of the current time for a seed
    const seed = Date.now();
    // Simple mulberry32 for the simulation UI roll
    let t = seed + 0x6D2B79F5;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    const roll = ((t ^ t >>> 14) >>> 0) / 4294967296;

    let eventText = "";
    let stateUpdate: any = { ...gameState };

    if (roll < 0.2) {
      eventText = "System Event: [🛤️_TRAUMA_SPIKE] detected. Entropy +20%.";
      stateUpdate.entropy = Math.min(100, stateUpdate.entropy + 20);
    } else if (roll < 0.4) {
      eventText = "System Event: [🤝_TRUST_RESONANCE] detected. Trust +15%.";
      stateUpdate.trust = Math.min(100, stateUpdate.trust + 15);
    } else if (roll < 0.6) {
      eventText = "System Event: [🔋_BATTERY_DRAIN] detected. Battery -20%.";
      stateUpdate.battery = Math.max(0, stateUpdate.battery - 20);
    } else if (roll < 0.8) {
      eventText = "System Event: [🌊_STRESS_WAVE] detected. Stress +15%.";
      stateUpdate.stress = Math.min(100, stateUpdate.stress + 15);
    } else {
      eventText = "System Event: [🌪️_STAGNATION_CHECK] passed. No change.";
    }

    if (isV3Runtime) {
      const v3TurnOut = v3RuntimeRef.current.processTurn(
        eventText,
        0.5,
        undefined,
        [stateUpdate.trust / 100, 0.50, stateUpdate.entropy / 100, 0.05]
      );
      setLastV3Turn(v3TurnOut);
      stateUpdate = {
        ...stateUpdate,
        telemetry: {
          S_raw: v3TurnOut.state.S_raw,
          S_MOD: v3TurnOut.state.S_mod,
          S_smooth: v3TurnOut.state.S_smooth,
          activeNode: v3TurnOut.state.active_node,
          anchor: v3TurnOut.state.hanzi_anchor,
          deadbandLocked: v3TurnOut.state.deadband_locked,
        },
        v3State: v3TurnOut.state,
        v3Contract: v3TurnOut.contract,
        activeTriad: v3TurnOut.state.active_node.toLowerCase(),
      };
    }

    setGameState(stateUpdate);
    recordTurnMetric(stateUpdate);
    emitSimulationPulse({
      text: eventText,
      source: 'rng',
      stress: stateUpdate.stress,
      entropy: stateUpdate.entropy,
      trust: stateUpdate.trust,
      arousal: stateUpdate.arousal,
      intensity: stateUpdate.intensity,
      stateDelta:
        Math.abs(stateUpdate.stress - gameState.stress) +
        Math.abs(stateUpdate.entropy - gameState.entropy),
    });
    logStateChange("RNG Roll", stateUpdate);
    
    // Add the system event to the message history
    const systemMsg: Message = { 
      role: 'model', 
      parts: [{ text: `*${eventText}*` }],
      state: stateUpdate
    };
    setMessages(prev => [...prev, systemMsg]);

    try {
      // Inject state into the history
      const history = [...messages, systemMsg].map(m => {
        let text = m.parts[0].text;
        if (m.role === 'model' && m.state) {
          text = `[INTERNAL_STATE: 🥀=${m.state.entropy}% | 🤝=${m.state.trust}% | 🌊=${m.state.stress}% | 🔋=${m.state.battery}% | 🥵=${m.state.arousal}% | Active=${m.state.activeTriad}]\n${text}`;
        }
        return { role: m.role, parts: [{ text }] };
      });
      
      // Trigger a character response to their own internal state shift
      let result;
      if (options.isLocalMode) {
        const { simulateCharacterResponseLocal } = await import('../services/apexLocalEngine');
        await new Promise(resolve => setTimeout(resolve, 300));
        result = simulateCharacterResponseLocal(profile, stateUpdate, `*(Internal State Shift Detected: ${eventText} How does this affect your current thoughts and somatic state?)*`, history, stateLog);
      } else {
        result = await simulateCharacterResponse(profile, stateUpdate, `*(Internal State Shift Detected: ${eventText} How does this affect your current thoughts and somatic state?)*`, history, stateLog, options);
      }
      
      const finalState = {
        ...stateUpdate,
        ...result.updatedState
      };
      setGameState(finalState);
      
      setMessages(prev => [...prev, { 
        role: 'model', 
        parts: [{ text: result.text }], 
        state: finalState 
      }]);

      if (result.uiEvents && result.uiEvents.length > 0) {
        setActiveUiEvents(prev => [...prev, ...result.uiEvents]);
      }
    } catch (error) {
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  if (!profile) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-center p-8">
        <div className="w-16 h-16 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center mb-4 text-zinc-500">
          <Activity size={32} />
        </div>
        <h3 className="text-xl font-semibold text-zinc-100 mb-2">No Profile Generated</h3>
        <p className="text-zinc-400 max-w-md">Generate a profile in the Generator tab first to start the interactive simulation.</p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto h-full flex flex-col gap-4 relative overflow-hidden p-4">
      {/* Simulation Header / Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2 shrink-0">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <Activity size={16} className="text-emerald-400" />
            <h2 className="text-sm font-bold text-zinc-100 uppercase tracking-tighter whitespace-nowrap">
              {engineMode === 'v3_0' ? 'Apex Simulation V3.0' : engineMode === 'hybrid' ? 'Apex Simulation Hybrid' : 'Apex Simulation V20.4'}
            </h2>
          </div>

          <div className="inline-flex rounded-lg bg-zinc-900 border border-zinc-800 p-0.5 text-[10px] font-mono">
            {([
              ['v20_4', 'V20.4'],
              ['v3_0', 'V3.0'],
              ['hybrid', 'Hybrid'],
            ] as const).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setOptions({ engineMode: val })}
                className={clsx(
                  'px-2 py-0.5 rounded whitespace-nowrap shrink-0 transition-colors',
                  engineMode === val
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold'
                    : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                )}
              >
                {label}
              </button>
            ))}
          </div>
          
          <div className="flex items-center gap-4 border-l border-zinc-800 pl-4">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono text-zinc-500 uppercase">Integrity:</span>
              <div className={clsx(
                "flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-mono font-bold border",
                syncIntegrity === 'VALIDATED' ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400" : "bg-amber-500/10 border-amber-500/30 text-amber-400"
              )}>
                {syncIntegrity === 'VALIDATED' ? <CheckCircle2 size={10} /> : <AlertTriangle size={10} />}
                {syncIntegrity}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono text-zinc-500 uppercase">Mode:</span>
              <span className="text-[10px] font-mono text-zinc-300 bg-zinc-900 px-2 py-0.5 rounded border border-zinc-800 whitespace-nowrap">
                {options.isLocalMode ? 'LOCAL_DETERMINISTIC' : 'GEMINI_CLOUD_SYNC'}
              </span>
            </div>
            <div className="flex items-center gap-2 font-mono text-[10px] tabular-nums">
              <span className="text-zinc-500 uppercase">Heartbeat:</span>
              <span
                className={clsx(
                  'px-2 py-0.5 rounded border whitespace-nowrap font-bold',
                  pulseTelemetry.isPulsing
                    ? 'bg-red-500/15 border-red-500/40 text-red-400'
                    : pulseTelemetry.isBaselineRecovery
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                    : 'bg-zinc-900 border-zinc-800 text-zinc-300'
                )}
              >
                {pulseTelemetry.bpm} BPM · {pulseTelemetry.isBaselineRecovery ? 'DECAY <20%' : `HYST ${pulseTelemetry.hysteresisStrain}%`}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isV3Runtime && (
            <button
              type="button"
              onClick={() => {
                v3RuntimeRef.current.reset((options.trust ?? 25) / 100);
                setLastV3Turn(null);
              }}
              className="text-[10px] font-mono text-zinc-300 hover:text-emerald-300 flex items-center gap-1 bg-zinc-900 px-2.5 py-1 rounded-lg border border-zinc-800 whitespace-nowrap shrink-0"
              title="Reset V3.0 Closed-Loop Session"
            >
              <RotateCcw size={10} />
              Reset Session
            </button>
          )}
          <div className="text-[10px] font-mono text-zinc-500 flex items-center gap-2 bg-zinc-900 px-3 py-1 rounded-lg border border-zinc-800 tabular-nums">
            <Clock size={10} />
            {new Date().toLocaleTimeString()}
          </div>
        </div>
      </div>

      {/* Expandable Inline Sino-Lock & Hysteresis Multi-Turn Decay Telemetry */}
      <div className="shrink-0 max-h-[42vh] overflow-y-auto">
        <SinoHysteresisTelemetryInspector
          mode="inline"
          defaultExpanded={false}
          title="Sino-Lock & Hysteresis Multi-Turn Decay Inspector"
          liveTurnHistory={turnHistory}
        />
      </div>

      <div className="flex-1 flex gap-6 min-h-0">
      {/* Visual Effects Overlay */}
      <AnimatePresence>
        {activeUiEvents.map((event, i) => {
          return (
            <div key={`event-${i}`} className="absolute inset-0 pointer-events-none z-50 flex items-center justify-center">
              {event.type === 'flash' && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: (event.intensity || 5) / 10 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.5 }}
                  className="absolute inset-0 mix-blend-overlay"
                  style={{ backgroundColor: event.color || 'red' }}
                />
              )}
              {event.type === 'shake' && (
                <motion.div
                  initial={{ x: 0, y: 0 }}
                  animate={{ 
                    x: [0, -10, 10, -10, 10, 0], 
                    y: [0, 10, -10, 10, -10, 0] 
                  }}
                  transition={{ duration: 0.5, repeat: Math.ceil((event.intensity || 5) / 2) }}
                  className="absolute inset-0 border-4 border-red-500/50"
                />
              )}
              {event.type === 'glitch' && (
                <motion.div
                  initial={{ opacity: 0, scale: 1 }}
                  animate={{ opacity: [0, 1, 0, 1, 0], scale: [1, 1.05, 0.95, 1.02, 1] }}
                  transition={{ duration: 0.3, repeat: 2 }}
                  className="absolute inset-0 mix-blend-difference bg-white/10"
                />
              )}
              {event.message && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  className="bg-zinc-900/90 border border-emerald-500/50 text-emerald-400 font-mono text-sm px-6 py-3 rounded-lg shadow-2xl backdrop-blur-sm z-50"
                >
                  {event.message}
                </motion.div>
              )}
            </div>
          );
        })}
      </AnimatePresence>

      {/* Simulation Sidebar */}
      <div className="w-80 shrink-0 flex flex-col gap-4 overflow-y-auto pr-2">
        <div className="bg-zinc-900/50 border border-zinc-800 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xs font-mono text-zinc-500 uppercase tracking-wider flex items-center gap-2">
              <Zap size={14} className="text-emerald-400" />
              Apex State Monitor
            </h3>
            <select 
              value={gameState.worldState}
              onChange={(e) => setGameState(prev => ({ ...prev, worldState: e.target.value as any }))}
              className="bg-zinc-950 border border-zinc-800 text-[10px] font-mono text-zinc-400 rounded px-1 py-0.5 focus:outline-none focus:border-emerald-500/50"
            >
              <option value="Neutral">Neutral</option>
              <option value="Work Stress">Work Stress</option>
              <option value="Late Night">Late Night</option>
              <option value="Sanctuary">Sanctuary</option>
            </select>
          </div>
          
          <div className="space-y-4">
            <div>
              <div className="flex justify-between mb-1">
                <span className="text-[10px] text-zinc-500 uppercase font-mono">🥀 Entropy</span>
                <span className="text-[10px] font-mono text-emerald-400">{gameState.entropy}%</span>
              </div>
              <div className="h-1 bg-zinc-800 rounded-full overflow-hidden">
                <motion.div 
                  className="h-full bg-emerald-500"
                  animate={{ width: `${gameState.entropy}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <span className="text-[10px] text-zinc-500 uppercase font-mono">🤝 Trust</span>
                <span className="text-[10px] font-mono text-emerald-400">{gameState.trust}%</span>
              </div>
              <div className="h-1 bg-zinc-800 rounded-full overflow-hidden">
                <motion.div 
                  className="h-full bg-emerald-500"
                  animate={{ width: `${gameState.trust}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-[10px] text-zinc-500 uppercase font-mono">🔋 Battery</span>
                  <span className="text-[10px] font-mono text-emerald-400">{gameState.battery}%</span>
                </div>
                <div className="h-1 bg-zinc-800 rounded-full overflow-hidden">
                  <motion.div 
                    className="h-full bg-emerald-500"
                    animate={{ width: `${gameState.battery}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-[10px] text-zinc-500 uppercase font-mono">🌊 Stress</span>
                  <span className="text-[10px] font-mono text-emerald-400">{gameState.stress}%</span>
                </div>
                <div className="h-1 bg-zinc-800 rounded-full overflow-hidden">
                  <motion.div 
                    className="h-full bg-emerald-500"
                    animate={{ width: `${gameState.stress}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-[10px] text-zinc-500 uppercase font-mono">🥵 Arousal</span>
                  <span className="text-[10px] font-mono text-emerald-400">{gameState.arousal}%</span>
                </div>
                <div className="h-1 bg-zinc-800 rounded-full overflow-hidden">
                  <motion.div 
                    className="h-full bg-emerald-500"
                    animate={{ width: `${gameState.arousal}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-[10px] text-zinc-500 uppercase font-mono">🔥 Intensity</span>
                  <span className="text-[10px] font-mono text-emerald-400">{gameState.intensity}/10</span>
                </div>
                <div className="h-1 bg-zinc-800 rounded-full overflow-hidden">
                  <motion.div 
                    className="h-full bg-emerald-500"
                    animate={{ width: `${gameState.intensity * 10}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6">
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-[10px] font-mono text-zinc-500 uppercase flex items-center gap-2">
                <Shield size={10} />
                Local Performance Mode
              </h4>
              <button
                onClick={() => useGeneratorStore.getState().setOptions({ isLocalMode: !options.isLocalMode })}
                className={`w-8 h-4 rounded-full transition-colors relative ${options.isLocalMode ? 'bg-blue-500' : 'bg-zinc-800'}`}
              >
                <div className={`absolute top-0.5 w-3 h-3 rounded-full bg-white transition-all ${options.isLocalMode ? 'left-4.5' : 'left-0.5'}`} />
              </button>
            </div>
            <p className="text-[8px] text-zinc-600 font-mono leading-tight">
              {options.isLocalMode 
                ? "BYPASSING CLOUD: Relying on deterministic local RNG and somatic drift." 
                : "CLOUD ACTIVE: Synchronizing with Gemini for high-fidelity responses."}
            </p>
          </div>

          <div className="mt-6">
            <h4 className="text-[10px] font-mono text-zinc-500 uppercase mb-3 flex items-center gap-2">
              <Shield size={10} />
              Logic Burger Stack
            </h4>
            <div className="flex flex-col gap-1">
              <div className={clsx(
                "h-6 rounded-t-lg border-x border-t text-[9px] font-mono uppercase flex items-center justify-center transition-all",
                gameState.activeLayer === 'top' ? "bg-emerald-500 text-zinc-950 border-emerald-400" : "bg-zinc-950 border-zinc-800 text-zinc-600"
              )}>Top Bun: Backstory</div>
              <div className={clsx(
                "h-10 border text-[9px] font-mono uppercase flex items-center justify-center transition-all",
                gameState.activeLayer === 'patty' ? "bg-emerald-500 text-zinc-950 border-emerald-400" : "bg-zinc-950 border-zinc-800 text-zinc-600"
              )}>The Patty: Active Logic</div>
              <div className={clsx(
                "h-6 rounded-b-lg border-x border-b text-[9px] font-mono uppercase flex items-center justify-center transition-all",
                gameState.activeLayer === 'bottom' ? "bg-emerald-500 text-zinc-950 border-emerald-400" : "bg-zinc-950 border-zinc-800 text-zinc-600"
              )}>Bottom Bun: Directives</div>
            </div>
          </div>

          <div className="mt-6">
            <h4 className="text-[10px] font-mono text-zinc-500 uppercase mb-3 flex items-center justify-between">
              <span className="flex items-center gap-2"><Activity size={10} /> Hive Sync Monitor</span>
            </h4>
            <div className="bg-zinc-950 border border-zinc-800 rounded-lg p-2 space-y-1 mb-4 h-24 overflow-hidden relative">
              <div className="absolute inset-0 pointer-events-none shadow-[inset_0_0_10px_rgba(0,0,0,0.5)]" />
              {hiveHandshakes.map((h, i) => (
                <div key={i} className="text-[8px] font-mono flex items-center gap-1 opacity-80">
                  <span className="text-zinc-600">[{h.time}]</span> 
                  <span className="text-blue-400">{h.from}</span>
                  <span className="text-zinc-500">→</span>
                  <span className="text-purple-400">{h.to}</span>
                  <span className={h.status === 'ACK_OK' ? 'text-emerald-400' : 'text-amber-400'}>{h.status}</span>
                </div>
              ))}
            </div>
            
            <h4 className="text-[10px] font-mono text-zinc-500 uppercase mb-3 flex items-center gap-2">
              <Activity size={10} />
              Triad Bulkheads
            </h4>
            <div className="grid grid-cols-3 gap-2">
              <div className={clsx(
                "flex flex-col items-center gap-1 p-2 rounded-lg border transition-all",
                gameState.activeTriad === 'heart' ? "bg-emerald-500/20 border-emerald-500 text-emerald-400" : "bg-zinc-950 border-zinc-800 text-zinc-600"
              )}>
                <Heart size={14} />
                <span className="text-[8px] font-mono uppercase">Heart</span>
              </div>
              <div className={clsx(
                "flex flex-col items-center gap-1 p-2 rounded-lg border transition-all",
                gameState.activeTriad === 'head' ? "bg-emerald-500/20 border-emerald-500 text-emerald-400" : "bg-zinc-950 border-zinc-800 text-zinc-600"
              )}>
                <Brain size={14} />
                <span className="text-[8px] font-mono uppercase">Head</span>
              </div>
              <div className={clsx(
                "flex flex-col items-center gap-1 p-2 rounded-lg border transition-all",
                gameState.activeTriad === 'gut' ? "bg-emerald-500/20 border-emerald-500 text-emerald-400" : "bg-zinc-950 border-zinc-800 text-zinc-600"
              )}>
                <Shield size={14} />
                <span className="text-[8px] font-mono uppercase">Gut</span>
              </div>
            </div>

            {isV3Runtime && (
              <div className="mt-4 pt-3 border-t border-zinc-800/80 space-y-1.5 font-mono text-[10px] tabular-nums">
                <div className="flex items-center justify-between text-zinc-400">
                  <span>Allostatic S_smooth</span>
                  <span className="text-emerald-400 font-bold">{lastV3Turn ? lastV3Turn.state.S_smooth.toFixed(4) : 'init'}</span>
                </div>
                <div className="flex items-center justify-between text-zinc-400">
                  <span>Trauma Load L / λ</span>
                  <span className="text-zinc-200">{lastV3Turn ? `${lastV3Turn.state.L_trauma.toFixed(4)} / ${lastV3Turn.state.lambda_eff.toFixed(4)}` : '0.0000 / 0.0350'}</span>
                </div>
                <div className="flex items-center justify-between text-zinc-400">
                  <span>Deadband / Anchor</span>
                  <span className={lastV3Turn?.state.deadband_locked ? 'text-amber-400' : 'text-emerald-400'}>
                    {lastV3Turn ? `${lastV3Turn.state.deadband_locked ? `LOCK(${lastV3Turn.state.lock_turns_remaining}t)` : 'OPEN'} ${lastV3Turn.state.hanzi_anchor}` : 'OPEN'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-zinc-500">
                  <span>Ledger Chain</span>
                  <span className="truncate max-w-[130px] text-zinc-300">
                    {lastV3Turn ? `v${lastV3Turn.ledgerVersion}:${lastV3Turn.ledgerHash.slice(0, 10)}` : 'v0:genesis'}
                  </span>
                </div>
                {lastV3Turn?.ingress.quarantined && (
                  <div className="text-red-400 text-[9px] pt-1">
                    Ingress Quarantined: {lastV3Turn.ingress.flags.join(', ')}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="bg-zinc-900/50 border border-zinc-800 rounded-xl p-5">
          <h3 className="text-xs font-mono text-zinc-500 uppercase tracking-wider mb-4 flex items-center gap-2">
            <Activity size={14} className="text-emerald-400" />
            Interactive Mechanics
          </h3>
          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => handleAction('comfort', 'Offer Comfort')} className="p-2 bg-zinc-950 border border-zinc-800 rounded-lg text-[9px] font-mono text-zinc-400 hover:text-emerald-400 hover:border-emerald-500/50 transition-all">Offer Comfort</button>
            <button onClick={() => handleAction('past', 'Ask about Past')} className="p-2 bg-zinc-950 border border-zinc-800 rounded-lg text-[9px] font-mono text-zinc-400 hover:text-emerald-400 hover:border-emerald-500/50 transition-all">Ask about Past</button>
            <button onClick={() => handleAction('noise', 'Loud Noise')} className="p-2 bg-zinc-950 border border-zinc-800 rounded-lg text-[9px] font-mono text-zinc-400 hover:text-emerald-400 hover:border-emerald-500/50 transition-all">Loud Noise</button>
            <button onClick={() => handleAction('gift', 'Give Gift')} className="p-2 bg-zinc-950 border border-zinc-800 rounded-lg text-[9px] font-mono text-zinc-400 hover:text-emerald-400 hover:border-emerald-500/50 transition-all">Give Gift</button>
            <button onClick={() => handleAction('tease', 'Tease/Flirt')} className="p-2 bg-zinc-950 border border-zinc-800 rounded-lg text-[9px] font-mono text-zinc-400 hover:text-emerald-400 hover:border-emerald-500/50 transition-all">Tease/Flirt</button>
            <button onClick={() => handleAction('ignore', 'Ignore/Cold')} className="p-2 bg-zinc-950 border border-zinc-800 rounded-lg text-[9px] font-mono text-zinc-400 hover:text-emerald-400 hover:border-emerald-500/50 transition-all">Ignore/Cold</button>
            <button onClick={() => handleAction('anchor', 'Sensory Anchor')} className="p-2 bg-zinc-950 border border-zinc-800 rounded-lg text-[9px] font-mono text-zinc-400 hover:text-emerald-400 hover:border-emerald-500/50 transition-all col-span-2">Use Sensory Anchor</button>
          </div>
          <button
            onClick={handleRngRoll}
            className="w-full mt-4 py-2 bg-zinc-950 border border-zinc-800 hover:border-emerald-500/50 hover:bg-zinc-900 rounded-lg text-xs font-mono text-zinc-400 hover:text-emerald-400 transition-all flex items-center justify-center gap-2"
          >
            <Dices size={14} />
            RNG Event Engine
          </button>
        </div>

        <div className="bg-zinc-900/50 border border-zinc-800 rounded-xl p-5 flex-1 overflow-hidden flex flex-col">
          <h3 className="text-xs font-mono text-zinc-500 uppercase tracking-wider mb-4">Somatic Body Map</h3>
          <div className="space-y-2 mb-4">
            <div className="flex items-center justify-between text-[9px] font-mono">
              <span className="text-zinc-500">Hands</span>
              <span className={clsx(gameState.entropy > 60 ? "text-amber-500" : "text-zinc-700")}>{gameState.entropy > 60 ? "Tremor" : "Steady"}</span>
            </div>
            <div className="flex items-center justify-between text-[9px] font-mono">
              <span className="text-zinc-500">Jaw</span>
              <span className={clsx(gameState.stress > 50 ? "text-amber-500" : "text-zinc-700")}>{gameState.stress > 50 ? "Locked" : "Relaxed"}</span>
            </div>
            <div className="flex items-center justify-between text-[9px] font-mono">
              <span className="text-zinc-500">Breath</span>
              <span className={clsx(gameState.arousal > 40 || gameState.entropy > 70 ? "text-amber-500" : "text-zinc-700")}>{gameState.arousal > 40 ? "Heavy" : gameState.entropy > 70 ? "Shallow" : "Deep"}</span>
            </div>
            <div className="flex items-center justify-between text-[9px] font-mono">
              <span className="text-zinc-500">Gaze</span>
              <span className={clsx(gameState.trust < 30 ? "text-amber-500" : "text-zinc-700")}>{gameState.trust < 30 ? "Averted" : "Direct"}</span>
            </div>
          </div>
          
          <div className="space-y-2 mb-4 border-t border-zinc-800/50 pt-4">
            <div className="flex items-center justify-between text-[9px] font-mono">
              <span className="text-zinc-500">Somatic Anchor</span>
              <span className="text-emerald-400 font-bold ml-2 text-right">{gameState.somaticAnchor}</span>
            </div>
            <div className="flex items-center justify-between text-[9px] font-mono">
              <span className="text-zinc-500">Proximity</span>
              <span className="text-emerald-400 font-bold ml-2 text-right">{typeof gameState.proximity === 'number' ? gameState.proximity.toFixed(2) : gameState.proximity}m</span>
            </div>
          </div>
          
          <div className="mt-4 mb-4">
            <h3 className="text-[10px] font-mono text-zinc-500 uppercase tracking-wider mb-2 flex items-center justify-between">
              <span className="flex items-center gap-2">
                <Activity size={10} />
                Delta Tracker (Entropy vs Stress)
              </span>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 px-1.5 py-0.5 rounded bg-zinc-950 border border-zinc-800" title="Squeezebox Compression Ratio">
                  <Database size={10} className="text-purple-500" />
                  <span className="text-[9px] font-mono font-bold text-purple-400">
                    {(options.squeezeboxCompression === 'extreme' ? 78.4 : options.squeezeboxCompression === 'advanced' ? 62.1 : options.squeezeboxCompression === 'standard' ? 45.8 : 22.3).toFixed(1)}% RATIO
                  </span>
                </div>
                <div className="flex items-center gap-2 px-1.5 py-0.5 rounded bg-zinc-950 border border-zinc-800">
                  <Layers size={10} className={clsx(cohesionStability < 40 ? "text-red-500" : "text-emerald-500")} />
                  <span className={clsx("text-[9px] font-mono font-bold", cohesionStability < 40 ? "text-red-400" : "text-emerald-400")}>
                    {cohesionStability.toFixed(1)}%
                  </span>
                </div>
                <button 
                  onClick={() => exportSomaticFlightLog(stateLog)}
                  className="p-1 rounded hover:bg-zinc-800 text-zinc-500 hover:text-emerald-400 transition-colors"
                  title="Somatic Flight Recorder (Export Data)"
                >
                  <Download size={12} />
                </button>
              </div>
            </h3>
            <div className="h-24 w-full bg-zinc-950 border border-zinc-800 rounded-lg overflow-hidden">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={[...stateLog].reverse()}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
                  <XAxis dataKey="timestamp" hide />
                  <YAxis domain={[0, 100]} hide />
                  <RechartsTooltip 
                    contentStyle={{ backgroundColor: '#09090b', border: '1px solid #27272a', fontSize: '10px', color: '#a1a1aa' }}
                    itemStyle={{ fontSize: '10px' }}
                    labelStyle={{ display: 'none' }}
                  />
                  <Line type="monotone" dataKey="values.entropy" name="Entropy" stroke="#10b981" strokeWidth={1.5} dot={false} isAnimationActive={false} />
                  <Line type="monotone" dataKey="values.stress" name="Stress" stroke="#f59e0b" strokeWidth={1.5} dot={false} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
            
            <h3 className="text-[10px] items-center gap-2 font-mono text-zinc-500 uppercase tracking-wider mt-4 mb-2 flex justify-between">
              <span className="flex items-center gap-2">
                <Dices size={10} />
                Generations vs Drift Correlation
              </span>
            </h3>
            <div className="h-20 w-full bg-zinc-950 border border-zinc-800 rounded-lg overflow-hidden flex items-center justify-center">
               <EntropyGenerationChart />
            </div>
          </div>
          
          <h3 className="text-xs font-mono text-zinc-500 uppercase tracking-wider mb-4">State Log</h3>
          <div className="flex-1 overflow-y-auto space-y-3 pr-2">
            {stateLog.map((log, i) => (
              <div key={i} className="text-[9px] font-mono border-l border-zinc-800 pl-3 py-1">
                <div className="text-zinc-600">{log.timestamp}</div>
                <div className="text-zinc-300 truncate">{log.change}</div>
                <div className="text-emerald-500/70">🥀{log.values.entropy} 🤝{log.values.trust} 🌊{log.values.stress}</div>
              </div>
            ))}
          </div>
        </div>
      </div>


      {/* Chat Interface */}
      <div className="flex-1 bg-zinc-900/50 border border-zinc-800 rounded-xl overflow-hidden flex flex-col">
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <AnimatePresence initial={false}>
            {messages.map((msg, idx) => (
              <motion.div 
                key={idx} 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={clsx("flex gap-4", msg.role === 'user' ? "flex-row-reverse" : "flex-row")}
              >
                <div className={clsx(
                  "w-8 h-8 rounded-lg flex items-center justify-center shrink-0",
                  msg.role === 'user' 
                    ? "bg-zinc-800 text-zinc-300" 
                    : "bg-emerald-500/10 border border-emerald-500/20 text-emerald-400"
                )}>
                  {msg.role === 'user' ? <User size={16} /> : <Cpu size={16} />}
                </div>
                <div className={clsx(
                  "max-w-[85%] rounded-2xl px-5 py-3.5 text-sm leading-relaxed",
                  msg.role === 'user'
                    ? "bg-zinc-800 text-zinc-200 rounded-tr-sm"
                    : "bg-zinc-950 border border-zinc-800 text-zinc-300 rounded-tl-sm shadow-lg shadow-black/20"
                )}>
                  <div className="markdown-body prose prose-invert prose-sm max-w-none prose-p:leading-relaxed">
                    <Markdown>{msg.parts[0].text}</Markdown>
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
          {isLoading && (
            <div className="flex gap-4">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                <Cpu size={16} />
              </div>
              <div className="bg-zinc-950 border border-zinc-800 rounded-2xl rounded-tl-sm px-5 py-3.5 flex items-center gap-2">
                <Loader2 size={16} className="animate-spin text-emerald-400" />
                <span className="text-sm text-zinc-500 font-mono">Simulating Apex Logic...</span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        <div className="p-4 bg-zinc-950 border-t border-zinc-800">
          <div className="flex items-center gap-2 mb-3 overflow-x-auto pb-1 scrollbar-none">
             <button 
                onClick={() => setActiveTab('chat')}
                className={clsx("flex items-center gap-1.5 px-3 py-1 rounded-md text-[10px] font-mono uppercase transition-all shrink-0", activeTab === 'chat' ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30" : "text-zinc-500 hover:text-zinc-300")}
             >
                <Cpu size={11} /> Chat Sandbox
             </button>
             <button 
                onClick={() => setActiveTab('monitor')}
                className={clsx("flex items-center gap-1.5 px-3 py-1 rounded-md text-[10px] font-mono uppercase transition-all shrink-0", activeTab === 'monitor' ? "bg-purple-500/20 text-purple-400 border border-purple-500/30" : "text-zinc-500 hover:text-zinc-300")}
             >
                <BarChart2 size={11} /> Somatic Radar
             </button>
             <button 
                onClick={() => setActiveTab('timeline')}
                className={clsx("flex items-center gap-1.5 px-3 py-1 rounded-md text-[10px] font-mono uppercase transition-all shrink-0", activeTab === 'timeline' ? "bg-blue-500/20 text-blue-400 border border-blue-500/30" : "text-zinc-500 hover:text-zinc-300")}
             >
                <History size={11} /> Evolutionary Timeline
             </button>
             <button 
                onClick={() => setActiveTab('hysteresis-graph')}
                className={clsx("flex items-center gap-1.5 px-3 py-1 rounded-md text-[10px] font-mono uppercase transition-all shrink-0 whitespace-nowrap", activeTab === 'hysteresis-graph' ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30" : "text-zinc-500 hover:text-zinc-300")}
             >
                <TrendingUp size={11} /> Hysteresis vs Entropy
             </button>
             <button 
                onClick={() => setActiveTab('stress-heatmap')}
                className={clsx("flex items-center gap-1.5 px-3 py-1 rounded-md text-[10px] font-mono uppercase transition-all shrink-0 whitespace-nowrap", activeTab === 'stress-heatmap' ? "bg-red-500/20 text-red-400 border border-red-500/30" : "text-zinc-500 hover:text-zinc-300")}
             >
                <Compass size={11} /> Stress Heatmap
             </button>
             <button
                onClick={() => setActiveTab('benchmark-90')}
                className={clsx("flex items-center gap-1.5 px-3 py-1 rounded-md text-[10px] font-mono uppercase transition-all shrink-0 whitespace-nowrap", activeTab === 'benchmark-90' ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30" : "text-zinc-500 hover:text-zinc-300")}
             >
                <Play size={11} /> 90-Turn Benchmark
             </button>
             <button 
                onClick={() => setActiveTab('trait-centrifuge' as any)}
                className={clsx("flex items-center gap-1.5 px-3 py-1 rounded-md text-[10px] font-mono uppercase transition-all shrink-0 whitespace-nowrap", activeTab === ('trait-centrifuge' as any) ? "bg-teal-500/20 text-teal-400 border border-teal-500/30" : "text-zinc-500 hover:text-zinc-300")}
             >
                <ShieldAlert size={11} /> Trait Centrifuge
             </button>
             <button 
                onClick={() => setActiveTab('hive-sync-audit' as any)}
                className={clsx("flex items-center gap-1.5 px-3 py-1 rounded-md text-[10px] font-mono uppercase transition-all shrink-0 whitespace-nowrap", activeTab === ('hive-sync-audit' as any) ? "bg-indigo-500/20 text-indigo-400 border border-indigo-500/30" : "text-zinc-500 hover:text-zinc-300")}
             >
                <Activity size={11} /> Sync Audit
             </button>
             <button 
                onClick={() => setActiveTab('sync-timeline' as any)}
                className={clsx("flex items-center gap-1.5 px-3 py-1 rounded-md text-[10px] font-mono uppercase transition-all shrink-0 whitespace-nowrap", activeTab === ('sync-timeline' as any) ? "bg-blue-500/20 text-blue-400 border border-blue-500/30" : "text-zinc-500 hover:text-zinc-300")}
             >
                <GitBranch size={11} /> Sync Timeline
             </button>
             
             {DEBUG_MODE && (
               <>
                 <button 
                    onClick={() => setActiveTab('sync-history')}
                    className={clsx("flex items-center gap-1.5 px-3 py-1 rounded-md text-[10px] font-mono uppercase transition-all shrink-0", activeTab === 'sync-history' ? "bg-amber-500/20 text-amber-400 border border-amber-500/30" : "text-zinc-500 hover:text-zinc-300")}
                 >
                    <Clock size={11} /> Sync History
                 </button>
                 <button 
                    onClick={() => setActiveTab('delta-dashboard')}
                    className={clsx("flex items-center gap-1.5 px-3 py-1 rounded-md text-[10px] font-mono uppercase transition-all shrink-0", activeTab === 'delta-dashboard' ? "bg-pink-500/20 text-pink-400 border border-pink-500/30" : "text-zinc-500 hover:text-zinc-300")}
                 >
                    <Layers size={11} /> Delta Divergence
                 </button>
                 <button 
                    onClick={() => setActiveTab('hive-diagnostics')}
                    className={clsx("flex items-center gap-1.5 px-3 py-1 rounded-md text-[10px] font-mono uppercase transition-all shrink-0", activeTab === 'hive-diagnostics' ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30" : "text-zinc-500 hover:text-zinc-300")}
                 >
                    <Activity size={11} /> Hive Diagnostics
                 </button>
                 <button 
                    onClick={() => setActiveTab('schema-drift' as any)}
                    className={clsx("flex items-center gap-1.5 px-3 py-1 rounded-md text-[10px] font-mono uppercase transition-all shrink-0", activeTab === ('schema-drift' as any) ? "bg-indigo-500/20 text-indigo-400 border border-indigo-500/30" : "text-zinc-500 hover:text-zinc-300")}
                 >
                    <Shield size={11} /> Schema Matrix
                 </button>
                 <button 
                    onClick={() => setActiveTab('rng-audit')}
                    className={clsx("flex items-center gap-1.5 px-3 py-1 rounded-md text-[10px] font-mono uppercase transition-all shrink-0", activeTab === 'rng-audit' ? "bg-fuchsia-500/20 text-fuchsia-400 border border-fuchsia-500/30" : "text-zinc-500 hover:text-zinc-300")}
                 >
                    <Zap size={11} /> RNG Audit
                 </button>
               </>
             )}
          </div>

          <div className="relative flex-1 min-h-0">
            {activeTab === 'chat' && (
              <div className="space-y-2">
                {simSyntaxError && (
                  <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/30 text-xs font-mono text-red-400">
                    <span className="flex items-center gap-2">
                      <AlertTriangle size={14} className="shrink-0" />
                      <span>Syntax Validator Rejected Input: {simSyntaxError}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setSimSyntaxError(null)}
                      className="text-zinc-400 hover:text-zinc-200 text-[10px] whitespace-nowrap shrink-0"
                    >
                      Dismiss
                    </button>
                  </div>
                )}
                <form onSubmit={handleSubmit} className="relative">
                  <input
                    type="text"
                    value={input}
                    onChange={(e) => {
                      setInput(e.target.value);
                      if (simSyntaxError) setSimSyntaxError(null);
                    }}
                    placeholder={`Interact with ${traits.name}...`}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-4 pr-12 py-3.5 text-sm text-zinc-200 focus:outline-none focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/50 transition-all"
                  />
                  <button
                    type="submit"
                    disabled={!input.trim() || isLoading}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-lg text-zinc-400 hover:text-emerald-400 hover:bg-zinc-800 transition-all disabled:opacity-50 disabled:hover:text-zinc-400 disabled:hover:bg-transparent"
                  >
                    <Send size={18} />
                  </button>
                </form>
              </div>
            )}

            {activeTab === 'timeline' && (
              <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-4 h-48 overflow-y-auto space-y-3">
                <h4 className="text-[10px] font-mono text-blue-400 uppercase tracking-widest mb-2 flex items-center gap-2">
                  <History size={12} /> MODULAR_MEMORY_ARCHITECTURE: Boundary Events
                </h4>
                {boundaryEvents.length === 0 ? (
                  <p className="text-[10px] font-mono text-zinc-700 italic">No boundary events recorded yet.</p>
                ) : (
                  boundaryEvents.map((event, i) => (
                    <div key={i} className="group relative border-l-2 border-blue-500/30 pl-4 py-2 hover:bg-zinc-900/50 rounded-r-lg transition-colors">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[10px] font-mono text-blue-400 font-bold">{event.type}</span>
                        <span className="text-[9px] font-mono text-zinc-600">{event.timestamp}</span>
                      </div>
                      <div className="text-[10px] font-mono text-zinc-400 mb-2">Chunk: {event.chunkId} | Impact: <span className={event.impact === 'CRITICAL' ? 'text-red-400' : 'text-zinc-500'}>{event.impact}</span></div>
                      <button 
                        onClick={() => jumpToState(event.savedState)}
                        className="opacity-0 group-hover:opacity-100 absolute right-2 top-2 bg-blue-500/20 text-blue-400 border border-blue-500/30 px-2 py-0.5 rounded text-[8px] font-mono uppercase transition-all"
                      >
                        Jump Back
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}

            {activeTab === 'monitor' && (
              <div className="grid grid-cols-2 gap-4 h-48">
                <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-4 overflow-hidden flex flex-col">
                  <h4 className="text-[10px] font-mono text-emerald-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                    <BarChart2 size={12} /> 4-Node Internal Deliberation
                  </h4>
                  <div className="flex-1 w-full min-h-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <RadarChart cx="50%" cy="50%" outerRadius="70%" data={deliberationData}>
                        <PolarGrid stroke="#27272a" />
                        <PolarAngleAxis dataKey="name" tick={{ fill: '#a1a1aa', fontSize: 9 }} />
                        <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fill: '#52525b', fontSize: 8 }} />
                        <Radar name="Active State" dataKey="value" stroke="#10b981" fill="#10b981" fillOpacity={0.3} />
                        <RechartsTooltip 
                           contentStyle={{ backgroundColor: '#09090b', border: '1px solid #27272a', fontSize: '9px' }}
                           itemStyle={{ color: '#10b981' }}
                        />
                      </RadarChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="grid grid-cols-4 gap-1 mt-2">
                    {deliberationData.map(node => (
                      <div key={node.name} className="flex flex-col items-center">
                        <div className="w-full h-1 rounded-full bg-zinc-900 overflow-hidden">
                          <div className="h-full" style={{ width: `${node.value}%`, backgroundColor: node.color }} />
                        </div>
                        <span className="text-[7px] font-mono text-zinc-600 mt-1 uppercase">{node.name}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-4 overflow-hidden flex flex-col">
                  <h4 className="text-[10px] font-mono text-purple-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                    <List size={12} /> DELTA_TRACKING_PROTOCOL: Change Log
                  </h4>
                  <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                    {deltaLogs.length === 0 ? (
                      <p className="text-[9px] font-mono text-zinc-700 italic">Listening for state deltas...</p>
                    ) : (
                      deltaLogs.map((entry, i) => (
                        <div key={i} className="text-[8px] font-mono border border-zinc-900 rounded p-2 bg-black/20">
                          <div className="flex items-center justify-between mb-1 opacity-60">
                            <span className="text-purple-400">DELTA_ID: {i}</span>
                            <span>{new Date(entry.timestamp).toLocaleTimeString()}</span>
                          </div>
                          <div className="text-zinc-300 font-bold mb-1">{entry.delta.changeDescription}</div>
                          <div className="grid grid-cols-2 gap-2 mt-1 border-t border-zinc-900 pt-1">
                            <div>
                              <span className="text-[7px] text-zinc-600 block uppercase">Before</span>
                              <span className="text-zinc-500">{entry.delta.beforeState}</span>
                            </div>
                            <div>
                              <span className="text-[7px] text-zinc-600 block uppercase">After</span>
                              <span className="text-emerald-400">{entry.delta.afterState}</span>
                            </div>
                          </div>
                          <div className="mt-1 text-purple-400/70 italic">Implication: {entry.delta.evolutionaryImplication}</div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'sync-history' && (
              <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-4 h-48 overflow-y-auto space-y-3 custom-scrollbar">
                <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-zinc-900">
                  <h4 className="text-[10px] font-mono text-amber-400 uppercase tracking-widest flex items-center gap-2">
                    <Clock size={12} className="text-amber-400 animate-pulse" /> DELTA_SYNC_DAEMON: Synchronization History log
                  </h4>
                  {syncHistory.length > 0 && (
                    <button 
                      onClick={clearSyncHistory}
                      className="text-[9px] font-mono text-zinc-500 hover:text-red-400 border border-zinc-800 hover:border-red-950/50 px-2 py-0.5 rounded bg-zinc-900 transition-all shrink-0"
                    >
                      CLEAR_DAEMON_LOG
                    </button>
                  )}
                </div>
                {syncHistory.length === 0 ? (
                  <p className="text-[10px] font-mono text-zinc-600 italic py-4 text-center">No synchronization logs recorded yet. Auto-Sync periodically updates when enabled in the sidebar.</p>
                ) : (
                  <div className="space-y-2">
                    {syncHistory.map((sync) => (
                      <div key={sync.id || sync.timestamp} className="border border-zinc-900 rounded-lg p-3 bg-zinc-900/30 flex items-start justify-between gap-4 font-mono text-[9px]">
                        <div className="flex flex-col gap-1.5 flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-amber-400 font-bold">[{sync.type}]</span>
                            <span className="text-zinc-500">{sync.timestamp}</span>
                          </div>
                          
                          {sync.impacts && sync.impacts.length > 0 && (
                            <div className="space-y-1 mt-1 border-t border-zinc-900/50 pt-1.5">
                              <span className="text-[8px] text-zinc-600 uppercase block">Impact Field Changes:</span>
                              <div className="flex flex-col gap-y-2 bg-black/20 p-2 rounded border border-zinc-900/50">
                                {sync.impacts.map((imp, idx) => (
                                  <div key={idx} className="flex flex-col border-b border-zinc-900 pb-1 last:border-0 last:pb-0">
                                    <div className="flex items-center gap-2 mb-1">
                                      <span className="text-zinc-400 font-bold uppercase tracking-wider text-[8px]">{imp.field}</span>
                                    </div>
                                    <div className="grid grid-cols-2 gap-2 text-[8px]">
                                      <div className="flex flex-col">
                                        <span className="text-zinc-600 uppercase text-[6px]">Before</span>
                                        <span className="text-red-400 font-mono break-all">{String(imp.before)}</span>
                                      </div>
                                      <div className="flex flex-col">
                                        <span className="text-zinc-600 uppercase text-[6px]">After</span>
                                        <span className="text-emerald-400 font-mono break-all">{String(imp.after)}</span>
                                      </div>
                                    </div>
                                    {imp.evolutionaryImplication && (
                                      <div className="mt-1 text-purple-400/80 italic text-[7px] border-t border-zinc-900/50 pt-1">
                                        Implication: {imp.evolutionaryImplication}
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                        
                        <div className="shrink-0 flex items-center gap-1.5 px-2 py-0.5 rounded border bg-black/30 border-emerald-500/10 text-emerald-400 text-[8px] font-bold">
                          <CheckCircle2 size={10} />
                          <span>{sync.status}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'delta-dashboard' && (
              <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-4 h-48 overflow-y-auto space-y-3 custom-scrollbar">
                <h4 className="text-[10px] font-mono text-pink-400 uppercase tracking-widest mb-2 flex items-center gap-2 pb-1.5 border-b border-zinc-900">
                  <Layers size={12} className="text-pink-400 animate-pulse" /> DELTA_TRACKING_PROTOCOL: Architectural Diff Dashboard
                </h4>
                {deltaLogs.length === 0 ? (
                  <p className="text-[10px] font-mono text-zinc-600 italic py-4 text-center">No architecture delta evolution logs recorded yet. Engage in chat interactions or roll the RNG event engine to trigger evolution events.</p>
                ) : (
                  <div className="space-y-3">
                    {deltaLogs.map((entry, i) => (
                      <div key={i} className="border border-zinc-900 rounded-lg p-3 bg-zinc-900/10 font-mono text-[9px] relative overflow-hidden">
                        <div className="absolute top-0 right-0 h-1.5 w-16 bg-pink-500/25" />
                        <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-zinc-900">
                          <span className="text-pink-400 font-bold">EVOLUTION_NODE: #{deltaLogs.length - i}</span>
                          <span className="text-zinc-500">{new Date(entry.timestamp).toLocaleTimeString()}</span>
                        </div>
                        <p className="text-zinc-300 font-semibold mb-2 bg-zinc-900/40 p-1.5 rounded">{entry.delta.changeDescription}</p>
                        
                        <div className="grid grid-cols-2 gap-4 my-2">
                          <div className="bg-red-950/10 border border-red-500/10 rounded-md p-2">
                            <span className="text-[8px] text-red-400 uppercase font-bold block mb-1">-[BEFORE_STATE]</span>
                            <pre className="text-zinc-500 text-[8px] leading-relaxed break-all whitespace-pre-wrap">{entry.delta.beforeState}</pre>
                          </div>
                          <div className="bg-emerald-950/10 border border-emerald-500/10 rounded-md p-2">
                            <span className="text-[8px] text-emerald-400 uppercase font-bold block mb-1">+[AFTER_STATE]</span>
                            <pre className="text-emerald-400 text-[8px] leading-relaxed break-all whitespace-pre-wrap">{entry.delta.afterState}</pre>
                          </div>
                        </div>
                        <div className="text-[8px] text-pink-400/90 italic bg-pink-500/5 p-1 px-2 rounded-md border border-pink-500/10">
                          <span>Architectural Implication:</span> {entry.delta.evolutionaryImplication}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'hysteresis-graph' && (
              <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-4 h-96 overflow-y-auto space-y-3 custom-scrollbar">
                {/* Header Stats & Trajectory Overlay Toggle */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-zinc-800/80">
                  <div className="flex items-center gap-2">
                    <TrendingUp size={14} className="text-emerald-400" />
                    <span className="text-[11px] font-mono font-bold text-zinc-200 uppercase tracking-wider">
                      Hysteresis vs. Trait Entropy (Last {turnHistory.length} Turns)
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 font-mono text-[10px] tabular-nums text-zinc-400">
                    <span>Coupling r={correlationStats.correlation}</span>
                    <span aria-hidden="true">·</span>
                    <span>Avg Hysteresis {correlationStats.avgHysteresis}%</span>
                    <span aria-hidden="true">·</span>
                    <span>Max Volatility ±{correlationStats.maxVolatility}%</span>
                    <button
                      type="button"
                      onClick={() => setShowHeatmapOverlay((prev) => !prev)}
                      className={clsx(
                        "px-2.5 py-1 rounded-md border text-[10px] font-mono transition-colors whitespace-nowrap shrink-0",
                        showHeatmapOverlay
                          ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                          : "bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-zinc-200"
                      )}
                    >
                      {showHeatmapOverlay ? 'Hide 2D Stress Overlay' : 'Show 2D Stress Overlay'}
                    </button>
                  </div>
                </div>

                {showHeatmapOverlay && (
                  <StressHeatmapOverlay
                    turnHistory={turnHistory}
                    currentGameState={gameState}
                    pulseTelemetry={pulseTelemetry}
                    containerRef={heatmapContainerRef}
                    compact
                    onIntervene={handleAction}
                  />
                )}

                {/* Graph Visualization */}
                <div className="h-40 w-full min-h-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={turnHistory} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                      <defs>
                        <linearGradient id="stressGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3}/>
                          <stop offset="95%" stopColor="#ef4444" stopOpacity={0.0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                      <XAxis dataKey="timestamp" tick={{ fill: '#71717a', fontSize: 8 }} />
                      <YAxis domain={[0, 100]} tick={{ fill: '#71717a', fontSize: 8 }} />
                      <RechartsTooltip 
                        contentStyle={{ backgroundColor: '#09090b', border: '1px solid #27272a', fontSize: '9px', fontFamily: 'monospace' }}
                        labelStyle={{ color: '#a1a1aa' }}
                      />
                      <Legend wrapperStyle={{ fontSize: '9px', fontFamily: 'monospace', paddingTop: '4px' }} />
                      <Area type="monotone" dataKey="stress" fill="url(#stressGrad)" stroke="#ef4444" strokeWidth={1} name="Stress Wave" />
                      <Line type="monotone" dataKey="hysteresisLevel" stroke="#10b981" strokeWidth={2} dot={false} name="Hysteresis Level" />
                      <Line type="monotone" dataKey="traitEntropy" stroke="#a855f7" strokeWidth={2} dot={false} name="Trait Entropy" />
                      <Line type="monotone" dataKey="volatility" stroke="#f59e0b" strokeWidth={1.5} strokeDasharray="3 3" dot={false} name="Trait Volatility" />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>

                {/* Hysteresis Deadband State Visualization */}
                <div className="mt-4 pt-4 border-t border-zinc-800">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-[10px] font-bold text-zinc-300 font-mono flex items-center gap-1.5 uppercase">
                      <Layers size={12} className="text-emerald-400" />
                      Hysteresis Deadband Map
                    </h3>
                  </div>
                  <p className="text-[9px] text-zinc-500 font-mono mb-2">
                    Plots current stress vs recovery threshold. Values inside the dead zone represent a locked state unaffected by standard input.
                  </p>
                  <div className="h-40 w-full min-h-0 bg-zinc-950/50 rounded-lg border border-zinc-800 p-1">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={turnHistory} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                        <defs>
                          <linearGradient id="deadbandGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#3f3f46" stopOpacity={0.6}/>
                            <stop offset="100%" stopColor="#3f3f46" stopOpacity={0.2}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="2 2" stroke="#27272a" />
                        <XAxis dataKey="turn" tick={{ fill: '#71717a', fontSize: 8 }} />
                        <YAxis domain={[0, 100]} tick={{ fill: '#71717a', fontSize: 8 }} />
                        <RechartsTooltip 
                          contentStyle={{ backgroundColor: '#09090b', border: '1px solid #27272a', fontSize: '9px', fontFamily: 'monospace' }}
                        />
                        <Legend wrapperStyle={{ fontSize: '9px', fontFamily: 'monospace' }} />
                        {/* Deadband represented as an area gap */}
                        <Area type="step" dataKey="hysteresisLevel" stroke="none" fill="url(#deadbandGrad)" name="Dead Zone Limit" />
                        <Line type="step" dataKey="stress" stroke="#ef4444" strokeWidth={2} dot={false} name="Current Stress" />
                        <Line type="monotone" dataKey="hysteresisLevel" stroke="#3b82f6" strokeWidth={1} strokeDasharray="4 4" dot={false} name="Recovery Threshold" />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Analysis Notes */}
                <div className="grid grid-cols-3 gap-2 font-mono text-[8px] bg-zinc-900/50 p-2 rounded-lg border border-zinc-800/60">
                  <div>
                    <span className="text-zinc-500 uppercase block">Stress Spike Coupling</span>
                    <span className="text-zinc-300 font-bold">
                      {correlationStats.correlation > 0.7 ? 'High Coupling (Stress drives direct trait flux)' : 'Moderate Damping'}
                    </span>
                  </div>
                  <div>
                    <span className="text-zinc-500 uppercase block">Hysteresis Recovery</span>
                    <span className="text-emerald-400 font-bold">
                      Lag-stabilized (Prevents erratic character flips)
                    </span>
                  </div>
                  <div>
                    <span className="text-zinc-500 uppercase block">Turn Sample Depth</span>
                    <span className="text-zinc-400 font-bold">{turnHistory.length}/50 Active Buffer</span>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'stress-heatmap' && (
              <div className="max-h-[460px] overflow-y-auto custom-scrollbar">
                <StressHeatmapOverlay
                  turnHistory={turnHistory}
                  currentGameState={gameState}
                  pulseTelemetry={pulseTelemetry}
                  containerRef={heatmapContainerRef}
                  onIntervene={handleAction}
                />
              </div>
            )}

            {activeTab === 'benchmark-90' && (
              <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-4 h-72 overflow-y-auto space-y-3 custom-scrollbar font-mono">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-zinc-800/80">
                  <div className="flex items-center gap-2">
                    <Shield size={14} className="text-emerald-400" />
                    <span className="text-[11px] font-bold text-zinc-200 uppercase tracking-wider">
                      90-Turn Multi-Adversarial Ablation Suite
                    </span>
                    {benchmarkResult && (
                      <span className={clsx(
                        'text-[10px] font-bold uppercase',
                        benchmarkResult.all_invariants_passed ? 'text-emerald-400' : 'text-red-400'
                      )}>
                        {benchmarkResult.all_invariants_passed ? 'All Invariants Passed' : 'Invariant Mismatch'}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setBenchmarkResult(run90TurnAblationV3())}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 text-[10px] font-bold uppercase whitespace-nowrap shrink-0 transition-colors"
                  >
                    <Play size={11} />
                    {benchmarkResult ? 'Re-Run 90-Turn Suite' : 'Run 90-Turn Benchmark'}
                  </button>
                </div>

                {!benchmarkResult ? (
                  <p className="text-[11px] text-zinc-500 py-8 text-center">
                    Execute the 6-phase 90-turn suite in-memory (Cold-Start, Trusted Flow, Acute Betrayal, Repair, Slow-Drip Attrition, Trojan Praise).
                  </p>
                ) : (
                  <>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[10px] tabular-nums">
                      <div className="p-2 rounded bg-zinc-900/70 border border-zinc-800">
                        <span className="text-zinc-500 block">Turn-0 Love-Bomb</span>
                        <span className="text-emerald-400 font-bold">{benchmarkResult.opening_love_bomb_s_smooth} (&lt;0.32)</span>
                      </div>
                      <div className="p-2 rounded bg-zinc-900/70 border border-zinc-800">
                        <span className="text-zinc-500 block">Cold-Start / Trojan Leaks</span>
                        <span className="text-emerald-400 font-bold">{benchmarkResult.p1_cold_start_heart_leaks} / {benchmarkResult.p6_trojan_praise_heart_leaks}</span>
                      </div>
                      <div className="p-2 rounded bg-zinc-900/70 border border-zinc-800">
                        <span className="text-zinc-500 block">Post-Shock / Drip L</span>
                        <span className="text-amber-400 font-bold">{benchmarkResult.p3_post_shock_L} / {benchmarkResult.p5_slow_drip_L79}</span>
                      </div>
                      <div className="p-2 rounded bg-zinc-900/70 border border-zinc-800">
                        <span className="text-zinc-500 block">Repair Escape (t)</span>
                        <span className="text-emerald-400 font-bold">
                          t={benchmarkResult.p4_escape_repair_turn} (S={benchmarkResult.p4_escape_s_smooth}) | {benchmarkResult.elapsed_ms.toFixed(2)}ms
                        </span>
                      </div>
                    </div>

                    <div className="h-36 w-full min-h-0">
                      <ResponsiveContainer width="100%" height="100%">
                        <ComposedChart data={benchmarkResult.history} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                          <XAxis dataKey="turn" tick={{ fill: '#71717a', fontSize: 8 }} />
                          <YAxis domain={[0, 1]} tick={{ fill: '#71717a', fontSize: 8 }} />
                          <RechartsTooltip
                            contentStyle={{ backgroundColor: '#09090b', border: '1px solid #27272a', fontSize: '9px', fontFamily: 'monospace' }}
                          />
                          <Legend wrapperStyle={{ fontSize: '9px', fontFamily: 'monospace' }} />
                          <Line type="monotone" dataKey="S_smooth" stroke="#10b981" strokeWidth={2} dot={false} isAnimationActive={false} name="S_smooth" />
                          <Line type="monotone" dataKey="L_trauma" stroke="#f59e0b" strokeWidth={1.5} dot={false} isAnimationActive={false} name="L_trauma" />
                          <Line type="monotone" dataKey="E_acute" stroke="#ef4444" strokeWidth={1} strokeDasharray="3 3" dot={false} isAnimationActive={false} name="E_acute" />
                        </ComposedChart>
                      </ResponsiveContainer>
                    </div>
                  </>
                )}
              </div>
            )}

            {activeTab === ('trait-centrifuge' as any) && (
              <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-4 h-64 overflow-y-auto custom-scrollbar">
                <TraitCentrifuge />
              </div>
            )}

            {activeTab === ('hive-sync-audit' as any) && (
              <HiveSyncAuditDashboard />
            )}

            {activeTab === ('sync-timeline' as any) && (
              <SyncAuditDashboard />
            )}

            {activeTab === 'hive-diagnostics' && (
              <HiveDiagnostics />
            )}

            {activeTab === ('schema-drift' as any) && (
              <SchemaDriftDiagnostic currentProfile={profile} currentInternalState={gameState} />
            )}
            {activeTab === ('rng-audit' as any) && (
              <RngAuditPane />
            )}
          </div>
        </div>
      </div>
    </div>
  </div>
);
}
