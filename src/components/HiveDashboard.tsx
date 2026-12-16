import { useState, useEffect, useMemo } from 'react';
import { useGeneratorStore } from '../store/generatorStore';
import { useEvolutionStore } from '../store/evolutionStore';
import { useProfile } from '../contexts/ProfileContext';
import { SchemaAuditService } from '../services/schemaAuditService';
import {
  run12ModuleSyncDiagnostics,
  TwelveModuleDiagnosticReport,
} from '../services/moduleSyncDiagnostics';
import {
  DatabaseZap,
  Server,
  RefreshCw,
  Layers,
  ShieldCheck,
  Clock,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { SyncHealth } from './SyncHealth';

export function HiveDashboard() {
  const [isOpen, setIsOpen] = useState(false);
  const [manualReport, setManualReport] = useState<TwelveModuleDiagnosticReport | null>(null);
  const [lastSyncTime, setLastSyncTime] = useState<string>('--');

  const options = useGeneratorStore((state) => state.options);
  const rngOptions = useGeneratorStore((state) => state.rngOptions);
  const schemaVersion = useGeneratorStore((state) => state.schemaVersion);
  const traitGateManifest = useGeneratorStore((state) => state.traitGateManifest);
  const apiStats = useGeneratorStore((state) => state.apiStats);
  const rollbackRingBuffer = useGeneratorStore((state) => state.rollbackRingBuffer);
  const immutableEvolutionLog = useGeneratorStore((state) => state.immutableEvolutionLog);
  const syncStatus = useGeneratorStore((state) => state.syncStatus);
  const syncHistory = useGeneratorStore((state) => state.syncHistory);
  const setOptions = useGeneratorStore((state) => state.setOptions);
  const setRngOptions = useGeneratorStore((state) => state.setRngOptions);
  const addSyncHistory = useGeneratorStore((state) => state.addSyncHistory);

  const activeMatrix = useEvolutionStore((state) => state.activeMatrix);
  const recessiveBuffer = useEvolutionStore((state) => state.recessiveBuffer);
  const varianceNoise = useEvolutionStore((state) => state.varianceNoise);
  const generation = useEvolutionStore((state) => state.generation);
  const evoSchemaVersion = useEvolutionStore((state) => state._schemaVersion);
  const setVarianceNoise = useEvolutionStore((state) => state.setVarianceNoise);

  const { profile, traits, lastInvariantReport } = useProfile();

  useEffect(() => {
    if (syncHistory && syncHistory.length > 0) {
      const lastSuccess = syncHistory.find((s) => s.status === 'SUCCESS');
      if (lastSuccess) {
        setLastSyncTime(new Date(lastSuccess.timestamp).toLocaleTimeString());
      }
    }
  }, [syncHistory]);

  const liveReport = useMemo(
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

  const report = manualReport || liveReport;

  const handleRunConsistencyCheck = () => {
    const storeAudit = SchemaAuditService.auditAndSanitize({ options, rngOptions });
    if (!storeAudit.isValid) {
      setOptions(storeAudit.sanitizedState.options);
      setRngOptions(storeAudit.sanitizedState.rngOptions);
    }
    if (!Number.isFinite(varianceNoise) || varianceNoise < 0.05 || varianceNoise > 5.0) {
      setVarianceNoise(1.41);
    }

    const verified = run12ModuleSyncDiagnostics({
      generatorState: {
        options: storeAudit.sanitizedState.options || options,
        rngOptions: storeAudit.sanitizedState.rngOptions || rngOptions,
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
        varianceNoise:
          Number.isFinite(varianceNoise) && varianceNoise >= 0.05 && varianceNoise <= 5.0
            ? varianceNoise
            : 1.41,
        generation,
        _schemaVersion: evoSchemaVersion,
      },
      profile,
      traits,
      lastInvariantReport,
    });

    setManualReport(verified);
    addSyncHistory({
      type: '12_MODULE_DIAGNOSTIC_AUDIT',
      status: verified.allConsistent ? 'SUCCESS' : 'PENDING',
      impacts: [
        {
          field: '12-Module Sync Score',
          before: `${liveReport.score}%`,
          after: `${verified.score}%`,
          evolutionaryImplication: verified.allConsistent
            ? 'All 12 Apex modules passed deterministic parity check'
            : `${verified.issues.length} issue(s) flagged`,
        },
      ],
    });
  };

  const successCount = syncHistory.filter((s) => s.status === 'SUCCESS').length;
  const failCount = syncHistory.filter((s) => s.status !== 'SUCCESS').length;
  const healthScore = report.score;
  const syncedNodeCount = report.modules.filter((m) => m.status !== 'WARNING').length;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`px-3 py-1 flex items-center gap-1.5 rounded border transition-colors text-[10px] font-mono font-bold tabular-nums whitespace-nowrap ${
          report.allConsistent
            ? 'bg-blue-500/15 text-blue-300 border-blue-500/30 hover:bg-blue-500/25'
            : 'bg-amber-500/15 text-amber-300 border-amber-500/40 hover:bg-amber-500/25'
        }`}
      >
        <DatabaseZap size={12} />
        <span>HIVE {syncedNodeCount}/12</span>
      </button>

      {isOpen && (
        <div className="absolute top-full right-0 mt-2 w-96 bg-zinc-950 border border-zinc-800 rounded-md shadow-2xl z-50 overflow-hidden">
          <div className="p-3 border-b border-zinc-800 bg-zinc-900/60 flex justify-between items-center gap-2">
            <span className="text-xs font-mono font-bold text-zinc-200 flex items-center gap-2">
              <Server size={14} className="text-blue-400" /> 12-MODULE HIVE INTEGRITY
            </span>
            <span
              className={`flex items-center gap-1 text-[10px] font-mono tabular-nums px-2 py-0.5 rounded border ${
                healthScore >= 95
                  ? 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20'
                  : healthScore >= 75
                  ? 'text-amber-400 bg-amber-500/10 border-amber-500/20'
                  : 'text-red-400 bg-red-500/10 border-red-500/20'
              }`}
            >
              <ShieldCheck size={10} /> {healthScore}% SYNC
            </span>
          </div>

          <div className="p-4 space-y-3.5 max-h-[75vh] overflow-y-auto">
            <div className="grid grid-cols-3 gap-2 font-mono tabular-nums">
              <div className="bg-zinc-900 p-2 rounded border border-zinc-800 flex flex-col">
                <span className="text-[9px] text-zinc-500 flex items-center gap-1 mb-0.5">
                  <Layers size={10} /> MODULES
                </span>
                <span className="text-sm font-bold text-emerald-400">{syncedNodeCount}/12</span>
              </div>
              <div className="bg-zinc-900 p-2 rounded border border-zinc-800 flex flex-col">
                <span className="text-[9px] text-zinc-500 flex items-center gap-1 mb-0.5">
                  <RefreshCw size={10} /> SYNCS
                </span>
                <span className="text-sm font-bold text-zinc-200">{syncHistory.length}</span>
              </div>
              <div className="bg-zinc-900 p-2 rounded border border-zinc-800 flex flex-col">
                <span className="text-[9px] text-zinc-500 flex items-center gap-1 mb-0.5">
                  <Clock size={10} /> LAST
                </span>
                <span className="text-[11px] font-bold text-zinc-200 truncate">{lastSyncTime}</span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-mono text-zinc-400">
                Index v{report.schemaVersion} · Hash {report.canonicalHash}
              </span>
              <button
                type="button"
                onClick={handleRunConsistencyCheck}
                className="px-2.5 py-1 rounded bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-[10px] font-mono font-bold flex items-center gap-1 transition-colors cursor-pointer"
              >
                <RefreshCw size={10} />
                Run Check
              </button>
            </div>

            {/* 12-Module Consistency Matrix */}
            <div className="border border-zinc-800 rounded bg-zinc-900/40 divide-y divide-zinc-800/80 max-h-52 overflow-y-auto">
              {report.modules.map((mod) => (
                <div
                  key={mod.id}
                  className="px-2.5 py-1.5 flex items-center justify-between gap-2 text-[10px] font-mono"
                >
                  <div className="min-w-0">
                    <div className="text-zinc-200 font-semibold truncate">
                      {mod.label}{' '}
                      <span className="text-zinc-500 font-normal">[{mod.nodeCode}]</span>
                    </div>
                    <div className="text-zinc-500 truncate">{mod.detail}</div>
                  </div>
                  <span
                    className={`shrink-0 inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[9px] font-bold ${
                      mod.status === 'SYNCED'
                        ? 'text-emerald-400 bg-emerald-500/10 border-emerald-500/25'
                        : mod.status === 'HEALED'
                        ? 'text-cyan-400 bg-cyan-500/10 border-cyan-500/25'
                        : 'text-amber-400 bg-amber-500/10 border-amber-500/30'
                    }`}
                  >
                    {mod.status === 'WARNING' ? (
                      <AlertTriangle size={9} />
                    ) : (
                      <CheckCircle2 size={9} />
                    )}
                    {mod.status}
                  </span>
                </div>
              ))}
            </div>

            {report.issues.length > 0 && (
              <div className="p-2 rounded bg-amber-500/10 border border-amber-500/30 text-[10px] font-mono text-amber-300 space-y-1">
                {report.issues.map((issue, idx) => (
                  <div key={idx}>• {issue}</div>
                ))}
              </div>
            )}

            <div className="space-y-1.5 pt-2 border-t border-zinc-900 text-[10px] font-mono tabular-nums">
              <div className="flex justify-between items-center">
                <span className="text-zinc-500">BRIDGE STATE</span>
                <span
                  className={
                    syncStatus === 'Synced'
                      ? 'text-emerald-400'
                      : syncStatus === 'Pending'
                      ? 'text-amber-400'
                      : 'text-red-400'
                  }
                >
                  {syncStatus.toUpperCase()}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-zinc-500">MERGES / DROPPED</span>
                <span className="text-zinc-300">
                  <span className="text-emerald-400">{successCount}</span> /{' '}
                  <span className={failCount > 0 ? 'text-red-400' : 'text-zinc-400'}>
                    {failCount}
                  </span>
                </span>
              </div>
            </div>

            <div className="pt-2 border-t border-zinc-900">
              <SyncHealth />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
