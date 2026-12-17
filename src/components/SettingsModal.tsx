import { useState, useEffect } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  X,
  Cloud,
  Zap,
  CheckCircle2,
  AlertTriangle,
  Key,
  RefreshCw,
  ShieldCheck,
  Database,
  LogIn,
  LogOut,
} from 'lucide-react';
import { useGeneratorStore } from '../store/generatorStore';
import { testConnectivity } from '../services/gemini';
import {
  runLocalFirstArchitectureAudit,
  LocalFirstAuditReport,
} from '../services/localFirstAuditService';
import { signInWithGoogle, testConnection } from '../firebase';
import { useAuth } from '../AuthContext';

export function SettingsModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const prefersReducedMotion = useReducedMotion();
  const { options, setOptions } = useGeneratorStore();
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<'general' | 'connectivity' | 'isolation'>('connectivity');
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [auditReport, setAuditReport] = useState<LocalFirstAuditReport | null>(null);
  const [firebaseStatus, setFirebaseStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const [isTestingFirebase, setIsTestingFirebase] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    runLocalFirstArchitectureAudit().then(setAuditReport).catch(() => {});
  }, [isOpen, options.isLocalMode, options.enableFirebaseSync, user]);

  const handleTestConnectivity = async () => {
    setIsTesting(true);
    setTestResult(null);
    try {
      const result = await testConnectivity(options.customApiKey);
      setTestResult(result);
      if (result.success && options.isLocalMode) {
        setOptions({ isLocalMode: false });
      }
    } catch (e: any) {
      setTestResult({ success: false, message: e.message || 'Failed to test connectivity' });
    } finally {
      setIsTesting(false);
    }
  };

  const handleToggleFirebaseSync = async (enabled: boolean) => {
    setOptions({ enableFirebaseSync: enabled });
    setFirebaseStatus(null);
    if (enabled) {
      setIsTestingFirebase(true);
      try {
        const res = await testConnection();
        setFirebaseStatus({ ok: res.reachable, msg: res.message });
      } catch (e: any) {
        setFirebaseStatus({ ok: false, msg: e?.message || 'Firestore connection check failed.' });
      } finally {
        setIsTestingFirebase(false);
      }
    }
  };

  const handleVerifyFirestoreEndpoint = async () => {
    setIsTestingFirebase(true);
    setFirebaseStatus(null);
    try {
      const res = await testConnection();
      setFirebaseStatus({ ok: res.reachable, msg: res.message });
      const refreshed = await runLocalFirstArchitectureAudit();
      setAuditReport(refreshed);
    } catch (e: any) {
      setFirebaseStatus({ ok: false, msg: e?.message || 'Firestore verification error.' });
    } finally {
      setIsTestingFirebase(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setFirebaseStatus(null);
    try {
      await signInWithGoogle();
      if (!options.enableFirebaseSync) {
        setOptions({ enableFirebaseSync: true });
      }
      const res = await testConnection();
      setFirebaseStatus({
        ok: res.reachable,
        msg: `Authenticated with Google · ${res.message}`,
      });
    } catch (e: any) {
      setFirebaseStatus({
        ok: false,
        msg: e?.message || 'Google Sign-In was cancelled or blocked by popup settings.',
      });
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
            transition={{ duration: prefersReducedMotion ? 0 : 0.16 }}
            className="absolute inset-0 bg-black/65 backdrop-blur-xs"
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-label="System Architecture and Connectivity Settings"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 16 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 16 }}
            transition={
              prefersReducedMotion
                ? { duration: 0.1 }
                : { type: 'spring', stiffness: 410, damping: 32, mass: 0.85 }
            }
            className="relative bg-zinc-900 border border-zinc-800 shadow-2xl rounded-xl w-full max-w-xl max-h-[90vh] overflow-hidden flex flex-col"
          >
            <div className="px-6 py-4 border-b border-zinc-800 flex justify-between items-center bg-zinc-950/70 shrink-0">
              <div>
                <h2 className="text-base font-bold text-zinc-100 flex items-center gap-2">
                  <ShieldCheck size={18} className="text-emerald-400" />
                  Architecture &amp; Storage Settings
                </h2>
                <p className="text-[11px] font-mono text-zinc-400 mt-0.5">
                  {auditReport?.residencyLabel || '100% Local-First · Zero Cloud Sync'} · Zero Google Drive Sync
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="text-zinc-500 hover:text-zinc-300 transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            <div className="flex border-b border-zinc-800 bg-zinc-900/40 shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('connectivity')}
                className={`px-4 py-2.5 text-xs font-mono tracking-wider transition-colors border-b-2 whitespace-nowrap ${
                  activeTab === 'connectivity'
                    ? 'border-emerald-500 text-emerald-400'
                    : 'border-transparent text-zinc-500 hover:text-zinc-300'
                }`}
              >
                STORAGE &amp; CLOUD SYNC
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('isolation')}
                className={`px-4 py-2.5 text-xs font-mono tracking-wider transition-colors border-b-2 whitespace-nowrap ${
                  activeTab === 'isolation'
                    ? 'border-cyan-400 text-cyan-300'
                    : 'border-transparent text-zinc-500 hover:text-zinc-300'
                }`}
              >
                LOCAL-FIRST AUDIT
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('general')}
                className={`px-4 py-2.5 text-xs font-mono tracking-wider transition-colors border-b-2 whitespace-nowrap ${
                  activeTab === 'general'
                    ? 'border-emerald-500 text-emerald-400'
                    : 'border-transparent text-zinc-500 hover:text-zinc-300'
                }`}
              >
                RUNTIME SAFEGUARDS
              </button>
            </div>

            <div className="p-6 space-y-5 overflow-y-auto text-xs">
              {/* Persistent Local-First Architecture Diagnostic Strip */}
              <div className="p-3.5 rounded-xl border border-emerald-500/30 bg-emerald-950/20 flex items-start gap-3">
                <Database size={16} className="text-emerald-400 mt-0.5 shrink-0" />
                <div className="space-y-1">
                  <div className="text-xs font-bold text-zinc-100">
                    Local-First Architecture Active (IndexedDB + LocalStorage)
                  </div>
                  <p className="text-[11px] text-zinc-300 leading-relaxed">
                    All profiles, trait matrices, and somatic entropy snapshots reside locally in your browser sandbox by default with zero cloud telemetry and zero Google Drive syncing.
                  </p>
                </div>
              </div>

              {activeTab === 'general' && (
                <div className="space-y-3">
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

              {activeTab === 'isolation' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-zinc-200">
                      Live Sandbox Isolation Verification
                    </span>
                    <button
                      type="button"
                      onClick={() => runLocalFirstArchitectureAudit().then(setAuditReport)}
                      className="px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-mono text-[11px] flex items-center gap-1 transition-colors"
                    >
                      <RefreshCw size={11} />
                      Re-Audit
                    </button>
                  </div>

                  <div className="space-y-2">
                    {(auditReport?.checks || []).map((chk) => (
                      <div
                        key={chk.id}
                        className="p-3 rounded-lg bg-zinc-950 border border-zinc-800 flex items-start gap-2.5"
                      >
                        <CheckCircle2
                          size={14}
                          className={`mt-0.5 shrink-0 ${
                            chk.passed ? 'text-emerald-400' : 'text-amber-400'
                          }`}
                        />
                        <div>
                          <div className="text-xs font-semibold text-zinc-100">{chk.label}</div>
                          <div className="text-[11px] text-zinc-400 mt-0.5 font-mono">
                            {chk.detail}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === 'connectivity' && (
                <div className="space-y-4">
                  {/* Opt-In Firebase Cloud Sync Card */}
                  <div className="p-4 rounded-xl border border-zinc-800 bg-zinc-950/60 space-y-3">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h3 className="text-xs font-bold text-zinc-100 flex items-center gap-1.5">
                          <Cloud size={14} className="text-cyan-400" />
                          Opt-In Firebase Firestore Vault Sync
                        </h3>
                        <p className="text-[11px] text-zinc-400 mt-0.5 leading-relaxed">
                          Disabled by default for air-gapped operation. Toggle on and sign in with Google to mirror schema-validated profiles and attested archives across devices.
                        </p>
                      </div>
                      <input
                        type="checkbox"
                        checked={Boolean(options.enableFirebaseSync)}
                        onChange={(e) => handleToggleFirebaseSync(e.target.checked)}
                        className="mt-1 h-4 w-4 rounded border-zinc-700 bg-zinc-900 accent-cyan-400 cursor-pointer"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-800/80">
                      {user ? (
                        <div className="flex items-center gap-2 text-[11px] font-mono text-emerald-300">
                          <CheckCircle2 size={13} className="text-emerald-400" />
                          <span>Signed in: {user.email || user.username}</span>
                        </div>
                      ) : (
                        <span className="text-[11px] font-mono text-zinc-400">
                          Not signed in (Local-only vault active)
                        </span>
                      )}

                      <div className="flex items-center gap-2">
                        {options.enableFirebaseSync && (
                          <button
                            type="button"
                            onClick={handleVerifyFirestoreEndpoint}
                            disabled={isTestingFirebase}
                            className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-[11px] font-mono text-zinc-200 flex items-center gap-1 transition-colors whitespace-nowrap"
                          >
                            <RefreshCw
                              size={11}
                              className={isTestingFirebase ? 'animate-spin' : ''}
                            />
                            <span>Verify Firestore</span>
                          </button>
                        )}

                        {user ? (
                          <button
                            type="button"
                            onClick={() => logout()}
                            className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-[11px] font-mono text-zinc-300 flex items-center gap-1.5 transition-colors whitespace-nowrap"
                          >
                            <LogOut size={12} />
                            <span>Sign Out</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={handleGoogleSignIn}
                            className="px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-[11px] font-mono font-bold text-cyan-300 flex items-center gap-1.5 transition-colors whitespace-nowrap"
                          >
                            <LogIn size={12} />
                            <span>Sign In with Google</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {firebaseStatus && (
                      <div
                        className={`p-2.5 rounded-lg border text-[11px] flex items-start gap-2 ${
                          firebaseStatus.ok
                            ? 'bg-emerald-950/30 border-emerald-500/30 text-emerald-300'
                            : 'bg-rose-950/30 border-rose-500/30 text-rose-300'
                        }`}
                      >
                        {firebaseStatus.ok ? (
                          <CheckCircle2 size={13} className="mt-0.5 shrink-0" />
                        ) : (
                          <AlertTriangle size={13} className="mt-0.5 shrink-0" />
                        )}
                        <span>{firebaseStatus.msg}</span>
                      </div>
                    )}
                  </div>

                  {/* Synthesis Engine Mode Card */}
                  <div className="flex items-start gap-3.5 p-4 rounded-xl border border-zinc-800 bg-zinc-950/60">
                    <div className="mt-0.5">
                      {options.isLocalMode ? (
                        <Zap size={20} className="text-amber-400" />
                      ) : (
                        <Cloud size={20} className="text-emerald-400" />
                      )}
                    </div>
                    <div className="flex-1">
                      <h3 className="text-xs font-bold text-zinc-100 mb-1">
                        {options.isLocalMode
                          ? 'Local Synthesis Engine (100% Air-Gapped Deterministic)'
                          : 'Cloud Synthesis Engine (Server-Proxied API)'}
                      </h3>
                      <p className="text-[11px] text-zinc-400 mb-3 leading-relaxed">
                        {options.isLocalMode
                          ? 'Profile compilation, universal skeleton generation, and multi-turn somatic simulation run completely offline in browser memory.'
                          : 'Synthesis requests route through the server-side /api/* proxy using server-managed credentials.'}
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setOptions({ isLocalMode: !options.isLocalMode })}
                          className={`text-xs px-3 py-1.5 rounded-lg font-mono font-bold transition-colors whitespace-nowrap ${
                            options.isLocalMode
                              ? 'bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 border border-emerald-500/30'
                              : 'bg-amber-500/20 text-amber-300 hover:bg-amber-500/30 border border-amber-500/30'
                          }`}
                        >
                          {options.isLocalMode ? 'Switch to Cloud Synthesis' : 'Switch to Local Air-Gapped Mode'}
                        </button>

                        <button
                          type="button"
                          onClick={handleTestConnectivity}
                          disabled={isTesting}
                          className="px-3 py-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 rounded-lg text-xs font-mono transition-colors disabled:opacity-50 flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <RefreshCw size={12} className={isTesting ? 'animate-spin' : ''} />
                          <span>{isTesting ? 'Testing Proxy…' : 'Test Server Proxy'}</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {testResult && (
                    <div
                      className={`p-3 rounded-lg border text-xs flex items-start gap-2 ${
                        testResult.success
                          ? 'bg-emerald-950/30 border-emerald-900/50 text-emerald-400'
                          : 'bg-red-950/30 border-red-900/50 text-red-400'
                      }`}
                    >
                      {testResult.success ? (
                        <CheckCircle2 size={14} className="mt-0.5 shrink-0" />
                      ) : (
                        <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                      )}
                      <span>{testResult.message}</span>
                    </div>
                  )}

                  <div className="p-3 rounded-lg border border-zinc-800 bg-zinc-950/40 text-[11px] text-zinc-400 space-y-1">
                    <div className="flex items-center gap-2 font-mono text-zinc-200 font-semibold">
                      <Key size={12} className="text-emerald-400" />
                      Server-Managed Credentials
                    </div>
                    <p className="leading-relaxed">
                      Optional server-proxied synthesis uses <code className="font-mono text-zinc-300">GEMINI_API_KEY</code> exclusively on the backend so API secrets are never stored in browser storage.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
