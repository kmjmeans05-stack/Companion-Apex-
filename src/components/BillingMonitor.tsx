import { useState, useMemo } from 'react';
import { motion } from 'motion/react';
import { useAuth } from '../AuthContext';
import { useGeneratorStore } from '../store/generatorStore';
import { CreditCard, AlertCircle, CheckCircle2, Zap } from 'lucide-react';

export function BillingMonitor() {
  const { firebaseKey, billingKey, activeKey } = useAuth();
  const apiStats = useGeneratorStore((state) => state.apiStats);
  const options = useGeneratorStore((state) => state.options);
  const [isOpen, setIsOpen] = useState(false);

  const hasPaidTier = Boolean(billingKey);
  const isFirebaseActive = Boolean(firebaseKey);
  const tierLimit = options.costAlertThresholdUsd ?? 0.5;

  // Deterministic session usage derived strictly from recorded API tokens
  const sessionCost = useMemo(() => {
    const isFlash = options.compilerModel?.includes('flash') || options.compilerModel?.includes('gemma');
    const blendedPer1M = isFlash ? 1.4 : 5.6;
    return (apiStats.totalTokens / 1_000_000) * blendedPer1M;
  }, [apiStats.totalTokens, options.compilerModel]);

  const usageRatio = Math.min(1, tierLimit > 0 ? sessionCost / tierLimit : 0);

  const badgeLabel = options.isLocalMode
    ? 'MODE: LOCAL'
    : hasPaidTier
    ? 'TIER: PAID'
    : isFirebaseActive
    ? 'FIREBASE'
    : 'CLOUD PROXY';

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`flex items-center gap-1.5 px-2.5 py-1 rounded border font-mono text-[10px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          options.isLocalMode
            ? 'bg-zinc-900 border-zinc-800 text-cyan-400 hover:bg-zinc-800'
            : hasPaidTier
            ? 'bg-amber-500/10 border-amber-500/30 text-amber-400 hover:bg-amber-500/20'
            : isFirebaseActive
            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20'
            : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800'
        }`}
      >
        <CreditCard size={11} />
        <span>{badgeLabel}</span>
      </button>

      {isOpen && (
        <div className="absolute top-full right-0 mt-2 w-72 bg-zinc-950 border border-zinc-800 rounded-lg shadow-2xl z-50 overflow-hidden font-mono tabular-nums">
          <div className="p-3 border-b border-zinc-800 bg-zinc-900/50 flex justify-between items-center">
            <span className="text-xs font-bold text-zinc-200">RUNTIME USAGE METRICS</span>
            {options.isLocalMode ? (
              <span className="flex items-center gap-1 text-[10px] text-cyan-400">
                <CheckCircle2 size={10} /> OFFLINE RNG
              </span>
            ) : hasPaidTier ? (
              <span className="flex items-center gap-1 text-[10px] text-emerald-400">
                <CheckCircle2 size={10} /> LINKED
              </span>
            ) : (
              <span className="flex items-center gap-1 text-[10px] text-zinc-400">
                <AlertCircle size={10} /> SERVER PROXY
              </span>
            )}
          </div>

          <div className="p-4 space-y-4">
            <div className="flex justify-between items-end">
              <div className="flex flex-col">
                <span className="text-[10px] text-zinc-500">SESSION CLOUD ESTIMATE</span>
                <span className="text-xl font-bold text-zinc-100">${sessionCost.toFixed(4)}</span>
              </div>
              <div className="flex flex-col items-end">
                <span className="text-[10px] text-zinc-500">SESSION REQUESTS</span>
                <span className="text-sm text-zinc-300">{apiStats.totalRequests}</span>
              </div>
            </div>

            <div className="w-full bg-zinc-900 rounded-full h-1.5 overflow-hidden">
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: usageRatio }}
                className="bg-emerald-500 h-1.5 w-full origin-left"
              />
            </div>

            <div className="space-y-2 pt-2 border-t border-zinc-900 text-[10px]">
              <h5 className="text-zinc-500 flex items-center gap-1.5 mb-1">
                <Zap size={10} className="text-emerald-400" /> RECORDED API TELEMETRY
              </h5>
              <div className="flex justify-between items-center">
                <span className="text-zinc-500">LAST LATENCY</span>
                <span className="text-emerald-400">
                  {apiStats.lastLatency > 0 ? `${apiStats.lastLatency} ms` : '--'}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-zinc-500">RECORDED TOKENS</span>
                <span className="text-emerald-400">
                  {apiStats.totalTokens > 0 ? apiStats.totalTokens.toLocaleString() : '0'}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-zinc-500">ACTIVE COMPILER</span>
                <span className="text-zinc-300">
                  {options.isLocalMode ? 'Local Deterministic' : options.compilerModel}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-zinc-500">ROUTING MODE</span>
                <span className={activeKey === billingKey && billingKey ? 'text-amber-400' : 'text-emerald-400'}>
                  {options.isLocalMode
                    ? 'CLIENT_SFC32'
                    : activeKey
                    ? activeKey === billingKey
                      ? 'BILLING_LINKED'
                      : 'FIREBASE_AUTH'
                    : 'SERVER_PROXY'}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
