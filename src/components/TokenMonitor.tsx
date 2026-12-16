import { useMemo, useState, useRef, useEffect } from 'react';
import {
  Activity,
  Database,
  Zap,
  Settings2,
  AlertTriangle,
  ShieldAlert,
  RotateCcw,
  Gauge,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  CartesianGrid,
} from 'recharts';
import { useGeneratorStore } from '../store/generatorStore';
import { useProfile } from '../contexts/ProfileContext';

function formatTokenCount(tokens: number): string {
  if (tokens <= 0) return '0';
  if (tokens < 1000) return String(tokens);
  return `${(tokens / 1000).toFixed(1)}k`;
}

export function TokenMonitor() {
  const { options, rngOptions, apiStats, setOptions, resetApiStats } = useGeneratorStore();
  const { profile, traits } = useProfile();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isOpen]);

  const metrics = useMemo(() => {
    const traitsChars = traits ? JSON.stringify(traits).length : 0;
    const rulesChars =
      (options.customRules?.length || 0) + (rngOptions.conditionalLogic?.length || 0);
    const activeSystemsCount = options.selectedSystemIds?.length || 6;
    const perSystemMacroChars =
      options.squeezeboxCompression === 'extreme' || options.squeezeboxCompression === 'advanced'
        ? 380
        : options.squeezeboxCompression === 'standard'
          ? 620
          : 920;

    const baseInstructionChars = 1400;
    const promptChars =
      baseInstructionChars + traitsChars + rulesChars + activeSystemsCount * perSystemMacroChars;
    const promptCtxTokens = Math.ceil(promptChars / 4);

    let profileChars = 0;
    if (profile && typeof profile === 'object') {
      const partitionKeys = [
        'backstory',
        'additionalContext',
        'importantFacts',
        'ongoingThreads',
        'responseDirective',
        'exampleMessage',
        'calendar',
        'keyMemories',
        'greetingMessage',
      ];
      for (const key of partitionKeys) {
        if (typeof profile[key] === 'string') {
          profileChars += profile[key].length;
        }
      }
    }
    const profileTokens = Math.ceil(profileChars / 4);

    const isFlashModel =
      options.compilerModel?.includes('flash') || options.compilerModel?.includes('gemma');
    const inputRatePer1M = isFlashModel ? 0.3 : 1.25;
    const outputRatePer1M = isFlashModel ? 2.5 : 10.0;

    const projectedOutTokens = profileTokens > 0 ? profileTokens : 950;
    const estCallCost = options.isLocalMode
      ? 0
      : (promptCtxTokens / 1_000_000) * inputRatePer1M +
        (projectedOutTokens / 1_000_000) * outputRatePer1M;

    const sessionRecordedCost =
      (apiStats.totalTokens / 1_000_000) * ((inputRatePer1M + outputRatePer1M) / 2);

    const activeFootprint = promptCtxTokens + profileTokens;
    const budget = options.sessionBudget || 30000;
    const costCeilingUsd = options.costAlertThresholdUsd ?? 0.5;
    const warnRatio = options.tokenWarnRatio ?? 0.8;

    const tokenPeak = Math.max(activeFootprint, apiStats.totalTokens);
    const tokenUsageRatio = budget > 0 ? tokenPeak / budget : 0;
    const projectedCumulativeCost = sessionRecordedCost + estCallCost;
    const costUsageRatio =
      !options.isLocalMode && costCeilingUsd > 0 ? projectedCumulativeCost / costCeilingUsd : 0;

    const maxRatio = Math.max(tokenUsageRatio, costUsageRatio);
    const alertLevel: 'nominal' | 'warning' | 'critical' =
      maxRatio >= 1.0 ? 'critical' : maxRatio >= warnRatio ? 'warning' : 'nominal';

    const latencyHistory = Array.isArray(apiStats.latencyHistory) ? apiStats.latencyHistory : [];
    const latencies = latencyHistory.map((s) => s.latencyMs);
    const avgLatency =
      latencies.length > 0
        ? Math.round(latencies.reduce((acc, v) => acc + v, 0) / latencies.length)
        : apiStats.lastLatency || 0;
    const sortedLatencies = [...latencies].sort((a, b) => a - b);
    const p95Latency =
      sortedLatencies.length > 0
        ? sortedLatencies[Math.min(sortedLatencies.length - 1, Math.floor(sortedLatencies.length * 0.95))]
        : apiStats.lastLatency || 0;

    // Normalize sparkline points across 52x16 box
    const maxLat = Math.max(500, ...latencies, apiStats.lastLatency || 0);
    const sparkSamples =
      latencies.length >= 2
        ? latencies.slice(-14)
        : apiStats.lastLatency > 0
          ? [apiStats.lastLatency, apiStats.lastLatency]
          : [0, 0];
    const sparkPoints = sparkSamples
      .map((val, idx) => {
        const x = (idx / Math.max(1, sparkSamples.length - 1)) * 48 + 2;
        const y = 15 - Math.min(1, val / maxLat) * 13;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

    return {
      promptCtxTokens,
      profileTokens,
      profileChars,
      estCallCost,
      sessionRecordedCost,
      projectedCumulativeCost,
      activeFootprint,
      budget,
      costCeilingUsd,
      warnRatio,
      tokenUsageRatio,
      costUsageRatio,
      alertLevel,
      latencyHistory,
      avgLatency,
      p95Latency,
      sparkPoints,
    };
  }, [
    traits,
    profile,
    options.customRules,
    options.selectedSystemIds,
    options.squeezeboxCompression,
    options.compilerModel,
    options.isLocalMode,
    options.sessionBudget,
    options.costAlertThresholdUsd,
    options.tokenWarnRatio,
    rngOptions.conditionalLogic,
    apiStats.totalTokens,
    apiStats.lastLatency,
    apiStats.latencyHistory,
  ]);

  const borderTone =
    metrics.alertLevel === 'critical'
      ? 'border-rose-500/60 bg-rose-950/20'
      : metrics.alertLevel === 'warning'
        ? 'border-amber-500/50 bg-amber-950/15'
        : 'border-zinc-800 bg-zinc-900';

  const sparkStroke =
    (apiStats.lastLatency || 0) > 3000
      ? '#fb7185'
      : (apiStats.lastLatency || 0) > 1500
        ? '#fbbf24'
        : '#34d399';

  return (
    <div ref={containerRef} className="relative shrink-0 font-mono tabular-nums">
      <div
        className={`flex items-center gap-2.5 px-2.5 py-1 rounded border text-[10px] transition-colors shrink-0 ${borderTone}`}
      >
        {/* Inline Token Budget Input */}
        <div className="flex items-center gap-1.5 border-r border-zinc-800 pr-2 text-zinc-400">
          <Settings2 size={11} className="text-zinc-500 shrink-0" />
          <div className="flex flex-col leading-none gap-0.5">
            <span className="text-[8px] text-zinc-500">BUDGET</span>
            <input
              type="number"
              min={1000}
              step={1000}
              aria-label="Session token budget"
              value={metrics.budget}
              onChange={(e) =>
                setOptions({ sessionBudget: Math.max(1000, Number(e.target.value) || 30000) })
              }
              className="w-12 bg-transparent border-none text-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500 rounded px-0.5 h-3 tabular-nums"
            />
          </div>
        </div>

        {/* Interactive Popover Trigger covering Prompt Ctx, Cost Alert & Latency Sparkline */}
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          className="flex items-center gap-2.5 text-left cursor-pointer focus:outline-none whitespace-nowrap shrink-0"
          title="Open Token-Cost Threshold Alerts & API Latency Graph"
        >
          <div
            className={`flex items-center gap-1.5 border-r border-zinc-800 pr-2 ${
              metrics.alertLevel === 'critical'
                ? 'text-rose-400'
                : metrics.alertLevel === 'warning'
                  ? 'text-amber-300'
                  : 'text-zinc-300'
            }`}
          >
            <Database
              size={11}
              className={
                metrics.alertLevel === 'critical'
                  ? 'text-rose-400'
                  : metrics.alertLevel === 'warning'
                    ? 'text-amber-400'
                    : 'text-cyan-400'
              }
            />
            <div className="flex flex-col leading-none gap-0.5">
              <span className="text-[8px] text-zinc-500">CTX / OUT</span>
              <span>
                {formatTokenCount(metrics.promptCtxTokens)} /{' '}
                {metrics.profileTokens > 0 ? formatTokenCount(metrics.profileTokens) : '0'}
              </span>
            </div>
          </div>

          {/* Cost & Dynamic Threshold Alert Status */}
          <div className="flex items-center gap-1.5 border-r border-zinc-800 pr-2 text-zinc-300">
            {metrics.alertLevel === 'critical' ? (
              <ShieldAlert size={12} className="text-rose-400 shrink-0" />
            ) : metrics.alertLevel === 'warning' ? (
              <AlertTriangle size={12} className="text-amber-400 shrink-0" />
            ) : (
              <Zap
                size={11}
                className={options.isLocalMode ? 'text-cyan-400' : 'text-emerald-400'}
              />
            )}
            <div className="flex flex-col leading-none gap-0.5">
              <span
                className={`text-[8px] ${
                  metrics.alertLevel === 'critical'
                    ? 'text-rose-400 font-bold'
                    : metrics.alertLevel === 'warning'
                      ? 'text-amber-400 font-bold'
                      : 'text-zinc-500'
                }`}
              >
                {options.isLocalMode
                  ? 'ENGINE'
                  : metrics.alertLevel === 'critical'
                    ? 'COST ALERT'
                    : metrics.alertLevel === 'warning'
                      ? 'COST WARN'
                      : 'EST/CALL'}
              </span>
              <span
                className={
                  metrics.alertLevel === 'critical'
                    ? 'text-rose-300 font-bold'
                    : metrics.alertLevel === 'warning'
                      ? 'text-amber-300 font-bold'
                      : 'text-zinc-200'
                }
              >
                {options.isLocalMode ? 'LOCAL' : `$${metrics.estCallCost.toFixed(4)}`}
              </span>
            </div>
          </div>

          {/* Inline Rolling Latency Sparkline */}
          <div className="flex items-center gap-1.5 text-zinc-300">
            <svg width="52" height="16" className="shrink-0" aria-label="API latency sparkline">
              <polyline
                points={metrics.sparkPoints}
                fill="none"
                stroke={sparkStroke}
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
            </svg>
            <div className="flex flex-col leading-none gap-0.5">
              <span className="text-[8px] text-zinc-500">LATENCY</span>
              <span className="text-zinc-200">
                {options.isLocalMode
                  ? '<2ms'
                  : apiStats.lastLatency > 0
                    ? `${apiStats.lastLatency}ms`
                    : '--'}
              </span>
            </div>
          </div>
        </button>
      </div>

      {/* Expandable Telemetry Popover: Latency Graph + Dynamic Cost Threshold Controls */}
      {isOpen && (
        <div className="absolute top-full right-0 mt-2 w-88 bg-zinc-950 border border-zinc-800 rounded-xl shadow-2xl z-50 overflow-hidden text-xs">
          <div className="px-4 py-3 border-b border-zinc-800 bg-zinc-900/60 flex items-center justify-between gap-2">
            <span className="font-bold text-zinc-100 flex items-center gap-1.5">
              <Gauge size={14} className="text-emerald-400" />
              Token-Cost Alerts &amp; Latency Graph
            </span>
            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                metrics.alertLevel === 'critical'
                  ? 'text-rose-300 bg-rose-500/15 border-rose-500/40'
                  : metrics.alertLevel === 'warning'
                    ? 'text-amber-300 bg-amber-500/15 border-amber-500/40'
                    : 'text-emerald-300 bg-emerald-500/10 border-emerald-500/30'
              }`}
            >
              {metrics.alertLevel === 'critical'
                ? 'THRESHOLD EXCEEDED'
                : metrics.alertLevel === 'warning'
                  ? 'APPROACHING LIMIT'
                  : 'NOMINAL'}
            </span>
          </div>

          <div className="p-4 space-y-4">
            {/* Threshold Alert Banner when Warning or Critical */}
            {metrics.alertLevel !== 'nominal' && (
              <div
                className={`p-2.5 rounded-lg border text-[11px] flex items-start justify-between gap-2 ${
                  metrics.alertLevel === 'critical'
                    ? 'bg-rose-950/30 border-rose-500/40 text-rose-200'
                    : 'bg-amber-950/25 border-amber-500/40 text-amber-200'
                }`}
              >
                <div className="space-y-0.5">
                  <div className="font-bold">
                    {metrics.tokenUsageRatio >= metrics.costUsageRatio
                      ? `Token Footprint at ${Math.round(metrics.tokenUsageRatio * 100)}% of ${metrics.budget.toLocaleString()} ceiling`
                      : `Projected Cost $${metrics.projectedCumulativeCost.toFixed(4)} at ${Math.round(metrics.costUsageRatio * 100)}% of $${metrics.costCeilingUsd.toFixed(2)} alert`}
                  </div>
                  <div className="text-[10px] opacity-85">
                    Raise threshold below, prune Squeezebox partitions, or switch to Local Mode.
                  </div>
                </div>
                {!options.isLocalMode && (
                  <button
                    type="button"
                    onClick={() => setOptions({ isLocalMode: true })}
                    className="px-2 py-1 rounded bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-cyan-300 text-[10px] whitespace-nowrap shrink-0"
                  >
                    Use Local
                  </button>
                )}
              </div>
            )}

            {/* Rolling API Latency Graph */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[10px] text-zinc-400">
                <span className="flex items-center gap-1 text-zinc-300 font-semibold">
                  <Activity size={11} className="text-emerald-400" />
                  Rolling Request Latency ({metrics.latencyHistory.length}/24 calls)
                </span>
                <span>
                  Avg: <strong className="text-zinc-200">{metrics.avgLatency}ms</strong> · P95:{' '}
                  <strong className="text-emerald-400">{metrics.p95Latency}ms</strong>
                </span>
              </div>

              <div className="h-28 w-full bg-zinc-900/60 border border-zinc-800 rounded-lg p-1.5">
                {metrics.latencyHistory.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={metrics.latencyHistory}
                      margin={{ top: 6, right: 6, left: -24, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="2 2" stroke="#27272a" vertical={false} />
                      <XAxis dataKey="timestamp" tick={{ fill: '#71717a', fontSize: 8 }} />
                      <YAxis tick={{ fill: '#71717a', fontSize: 8 }} />
                      <RechartsTooltip
                        contentStyle={{
                          backgroundColor: '#09090b',
                          border: '1px solid #27272a',
                          fontSize: '10px',
                          fontFamily: 'monospace',
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="latencyMs"
                        name="Latency (ms)"
                        stroke="#10b981"
                        fill="#10b981"
                        fillOpacity={0.2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-[10px] text-zinc-500">
                    No cloud API requests recorded in this session yet.
                  </div>
                )}
              </div>
            </div>

            {/* Configurable Cost & Token Alert Thresholds */}
            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-zinc-800/80 text-[10px]">
              <div className="space-y-1">
                <label className="text-zinc-400 block">Cost Alert Ceiling ($ USD)</label>
                <input
                  type="number"
                  min={0.05}
                  max={500}
                  step={0.05}
                  value={metrics.costCeilingUsd}
                  onChange={(e) =>
                    setOptions({
                      costAlertThresholdUsd: Math.max(0.01, parseFloat(e.target.value) || 0.5),
                    })
                  }
                  className="w-full bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-100 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div className="space-y-1">
                <label className="text-zinc-400 block">Warning Trigger (%)</label>
                <select
                  value={Math.round(metrics.warnRatio * 100)}
                  onChange={(e) =>
                    setOptions({ tokenWarnRatio: Number(e.target.value) / 100 })
                  }
                  className="w-full bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-100 focus:outline-none focus:border-emerald-500"
                >
                  <option value={70}>70% of Limit</option>
                  <option value={80}>80% of Limit</option>
                  <option value={90}>90% of Limit</option>
                </select>
              </div>
            </div>

            {/* Detailed Token & Cost Ledger */}
            <div className="space-y-1.5 pt-2 border-t border-zinc-800/80 text-[10px]">
              <div className="flex justify-between">
                <span className="text-zinc-400">Compiled Prompt Context:</span>
                <span className="text-zinc-200">{metrics.promptCtxTokens.toLocaleString()} tok</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Active Profile Partitions:</span>
                <span className="text-emerald-400">
                  {metrics.profileTokens.toLocaleString()} tok ({metrics.profileChars.toLocaleString()} ch)
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Session Cloud Requests:</span>
                <span className="text-zinc-200">
                  {apiStats.totalTokens.toLocaleString()} tok ({apiStats.totalRequests} req)
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Recorded Session Cost:</span>
                <span className="text-amber-300">${metrics.sessionRecordedCost.toFixed(4)}</span>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-zinc-800/80">
              <button
                type="button"
                onClick={resetApiStats}
                className="flex items-center gap-1 px-2.5 py-1 rounded bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[10px] text-zinc-300 transition-colors"
              >
                <RotateCcw size={10} />
                Reset Session Stats
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="px-2.5 py-1 rounded bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-[10px] text-emerald-300 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
