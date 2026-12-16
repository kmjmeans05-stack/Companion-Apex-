import { useState, useEffect } from 'react';
import { HiveSyncAuditService, SyncAuditLog } from '../services/hiveSyncAudit';
import { Activity, ShieldAlert, CheckCircle2, XCircle, BarChart2 } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell } from 'recharts';

export function HiveSyncAuditDashboard() {
  const [logs, setLogs] = useState<SyncAuditLog[]>([]);
  const [stats, setStats] = useState<any>(null);

  useEffect(() => {
    let mounted = true;
    async function loadData() {
      const recentLogs = await HiveSyncAuditService.getRecentAudits();
      const correlation = await HiveSyncAuditService.getEntropyCorrelation();
      if (mounted) {
        setLogs(recentLogs);
        setStats(correlation);
      }
    }
    loadData();
    return () => { mounted = false; };
  }, []);

  if (!stats) return null;

  const chartData = logs.map(log => ({
    name: new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    entropy: Math.round(log.entropySpike),
    status: log.status,
    size: log.deltaSize
  })).reverse(); // Oldest to newest for the chart

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4 flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold text-zinc-300 font-mono flex items-center gap-2">
          <Activity size={14} className="text-emerald-400" />
          Hysteresis Audit: Sync Deltas vs Entropy
        </h3>
        <div className="text-[10px] font-mono flex gap-3">
          <span className="text-zinc-400">Success Entropy: <span className="text-emerald-400 font-bold">{Math.round(stats.avgEntropySuccess)}</span></span>
          <span className="text-zinc-400">Conflict Entropy: <span className="text-red-400 font-bold">{Math.round(stats.avgEntropyConflict)}</span></span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Chart */}
        <div className="h-48 w-full bg-zinc-950/50 rounded-lg border border-zinc-800 p-2">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="2 2" stroke="#27272a" vertical={false} />
              <XAxis dataKey="name" tick={{ fill: '#71717a', fontSize: 8 }} />
              <YAxis tick={{ fill: '#71717a', fontSize: 8 }} />
              <Tooltip 
                contentStyle={{ backgroundColor: '#09090b', border: '1px solid #27272a', fontSize: '9px', fontFamily: 'monospace' }}
              />
              <Bar dataKey="entropy" name="Entropy Spike">
                {chartData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.status === 'SUCCESS' ? '#10b981' : entry.status === 'CONFLICT' ? '#f59e0b' : '#ef4444'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Log List */}
        <div className="h-48 overflow-y-auto space-y-2 pr-2">
          {logs.map(log => (
            <div key={log.id} className="flex items-center justify-between p-2 rounded bg-zinc-950 border border-zinc-800/80">
              <div className="flex items-center gap-2">
                {log.status === 'SUCCESS' ? <CheckCircle2 size={14} className="text-emerald-500" /> :
                 log.status === 'CONFLICT' ? <ShieldAlert size={14} className="text-amber-500" /> :
                 <XCircle size={14} className="text-red-500" />}
                <div className="flex flex-col">
                  <span className="text-[10px] text-zinc-300 font-mono font-bold">{log.status}</span>
                  <span className="text-[9px] text-zinc-500 font-mono">{new Date(log.timestamp).toLocaleTimeString()}</span>
                </div>
              </div>
              <div className="flex flex-col items-end">
                <span className={`text-[10px] font-mono font-bold ${log.entropySpike > 50 ? 'text-red-400' : 'text-emerald-400'}`}>
                  {log.entropySpike.toFixed(1)} Entropy
                </span>
                <span className="text-[9px] text-zinc-500 font-mono">{log.deltaSize} mutations</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
