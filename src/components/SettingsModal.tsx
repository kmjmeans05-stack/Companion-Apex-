import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Cloud, Zap, CheckCircle2, AlertTriangle, Key, RefreshCw } from 'lucide-react';
import { useGeneratorStore } from '../store/generatorStore';
import { testConnectivity } from '../services/gemini';

export function SettingsModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const { options, setOptions } = useGeneratorStore();
  const [activeTab, setActiveTab] = useState<'general' | 'connectivity'>('connectivity');
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);

  const handleTestConnectivity = async () => {
    setIsTesting(true);
    setTestResult(null);
    try {
      const result = await testConnectivity(options.customApiKey);
      setTestResult(result);
      if (result.success && options.isLocalMode) {
        // Automatically switch back to Cloud Mode if it succeeds
        setOptions({ isLocalMode: false });
      }
    } catch (e: any) {
      setTestResult({ success: false, message: e.message || "Failed to test connectivity" });
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="relative bg-zinc-900 border border-zinc-800 shadow-2xl rounded-xl w-full max-w-lg overflow-hidden flex flex-col"
          >
            <div className="px-6 py-4 border-b border-zinc-800 flex justify-between items-center bg-zinc-900/50">
              <h2 className="text-lg font-bold text-zinc-100 flex items-center gap-2">
                <Cloud size={18} className="text-emerald-500" />
                Settings
              </h2>
              <button
                onClick={onClose}
                className="text-zinc-500 hover:text-zinc-300 transition-colors"
              >
                <X size={20} />
              </button>
            </div>
            
            <div className="flex border-b border-zinc-800 bg-zinc-900/30">
              <button
                onClick={() => setActiveTab('general')}
                className={`px-4 py-2.5 text-xs font-mono tracking-wider transition-colors border-b-2 ${
                  activeTab === 'general' 
                    ? 'border-emerald-500 text-emerald-400' 
                    : 'border-transparent text-zinc-500 hover:text-zinc-300'
                }`}
              >
                GENERAL
              </button>
              <button
                onClick={() => setActiveTab('connectivity')}
                className={`px-4 py-2.5 text-xs font-mono tracking-wider transition-colors border-b-2 ${
                  activeTab === 'connectivity' 
                    ? 'border-emerald-500 text-emerald-400' 
                    : 'border-transparent text-zinc-500 hover:text-zinc-300'
                }`}
              >
                CONNECTIVITY
              </button>
            </div>

            <div className="p-6 space-y-6">
              {activeTab === 'general' && (
                <div className="space-y-3">
                  <p className="text-xs text-zinc-400">
                    Configure deterministic runtime safeguards and cross-module telemetry behavior.
                  </p>

                  {[
                    {
                      key: 'isAutoSyncActive' as const,
                      label: 'Automatic Local Snapshot Sync',
                      desc: 'Continuously reconcile profile mutations to browser IndexedDB and rollback ring slots.',
                      checked: Boolean(options.isAutoSyncActive ?? true),
                    },
                    {
                      key: 'toneEnforcer' as const,
                      label: 'Anti-Sycophancy Tone Enforcer',
                      desc: 'Strip conversational mirroring and enforce objective somatic precedence during synthesis.',
                      checked: Boolean(options.toneEnforcer ?? true),
                    },
                    {
                      key: 'boundaryHardening' as const,
                      label: 'Schmitt Boundary Hardening',
                      desc: 'Lock Sino-Semantic and Triad transitions against single-turn adversarial boundary probing.',
                      checked: Boolean(options.boundaryHardening ?? false),
                    },
                    {
                      key: 'debugMode' as const,
                      label: 'Extended Telemetry Diagnostics',
                      desc: 'Expose verbose somatic delta traces and raw RNG gate histograms inside Simulation panes.',
                      checked: Boolean(options.debugMode ?? false),
                    },
                  ].map((item) => (
                    <label
                      key={item.key}
                      className="flex items-start justify-between gap-4 p-3 rounded-lg border border-zinc-800 bg-zinc-950/60 cursor-pointer hover:border-zinc-700 transition-colors"
                    >
                      <div>
                        <span className="block text-xs font-semibold text-zinc-200">
                          {item.label}
                        </span>
                        <span className="block text-[11px] text-zinc-400 mt-0.5 leading-snug">
                          {item.desc}
                        </span>
                      </div>
                      <input
                        type="checkbox"
                        checked={item.checked}
                        onChange={(e) => setOptions({ [item.key]: e.target.checked })}
                        className="mt-1 h-4 w-4 rounded border-zinc-700 bg-zinc-900 text-emerald-500 focus:ring-emerald-500 accent-emerald-500"
                      />
                    </label>
                  ))}
                </div>
              )}

              {activeTab === 'connectivity' && (
                <>
                  <div className="space-y-4">
                    <div className="flex items-start gap-4 p-4 rounded-lg border border-zinc-800 bg-zinc-950/50">
                      <div className="mt-1">
                        {options.isLocalMode ? (
                          <Zap size={24} className="text-amber-500" />
                        ) : (
                          <Cloud size={24} className="text-emerald-500" />
                        )}
                      </div>
                      <div className="flex-1">
                        <h3 className="text-sm font-bold text-zinc-200 mb-1">
                          {options.isLocalMode ? 'Local Mode (Offline Deterministic Engine)' : 'Cloud Mode (Server-Proxied Gemini API)'}
                        </h3>
                        <p className="text-xs text-zinc-400 mb-3">
                          {options.isLocalMode
                            ? 'Using the local deterministic offline engine for profile synthesis and multi-turn simulation. Cloud API calls are bypassed.'
                            : 'Routing synthesis requests through the server-side /api/* proxy using server-managed environment credentials.'}
                        </p>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => setOptions({ isLocalMode: !options.isLocalMode })}
                            className={`text-xs px-3 py-1.5 rounded font-mono font-bold transition-all ${
                              options.isLocalMode
                                ? 'bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30 border border-emerald-500/30'
                                : 'bg-amber-500/20 text-amber-400 hover:bg-amber-500/30 border border-amber-500/30'
                            }`}
                          >
                            {options.isLocalMode ? 'Switch to Cloud Mode' : 'Switch to Local Mode'}
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="p-3.5 rounded-lg border border-zinc-800 bg-zinc-950/40 text-xs text-zinc-400 space-y-1">
                      <div className="flex items-center gap-2 font-mono text-zinc-200 font-semibold">
                        <Key size={13} className="text-emerald-400" />
                        Server-Managed Credentials
                      </div>
                      <p className="text-[11px] text-zinc-400 leading-relaxed">
                        API authentication is handled exclusively on the server via <code className="font-mono text-zinc-300">GEMINI_API_KEY</code> in your environment configuration so credentials are never exposed in browser storage or public commits.
                      </p>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-zinc-800">
                    <button
                      onClick={handleTestConnectivity}
                      disabled={isTesting}
                      className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-lg text-sm font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isTesting ? (
                        <><RefreshCw size={16} className="animate-spin" /> Testing Connection...</>
                      ) : (
                        <><Cloud size={16} /> Test API Connectivity</>
                      )}
                    </button>

                    {testResult && (
                      <div className={`mt-3 p-3 rounded-lg border text-xs flex items-start gap-2 ${
                        testResult.success
                          ? 'bg-emerald-950/30 border-emerald-900/50 text-emerald-400'
                          : 'bg-red-950/30 border-red-900/50 text-red-400'
                      }`}>
                        {testResult.success ? <CheckCircle2 size={14} className="mt-0.5 shrink-0" /> : <AlertTriangle size={14} className="mt-0.5 shrink-0" />}
                        <span>{testResult.message}</span>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
