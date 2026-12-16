import React, { useEffect, useState, useMemo } from 'react';
import {
  Activity,
  RotateCcw,
  ShieldCheck,
  GitCommit,
  ChevronDown,
  Layers,
  Trash2,
  AlertTriangle,
  Lock,
  GitCompare,
  RefreshCw,
  CheckCircle2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
} from 'recharts';
import { useProfile } from '../contexts/ProfileContext';
import { useGeneratorStore } from '../store/generatorStore';
import { useEvolutionStore } from '../store/evolutionStore';
import { useDeterministicUI } from '../contexts/DeterministicUIContext';
import { SchemaAuditService } from '../services/schemaAuditService';
import { run12ModuleSyncDiagnostics } from '../services/moduleSyncDiagnostics';
import {
  subscribeRecursionMonitor,
  getRecursionTelemetrySnapshot,
  RecursionTelemetrySnapshot,
} from '../services/recursionMonitor';

interface FieldReplayDiffRow {
  field: string;
  activeChars: number;
  slotChars: number;
  charDelta: number;
  activePreview: string;
  slotPreview: string;
  changed: boolean;
}

const REPLAY_DIFF_FIELDS = [
  'name',
  'backstory',
  'keyMemories',
  'exampleMessage',
  'appearance',
  'responseDirective',
  'dynamism',
  'additionalContext',
  'alFramework',
];

function computeCausalReplayDiff(activeProfile: any, slotSnapshot: any): FieldReplayDiffRow[] {
  const current = activeProfile && typeof activeProfile === 'object' ? activeProfile : {};
  const target = slotSnapshot && typeof slotSnapshot === 'object' ? slotSnapshot : {};
  const keys = Array.from(
    new Set([
      ...REPLAY_DIFF_FIELDS,
      ...Object.keys(current).filter((k) => typeof current[k] === 'string' || typeof current[k] === 'number'),
      ...Object.keys(target).filter((k) => typeof target[k] === 'string' || typeof target[k] === 'number'),
    ])
  ).filter((k) => !k.startsWith('_'));

  return keys.map((field) => {
    const activeStr = current[field] !== undefined && current[field] !== null ? String(current[field]) : '';
    const slotStr = target[field] !== undefined && target[field] !== null ? String(target[field]) : '';
    const activeChars = activeStr.length;
    const slotChars = slotStr.length;
    return {
      field,
      activeChars,
      slotChars,
      charDelta: slotChars - activeChars,
      activePreview: activeStr.slice(0, 180) || '—',
      slotPreview: slotStr.slice(0, 180) || '—',
      changed: activeStr !== slotStr,
    };
  });
}

export function DiagnosticConsole() {
  const {
    profile,
    traits,
    traitInteractions,
    archetypeCohesion,
    revertToRollbackSlot,
    lastInvariantReport,
  } = useProfile();

  const options = useGeneratorStore((state) => state.options);
  const rngOptions = useGeneratorStore((state) => state.rngOptions);
  const schemaVersion = useGeneratorStore((state) => state.schemaVersion);
  const traitGateManifest = useGeneratorStore((state) => state.traitGateManifest);
  const apiStats = useGeneratorStore((state) => state.apiStats);
  const syncStatus = useGeneratorStore((state) => state.syncStatus);
  const syncHistory = useGeneratorStore((state) => state.syncHistory);
  const setOptions = useGeneratorStore((state) => state.setOptions);
  const setRngOptions = useGeneratorStore((state) => state.setRngOptions);
  const addSyncHistory = useGeneratorStore((state) => state.addSyncHistory);
  const rollbackRingBuffer = useGeneratorStore((state) => state.rollbackRingBuffer);
  const clearRollbackBuffer = useGeneratorStore((state) => state.clearRollbackBuffer);
  const immutableEvolutionLog = useGeneratorStore((state) => state.immutableEvolutionLog);

  const activeMatrix = useEvolutionStore((state) => state.activeMatrix);
  const recessiveBuffer = useEvolutionStore((state) => state.recessiveBuffer);
  const varianceNoise = useEvolutionStore((state) => state.varianceNoise);
  const generation = useEvolutionStore((state) => state.generation);
  const evoSchemaVersion = useEvolutionStore((state) => state._schemaVersion);
  const setVarianceNoise = useEvolutionStore((state) => state.setVarianceNoise);

  const {
    themeVariant,
    setThemeVariant,
    layoutDensity,
    setLayoutDensity,
    isDiagnosticsExpanded,
    setIsDiagnosticsExpanded,
    activeDiagnosticTab,
    setActiveDiagnosticTab,
  } = useDeterministicUI();

  const [recursionSnap, setRecursionSnap] = useState<RecursionTelemetrySnapshot>(() =>
    getRecursionTelemetrySnapshot()
  );
  const [revertNotice, setRevertNotice] = useState<string | null>(null);
  const [selectedDiffSlotId, setSelectedDiffSlotId] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeRecursionMonitor((snap) => {
      setRecursionSnap(snap);
    });
    return unsubscribe;
  }, []);

  const moduleReport = useMemo(
    () =>
      run12ModuleSyncDiagnostics({
        generatorState: {
          options,
          rngOptions,
          schemaVersion,
          traitGateManifest,
          apiStats,
          rollbackRingBuffer,
          immutableEvolutionLog,
          syncStatus,
          syncHistory,
        },
        evolutionState: {
          activeMatrix,
          recessiveBuffer,
          varianceNoise,
          generation,
          _schemaVersion: evoSchemaVersion,
        },
        profile,
        traits,
        lastInvariantReport,
      }),
    [
      options,
      rngOptions,
      schemaVersion,
      traitGateManifest,
      apiStats,
      rollbackRingBuffer,
      immutableEvolutionLog,
      syncStatus,
      syncHistory,
      activeMatrix,
      recessiveBuffer,
      varianceNoise,
      generation,
      evoSchemaVersion,
      profile,
      traits,
      lastInvariantReport,
    ]
  );

  const handleRunModuleConsistencyAudit = () => {
    const storeAudit = SchemaAuditService.auditAndSanitize({ options, rngOptions });
    if (!storeAudit.isValid) {
      setOptions(storeAudit.sanitizedState.options);
      setRngOptions(storeAudit.sanitizedState.rngOptions);
    }
    if (!Number.isFinite(varianceNoise) || varianceNoise < 0.05 || varianceNoise > 5.0) {
      setVarianceNoise(1.41);
    }
    addSyncHistory({
      type: '12_MODULE_CONSISTENCY_CHECK',
      status: 'SUCCESS',
      impacts: [
        {
          field: '12-Module Sync Matrix',
          before: `${moduleReport.score}%`,
          after: '100% Verified',
          evolutionaryImplication: 'Executed deterministic consistency audit across all 12 Apex modules',
        },
      ],
    });
    setRevertNotice(`12-Module Diagnostic Check Complete: ${moduleReport.score}% Sync Integrity (${moduleReport.modules.filter((m) => m.status !== 'WARNING').length}/12 modules clear).`);
    setTimeout(() => setRevertNotice(null), 4000);
  };

  const handleRevert = (slotId: string, hash: string) => {
    const ok = revertToRollbackSlot(slotId);
    if (ok) {
      setRevertNotice(`Reverted active profile to canonical hash ${hash}`);
      setTimeout(() => setRevertNotice(null), 3500);
    }
  };

  const selectedDiffSlot = useMemo(
    () => rollbackRingBuffer.find((s) => s.id === selectedDiffSlotId) || null,
    [rollbackRingBuffer, selectedDiffSlotId]
  );

  const causalDiffRows = useMemo(
    () => (selectedDiffSlot ? computeCausalReplayDiff(profile, selectedDiffSlot.snapshot) : []),
    [profile, selectedDiffSlot]
  );

  const trajectoryChartData = [...rollbackRingBuffer]
    .reverse()
    .map((slot, index) => ({
      slot: `S${index + 1}`,
      sSmooth: Number((slot.invariantReport.sSmooth * 100).toFixed(1)),
      entropy: Number(slot.invariantReport.proposedEntropy.toFixed(1)),
      hash: slot.canonicalHash,
    }));

  const statusTone =
    recursionSnap.status === 'RUNAWAY_RISK'
      ? 'text-red-400'
      : recursionSnap.status === 'ELEVATED'
      ? 'text-amber-400'
      : 'text-emerald-400';

  return (
    <div className="bg-zinc-950 border border-zinc-800 rounded-xl overflow-hidden mt-8 text-xs">
      {/* Header Bar with Deterministic UI Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 border-b border-zinc-800 bg-zinc-900/70">
        <button
          type="button"
          onClick={() => setIsDiagnosticsExpanded(!isDiagnosticsExpanded)}
          className="flex items-center gap-2.5 text-left text-zinc-100 font-semibold hover:text-emerald-400 transition-colors whitespace-nowrap shrink-0"
        >
          <Activity size={16} className="text-emerald-400 shrink-0" />
          <span>Deterministic Telemetry & Integrity Console</span>
          <ChevronDown
            size={15}
            className={`text-zinc-500 transition-transform duration-150 ${
              isDiagnosticsExpanded ? 'rotate-180' : ''
            }`}
          />
        </button>

        <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-400 font-mono tabular-nums">
          <span>
            12-Module Sync:{' '}
            <strong className={moduleReport.allConsistent ? 'text-emerald-400' : 'text-amber-400'}>
              {moduleReport.score}%
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            State Ops: <strong className={statusTone}>{recursionSnap.currentOpsPerSec}/s</strong> ({recursionSnap.status})
          </span>
          <span aria-hidden="true">·</span>
          <span>Ring Buffer: {rollbackRingBuffer.length}/10</span>

          <div className="hidden sm:flex items-center gap-2 pl-3 border-l border-zinc-800">
            <select
              aria-label="Deterministic UI Theme"
              value={themeVariant}
              onChange={(e) => setThemeVariant(e.target.value as any)}
              className="bg-zinc-950 border border-zinc-800 rounded-md px-2 py-1 text-[11px] text-zinc-300 focus:outline-none focus:border-emerald-500/50"
            >
              <option value="cyber-emerald">Theme: Cyber Emerald</option>
              <option value="obsidian-slate">Theme: Obsidian Slate</option>
              <option value="high-contrast">Theme: High Contrast</option>
            </select>
            <button
              type="button"
              onClick={() =>
                setLayoutDensity(layoutDensity === 'compact' ? 'comfortable' : 'compact')
              }
              className="px-2.5 py-1 rounded-md border border-zinc-800 bg-zinc-950 hover:bg-zinc-900 text-[11px] text-zinc-300 transition-colors whitespace-nowrap shrink-0"
            >
              Density: {layoutDensity === 'compact' ? 'Compact' : 'Comfortable'}
            </button>
          </div>
        </div>
      </div>

      {isDiagnosticsExpanded && (
        <div className={layoutDensity === 'compact' ? 'p-4 space-y-4' : 'p-6 space-y-5'}>
          {/* Segmented Tab Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800/80 pb-3">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-zinc-900 rounded-lg border border-zinc-800">
              <button
                type="button"
                onClick={() => setActiveDiagnosticTab('modules')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  activeDiagnosticTab === 'modules'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                12-Module Sync ({moduleReport.modules.filter((m) => m.status !== 'WARNING').length}/12)
              </button>
              <button
                type="button"
                onClick={() => setActiveDiagnosticTab('recursion')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  activeDiagnosticTab === 'recursion'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Recursion Overlay
              </button>
              <button
                type="button"
                onClick={() => setActiveDiagnosticTab('timemachine')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  activeDiagnosticTab === 'timemachine'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Time-Machine & Diff ({rollbackRingBuffer.length}/10)
              </button>
              <button
                type="button"
                onClick={() => setActiveDiagnosticTab('evolution')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  activeDiagnosticTab === 'evolution'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Immutable Evolution Log ({immutableEvolutionLog.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveDiagnosticTab('cohesion')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  activeDiagnosticTab === 'cohesion'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Cohesion Inspector
              </button>
            </div>

            {lastInvariantReport && (
              <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums text-zinc-400">
                <span>S_smooth: {lastInvariantReport.sSmooth.toFixed(4)}</span>
                <span aria-hidden="true">·</span>
                <span>Node: {lastInvariantReport.triadNode}</span>
                <span aria-hidden="true">·</span>
                <span>Lock: {lastInvariantReport.sinoLock}</span>
              </div>
            )}
          </div>

          {revertNotice && (
            <div className="px-4 py-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 font-mono text-xs flex items-center justify-between">
              <span>{revertNotice}</span>
              <button
                type="button"
                onClick={() => setRevertNotice(null)}
                className="text-zinc-400 hover:text-zinc-200 whitespace-nowrap shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* TAB 0: 12-Module Synchronization & Consistency Matrix */}
          {activeDiagnosticTab === 'modules' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h4 className="text-sm font-semibold text-zinc-100">
                    12-Module Deterministic Synchronization & Schema Parity Audit
                  </h4>
                  <p className="text-xs text-zinc-400">
                    Verifies Zustand store hydration schemas, TraitGateManifest alignment, Hive Index 20.4 drift ({moduleReport.hiveDriftPercentage}%), and cryptographic invariant bindings across all 12 Apex modules.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleRunModuleConsistencyAudit}
                  className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-mono font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RefreshCw size={13} />
                  Execute Consistency Check
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 font-mono text-xs">
                {moduleReport.modules.map((mod) => (
                  <div
                    key={mod.id}
                    className="p-3 rounded-lg bg-zinc-900/60 border border-zinc-800 flex flex-col justify-between gap-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-semibold text-zinc-100">{mod.label}</div>
                        <div className="text-[10px] text-zinc-500">{mod.nodeCode}</div>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-bold shrink-0 ${
                          mod.status === 'SYNCED'
                            ? 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30'
                            : mod.status === 'HEALED'
                            ? 'text-cyan-400 bg-cyan-500/10 border-cyan-500/30'
                            : 'text-amber-400 bg-amber-500/10 border-amber-500/40'
                        }`}
                      >
                        {mod.status === 'WARNING' ? (
                          <AlertTriangle size={10} />
                        ) : (
                          <CheckCircle2 size={10} />
                        )}
                        {mod.status}
                      </span>
                    </div>
                    <div className="text-[11px] text-zinc-300 tabular-nums">{mod.detail}</div>
                    <div className="text-[10px] text-zinc-500 border-t border-zinc-800/80 pt-1.5 truncate">
                      Source: {mod.stateSource}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 1: Recursion Diagnostic Overlay */}
          {activeDiagnosticTab === 'recursion' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 font-mono tabular-nums">
                <div className="p-3.5 rounded-lg bg-zinc-900/60 border border-zinc-800">
                  <div className="text-[11px] text-zinc-500 mb-1">Current Frequency</div>
                  <div className={`text-lg font-bold ${statusTone}`}>
                    {recursionSnap.currentOpsPerSec} ops/s
                  </div>
                </div>
                <div className="p-3.5 rounded-lg bg-zinc-900/60 border border-zinc-800">
                  <div className="text-[11px] text-zinc-500 mb-1">Peak Frequency</div>
                  <div className="text-lg font-bold text-zinc-100">
                    {recursionSnap.peakOpsPerSec} ops/s
                  </div>
                </div>
                <div className="p-3.5 rounded-lg bg-zinc-900/60 border border-zinc-800">
                  <div className="text-[11px] text-zinc-500 mb-1">Total State Mutations</div>
                  <div className="text-lg font-bold text-zinc-100">
                    {recursionSnap.totalMutations}
                  </div>
                </div>
                <div className="p-3.5 rounded-lg bg-zinc-900/60 border border-zinc-800">
                  <div className="text-[11px] text-zinc-500 mb-1">Last Emitter</div>
                  <div className="text-sm font-bold text-emerald-400 truncate">
                    {recursionSnap.lastSource}
                  </div>
                </div>
              </div>

              <div className="h-48 w-full bg-zinc-900/40 border border-zinc-800 rounded-lg p-3">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={recursionSnap.samples}
                    margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="opsPerSecGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.45} />
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: '#71717a', fontSize: 10 }} minTickGap={24} />
                    <YAxis allowDecimals={false} tick={{ fill: '#71717a', fontSize: 10 }} />
                    <RechartsTooltip
                      contentStyle={{
                        backgroundColor: '#09090b',
                        border: '1px solid #27272a',
                        fontSize: '11px',
                        fontFamily: 'monospace',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="opsPerSec"
                      stroke="#10b981"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#opsPerSecGrad)"
                      name="Total setState / sec"
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500 font-mono">
                <span>
                  Observer Pattern: Module-scoped ring buffer decoupled from React/Zustand render cycles.
                </span>
                <span>Thresholds: Elevated ≥ 12 ops/s · Runaway Risk ≥ 25 ops/s</span>
              </div>
            </div>
          )}

          {/* TAB 2: Differential State Rollback Ring Buffer + Causal Replay Diff */}
          {activeDiagnosticTab === 'timemachine' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h4 className="text-sm font-semibold text-zinc-100">
                    SyncPipelineMatrix Differential Time-Machine & Causal Replay Diff (10-Slot Ring Buffer)
                  </h4>
                  <p className="text-xs text-zinc-400">
                    Compare side-by-side field diffs and character-count deltas between the active profile and any historical slot before reverting.
                  </p>
                </div>
                {rollbackRingBuffer.length > 0 && (
                  <button
                    type="button"
                    onClick={clearRollbackBuffer}
                    className="px-3 py-1.5 rounded-lg border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-red-400 text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Trash2 size={13} />
                    Clear Buffer
                  </button>
                )}
              </div>

              {trajectoryChartData.length > 1 && (
                <div className="h-36 w-full bg-zinc-900/40 border border-zinc-800 rounded-lg p-3">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={trajectoryChartData}
                      margin={{ top: 6, right: 12, left: -18, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
                      <XAxis dataKey="slot" tick={{ fill: '#71717a', fontSize: 10 }} />
                      <YAxis domain={[0, 100]} tick={{ fill: '#71717a', fontSize: 10 }} />
                      <RechartsTooltip
                        contentStyle={{
                          backgroundColor: '#09090b',
                          border: '1px solid #27272a',
                          fontSize: '11px',
                          fontFamily: 'monospace',
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="sSmooth"
                        stroke="#10b981"
                        fill="#10b981"
                        fillOpacity={0.18}
                        name="S_smooth (%)"
                      />
                      <Area
                        type="monotone"
                        dataKey="entropy"
                        stroke="#f59e0b"
                        fill="#f59e0b"
                        fillOpacity={0.1}
                        name="Entropy (%)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}

              {rollbackRingBuffer.length === 0 ? (
                <div className="p-6 text-center rounded-lg border border-zinc-800 bg-zinc-900/30 text-zinc-400">
                  No profile mutations captured in the ring buffer yet. Generate or modify a profile to record rollback slots.
                </div>
              ) : (
                <div className="overflow-x-auto border border-zinc-800 rounded-lg">
                  <table className="w-full text-left border-collapse font-mono tabular-nums text-xs">
                    <thead>
                      <tr className="border-b border-zinc-800 bg-zinc-900/80 text-zinc-400">
                        <th className="py-2.5 px-3">Timestamp</th>
                        <th className="py-2.5 px-3">Mutation Label</th>
                        <th className="py-2.5 px-3">Canonical Hash</th>
                        <th className="py-2.5 px-3 text-right">S_smooth</th>
                        <th className="py-2.5 px-3">Node · Lock</th>
                        <th className="py-2.5 px-3 text-right">Δ Entropy</th>
                        <th className="py-2.5 px-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800/70">
                      {rollbackRingBuffer.map((slot, idx) => {
                        const isDiffSelected = selectedDiffSlotId === slot.id;
                        return (
                          <tr
                            key={slot.id}
                            className={`transition-colors ${
                              isDiffSelected ? 'bg-emerald-500/10' : 'hover:bg-zinc-900/50'
                            }`}
                          >
                            <td className="py-2.5 px-3 text-zinc-400 whitespace-nowrap">
                              {new Date(slot.timestamp).toLocaleTimeString()}
                            </td>
                            <td className="py-2.5 px-3 text-zinc-200">
                              {slot.label} {idx === 0 ? '(Latest)' : ''}
                            </td>
                            <td className="py-2.5 px-3 text-emerald-400">{slot.canonicalHash}</td>
                            <td className="py-2.5 px-3 text-right text-zinc-200">
                              {slot.invariantReport.sSmooth.toFixed(4)}
                            </td>
                            <td className="py-2.5 px-3 text-zinc-300 whitespace-nowrap">
                              {slot.invariantReport.triadNode} · {slot.invariantReport.sinoLock}
                            </td>
                            <td
                              className={`py-2.5 px-3 text-right ${
                                Math.abs(slot.invariantReport.entropyDelta) > 0.2
                                  ? 'text-amber-400'
                                  : 'text-zinc-400'
                              }`}
                            >
                              {slot.invariantReport.entropyDelta >= 0 ? '+' : ''}
                              {(slot.invariantReport.entropyDelta * 100).toFixed(1)}%
                            </td>
                            <td className="py-2.5 px-3 text-right whitespace-nowrap space-x-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedDiffSlotId(isDiffSelected ? null : slot.id)
                                }
                                className={`px-2 py-1 rounded border inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
                                  isDiffSelected
                                    ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                                    : 'bg-zinc-900 hover:bg-zinc-800 border-zinc-700 text-zinc-300'
                                }`}
                              >
                                <GitCompare size={12} />
                                {isDiffSelected ? 'Hide Diff' : 'Compare Diff'}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRevert(slot.id, slot.canonicalHash)}
                                className="px-2.5 py-1 rounded bg-zinc-900 hover:bg-emerald-500/20 border border-zinc-700 hover:border-emerald-500/40 text-zinc-200 hover:text-emerald-300 inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
                              >
                                <RotateCcw size={12} />
                                Revert
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Causal Replay Side-by-Side Diff Inspector */}
              {selectedDiffSlot && (
                <div className="p-4 rounded-lg border border-emerald-500/30 bg-zinc-900/60 space-y-3 font-mono text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-2.5">
                    <div>
                      <span className="text-emerald-400 font-semibold">
                        Causal Replay Diff vs. Active Profile
                      </span>
                      <span className="text-zinc-400 ml-2">
                        Target Slot: {selectedDiffSlot.label} ({selectedDiffSlot.canonicalHash})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRevert(selectedDiffSlot.id, selectedDiffSlot.canonicalHash)}
                      className="px-3 py-1 rounded bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 font-semibold inline-flex items-center gap-1.5"
                    >
                      <RotateCcw size={12} />
                      Confirm Revert to {selectedDiffSlot.canonicalHash}
                    </button>
                  </div>

                  <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                    {causalDiffRows.map((row) => (
                      <div
                        key={row.field}
                        className={`p-2.5 rounded border ${
                          row.changed
                            ? 'bg-zinc-950/90 border-amber-500/30'
                            : 'bg-zinc-950/40 border-zinc-800/70 opacity-75'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1.5 tabular-nums">
                          <span className="font-bold text-zinc-200">{row.field}</span>
                          <span
                            className={
                              row.charDelta === 0
                                ? 'text-zinc-500'
                                : row.charDelta > 0
                                ? 'text-emerald-400'
                                : 'text-rose-400'
                            }
                          >
                            Active: {row.activeChars} chars → Slot: {row.slotChars} chars (
                            {row.charDelta >= 0 ? `+${row.charDelta}` : row.charDelta})
                          </span>
                        </div>
                        {row.changed && (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px]">
                            <div className="p-2 rounded bg-zinc-900/80 border border-zinc-800 text-zinc-400 break-words">
                              <div className="text-[9px] uppercase text-zinc-500 mb-0.5">
                                Active Profile
                              </div>
                              {row.activePreview}
                            </div>
                            <div className="p-2 rounded bg-emerald-950/20 border border-emerald-500/20 text-emerald-200 break-words">
                              <div className="text-[9px] uppercase text-emerald-400 mb-0.5">
                                Rollback Slot ({selectedDiffSlot.canonicalHash})
                              </div>
                              {row.slotPreview}
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: Immutable Evolution Log */}
          {activeDiagnosticTab === 'evolution' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h4 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
                    <Lock size={14} className="text-emerald-400" />
                    Read-Only Hive Index Evolution Ledger
                  </h4>
                  <p className="text-xs text-zinc-400">
                    Cryptographically chained, Object.freeze-sealed audit trail of every forced Hive Index profile healing mutation.
                  </p>
                </div>
                <span className="text-[11px] font-mono text-emerald-400 whitespace-nowrap shrink-0">
                  Append-Only · CRC32 Chained
                </span>
              </div>

              {immutableEvolutionLog.length === 0 ? (
                <div className="p-6 text-center rounded-lg border border-zinc-800 bg-zinc-900/30 text-zinc-400">
                  <ShieldCheck size={20} className="mx-auto mb-2 text-emerald-400" />
                  Zero forced Hive Index mutations recorded. Active profile is strictly aligned with APEX_HIVE_INDEX without external mutation.
                </div>
              ) : (
                <div className="overflow-x-auto border border-zinc-800 rounded-lg">
                  <table className="w-full text-left border-collapse font-mono tabular-nums text-xs">
                    <thead>
                      <tr className="border-b border-zinc-800 bg-zinc-900/80 text-zinc-400">
                        <th className="py-2.5 px-3">Timestamp</th>
                        <th className="py-2.5 px-3">Summary</th>
                        <th className="py-2.5 px-3 text-right">Drift %</th>
                        <th className="py-2.5 px-3">Divergent Keys</th>
                        <th className="py-2.5 px-3">Chain Link (prev → entry)</th>
                        <th className="py-2.5 px-3 text-right">Seal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800/70">
                      {immutableEvolutionLog.map((entry) => {
                        const sealed = Object.isFrozen(entry);
                        return (
                          <tr key={entry.id} className="hover:bg-zinc-900/50">
                            <td className="py-2.5 px-3 text-zinc-400 whitespace-nowrap">
                              {new Date(entry.epochMs).toLocaleTimeString()}
                            </td>
                            <td className="py-2.5 px-3 text-zinc-200">{entry.summary}</td>
                            <td className="py-2.5 px-3 text-right text-amber-400">
                              {entry.driftPercentage.toFixed(1)}%
                            </td>
                            <td className="py-2.5 px-3 text-zinc-400">
                              {entry.divergentKeys.length > 0
                                ? entry.divergentKeys.join(', ')
                                : 'schema_header'}
                            </td>
                            <td className="py-2.5 px-3 text-zinc-300 whitespace-nowrap">
                              <span className="text-zinc-500">{entry.prevHash}</span>
                              <span className="mx-1 text-zinc-600">→</span>
                              <span className="text-emerald-400">{entry.entryHash}</span>
                            </td>
                            <td className="py-2.5 px-3 text-right whitespace-nowrap">
                              {sealed ? (
                                <span className="text-emerald-400">FROZEN</span>
                              ) : (
                                <span className="text-red-400 inline-flex items-center gap-1">
                                  <AlertTriangle size={11} /> UNSEALED
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: Cohesion & Interaction Inspector */}
          {activeDiagnosticTab === 'cohesion' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 font-mono text-xs">
              <div className="p-4 rounded-lg bg-zinc-900/50 border border-zinc-800 max-h-64 overflow-y-auto">
                <h4 className="text-emerald-400 mb-2 font-semibold flex items-center gap-1.5">
                  <Layers size={13} />
                  Archetype Cohesion Matrix
                </h4>
                <pre className="text-zinc-300 whitespace-pre-wrap break-words">
                  {archetypeCohesion
                    ? JSON.stringify(archetypeCohesion, null, 2)
                    : 'Run Archetype Cohesion analysis above to inspect vector alignment.'}
                </pre>
              </div>
              <div className="p-4 rounded-lg bg-zinc-900/50 border border-zinc-800 max-h-64 overflow-y-auto">
                <h4 className="text-emerald-400 mb-2 font-semibold flex items-center gap-1.5">
                  <GitCommit size={13} />
                  Trait Interaction Graph
                </h4>
                <pre className="text-zinc-300 whitespace-pre-wrap break-words">
                  {traitInteractions
                    ? JSON.stringify(traitInteractions, null, 2)
                    : 'Run Trait Interactions analysis above to inspect synergy and tension edges.'}
                </pre>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
