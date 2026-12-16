import { useState, useEffect } from 'react';
import { SyncPipelineMatrix, SyncMutation } from '../services/syncPipelineMatrix';
import { HiveSyncAuditService, SyncAuditLog } from '../services/hiveSyncAudit';
import { exportSyncDelta } from '../services/deepDiffService';
import { useProfile } from '../contexts/ProfileContext';
import { useGeneratorStore } from '../store/generatorStore';
import { Activity, ShieldAlert, GitBranch, Layers, Clock, Download, RotateCcw } from 'lucide-react';
import { ComposedChart, Area, Line, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer } from 'recharts';
import { triggerTextDownload } from '../utils/fileDownloader';

export function SyncAuditDashboard() {
  const [mutations, setMutations] = useState<SyncMutation[]>([]);
  const [logs, setLogs] = useState<SyncAuditLog[]>([]);
  const [revertStatus, setRevertStatus] = useState<string | null>(null);
  const { profile, profileHistory, revertToRollbackSlot } = useProfile();
  const rollbackRingBuffer = useGeneratorStore((state) => state.rollbackRingBuffer);

  const handleDownloadDelta = () => {
    const previousProfile = profileHistory && profileHistory.length > 1 
      ? profileHistory[1] 
      : {};
    
    // Default to the last logged entropy spike if available, else 0
    const lastSpike = logs.length > 0 ? logs[0].entropySpike : 0;
    
    const payload = exportSyncDelta(profile, previousProfile, lastSpike);
    triggerTextDownload(
      payload,
      `apex-v20.5-sync-delta-${Date.now()}.json`,
      'application/json;charset=utf-8'
    );
  };

  const handleTimeMachineRevert = (slotId: string, hash: string) => {
    const reverted = revertToRollbackSlot(slotId);
    if (reverted) {
      setRevertStatus(`Restored snapshot ${hash}`);
      setTimeout(() => setRevertStatus(null), 3000);
    }
  };

  useEffect(() => {
    let mounted = true;
    
    const loadData = async () => {
      const recentLogs = await HiveSyncAuditService.getRecentAudits();
      if (mounted) {
        setLogs(recentLogs);
      }
    };
    loadData();

    // Subscribe to SyncPipelineMatrix queue
    const handleQueueChange = (queue: SyncMutation[]) => {
      if (mounted) {
        setMutations(queue);
      }
    };
    
    // Initial fetch of queue
    SyncPipelineMatrix.getPendingMutations().then(handleQueueChange);
    
    const unsubscribe = SyncPipelineMatrix.subscribe(handleQueueChange);

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  // Combine logs and mutations for a timeline
  const timelineData = logs.map(log => ({
    time: new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    entropy: log.entropySpike,
    breach: log.status !== 'SUCCESS' ? log.entropySpike : 0,
    divergence: log.status === 'CONFLICT' ? 100 : 0
  })).reverse();

  const hysteresisBreaches = logs.filter(l => l.entropySpike > 50 && l.status !== 'SUCCESS').length;
  const totalDivergences = logs.filter(l => l.status === 'CONFLICT').length;

  return (
    <div className="bg-zinc-950 border border-zinc-800 rounded-lg p-4 flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold text-zinc-300 font-mono flex items-center gap-2 uppercase tracking-wide">
          <GitBranch size={14} className="text-blue-400" />
          Sync Pipeline Timeline
        </h3>
        <div className="flex items-center gap-4">
          <button 
            onClick={handleDownloadDelta}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-700 rounded text-[10px] font-mono font-bold transition-all uppercase whitespace-nowrap shrink-0"
          >
            <Download size={12} className="text-emerald-400" /> Export Apex-V20.5 Delta
          </button>
          <div className="flex gap-4 border-l border-zinc-800 pl-4 font-mono tabular-nums">
            <div className="flex flex-col items-end">
              <span className="text-[9px] text-zinc-500 uppercase tracking-widest">Divergence Events</span>
              <span className="text-xs text-blue-400 font-bold">{totalDivergences}</span>
            </div>
            <div className="flex flex-col items-end">
              <span className="text-[9px] text-zinc-500 uppercase tracking-widest">Hysteresis Breaches</span>
              <span className="text-xs text-red-400 font-bold">{hysteresisBreaches}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="h-48 w-full bg-zinc-900/50 rounded-lg border border-zinc-800/80 p-2">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={timelineData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="entropyGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.8}/>
                <stop offset="95%" stopColor="#f59e0b" stopOpacity={0}/>
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
            <XAxis dataKey="time" tick={{ fill: '#71717a', fontSize: 9 }} />
            <YAxis tick={{ fill: '#71717a', fontSize: 9 }} />
            <Tooltip 
              contentStyle={{ backgroundColor: '#09090b', border: '1px solid #27272a', fontSize: '10px', fontFamily: 'monospace' }}
            />
            <Area type="monotone" dataKey="entropy" stroke="#f59e0b" fillOpacity={1} fill="url(#entropyGrad)" name="Entropy Spike" />
            <Line type="step" dataKey="divergence" stroke="#3b82f6" strokeWidth={2} dot={true} name="Divergence Event" />
            <Line type="monotone" dataKey="breach" stroke="#ef4444" strokeWidth={2} dot={{ r: 4 }} name="Hysteresis Breach" />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* State Reconciliations (Logs) */}
        <div className="bg-zinc-900 border border-zinc-800/80 rounded-md p-3">
          <h4 className="text-[10px] font-bold text-zinc-400 flex items-center gap-1.5 mb-2 uppercase">
            <Layers size={12} className="text-purple-400" />
            State Reconciliations
          </h4>
          <div className="h-32 overflow-y-auto space-y-1.5 pr-2">
            {logs.map(log => (
              <div key={log.id} className="flex justify-between items-center bg-zinc-950 p-1.5 rounded border border-zinc-800 font-mono tabular-nums">
                <div className="flex flex-col">
                  <span className="text-[10px] text-zinc-300">
                    {log.status === 'SUCCESS' ? 'Clean Merge' : log.status === 'CONFLICT' ? 'Divergence Detected' : 'Mutation Rejected'}
                  </span>
                  <span className="text-[8px] text-zinc-500">{new Date(log.timestamp).toLocaleTimeString()}</span>
                </div>
                <span className={`text-[10px] font-bold ${log.entropySpike > 50 ? 'text-red-400' : 'text-emerald-400'}`}>
                  E: {Math.round(log.entropySpike)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Queued Mutations */}
        <div className="bg-zinc-900 border border-zinc-800/80 rounded-md p-3">
          <h4 className="text-[10px] font-bold text-zinc-400 flex items-center gap-1.5 mb-2 uppercase">
            <Clock size={12} className="text-blue-400" />
            Pending Mutation Queue
          </h4>
          <div className="h-32 overflow-y-auto space-y-1.5 pr-2">
            {mutations.length === 0 ? (
              <div className="h-full flex items-center justify-center text-[10px] text-zinc-500 font-mono italic">
                Queue is empty (Sync stable)
              </div>
            ) : (
              mutations.map(m => (
                <div key={m.id} className="flex flex-col bg-zinc-950 p-1.5 rounded border border-zinc-800 gap-1">
                  <div className="flex justify-between items-center">
                    <div className="flex flex-col">
                      <span className="text-[10px] text-zinc-300 truncate w-40">{m.path || m.type}</span>
                      <span className="text-[8px] text-zinc-500">
                        {new Date(m.timestamp).toLocaleString()} · {m.status} (Retries: {m.retryCount})
                      </span>
                    </div>
                    <span className="text-[10px] text-amber-400 font-bold uppercase">
                      {m.status}
                    </span>
                  </div>
                  {m.error && (
                    <div className="text-[8px] text-red-400 font-mono bg-red-500/10 p-1 rounded border border-red-500/20 truncate">
                      {m.error}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Differential State Rollback Ring Buffer (Time-Machine) */}
      <div className="bg-zinc-900 border border-zinc-800/80 rounded-md p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-[10px] font-bold text-zinc-300 font-mono flex items-center gap-1.5 uppercase">
            <RotateCcw size={12} className="text-emerald-400" />
            Differential Rollback Ring Buffer ({rollbackRingBuffer.length}/10 Slots)
          </h4>
          {revertStatus && (
            <span className="text-[10px] font-mono text-emerald-400">{revertStatus}</span>
          )}
        </div>
        {rollbackRingBuffer.length === 0 ? (
          <div className="text-[10px] text-zinc-500 font-mono py-2">
            No historical profile snapshots buffered yet.
          </div>
        ) : (
          <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1 font-mono tabular-nums">
            {rollbackRingBuffer.map((slot) => (
              <div
                key={slot.id}
                className="flex flex-wrap items-center justify-between gap-2 bg-zinc-950 px-2.5 py-1.5 rounded border border-zinc-800 text-[10px]"
              >
                <div className="flex items-center gap-2 text-zinc-300">
                  <span className="text-emerald-400">{slot.canonicalHash}</span>
                  <span aria-hidden="true">·</span>
                  <span>{slot.label}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-zinc-500">
                    S={slot.invariantReport.sSmooth.toFixed(3)} · {slot.invariantReport.triadNode} · {slot.invariantReport.sinoLock}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleTimeMachineRevert(slot.id, slot.canonicalHash)}
                  className="px-2 py-0.5 rounded bg-zinc-900 hover:bg-emerald-500/20 border border-zinc-700 hover:border-emerald-500/40 text-zinc-200 hover:text-emerald-300 flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
                >
                  <RotateCcw size={10} /> Revert
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

