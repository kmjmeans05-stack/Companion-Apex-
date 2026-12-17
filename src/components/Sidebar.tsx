import { Cpu, FileText, MessageSquare, Settings2, Archive, LogIn, LogOut, User, Zap, Hash, Shield, BookOpen, RefreshCw, Layers, Database, Sparkles, Download, AlertTriangle } from 'lucide-react';
import { clsx } from 'clsx';
import { motion, useReducedMotion } from 'motion/react';
import { useAuth } from '../AuthContext';
import { useState, useMemo } from 'react';
import { AuthModal } from './AuthModal';
import { useGeneratorStore } from '../store/generatorStore';
import { useEvolutionStore } from '../store/evolutionStore';
import { useProfile } from '../contexts/ProfileContext';
import { run12ModuleSyncDiagnostics } from '../services/moduleSyncDiagnostics';
import { PreCommitInvariantService } from '../services/invariantVerifier';
import { HealthDashboard } from './HealthDashboard';
import { Tooltip } from './Tooltip';
import { triggerBlobDownload } from '../utils/fileDownloader';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  hysteresisLevel?: number;
}

export function Sidebar({ activeTab, setActiveTab, hysteresisLevel = 0 }: SidebarProps) {
  const { user, logout } = useAuth();
  const {
    options,
    rngOptions,
    schemaVersion,
    traitGateManifest,
    apiStats,
    rollbackRingBuffer,
    immutableEvolutionLog,
    syncStatus,
    syncHistory,
    setOptions,
    resetApexState,
  } = useGeneratorStore();
  const {
    activeMatrix,
    recessiveBuffer,
    varianceNoise,
    generation,
    _schemaVersion: evoSchemaVersion,
  } = useEvolutionStore();
  const { profile, traits, lastInvariantReport } = useProfile();

  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [zipExportState, setZipExportState] = useState<'idle' | 'exporting' | 'done' | 'error'>('idle');

  const handleExportProjectZip = async () => {
    if (zipExportState === 'exporting') return;
    setZipExportState('exporting');
    try {
      const response = await fetch('/api/export-project-zip');
      if (!response.ok) {
        throw new Error(`Export failed (${response.status})`);
      }
      const blob = await response.blob();
      triggerBlobDownload(blob, 'kingen-apex-forge-source.zip');
      setZipExportState('done');
      setTimeout(() => setZipExportState('idle'), 3000);
    } catch (err) {
      console.error('Source ZIP export failed:', err);
      setZipExportState('error');
      setTimeout(() => setZipExportState('idle'), 3500);
    }
  };

  const moduleSyncReport = useMemo(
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

  const syncedCount = moduleSyncReport.modules.filter((m) => m.status !== 'WARNING').length;
  const hiveIntegrity = moduleSyncReport.allConsistent
    ? `Stable (${syncedCount}/12 Modules · v${moduleSyncReport.schemaVersion})`
    : `Drift Alert (${syncedCount}/12 Modules · ${moduleSyncReport.issues.length} Flagged)`;

  const prefersReducedMotion = useReducedMotion();

  const liveThermo = useMemo(
    () => PreCommitInvariantService.computeThermodynamicStability(profile, 1),
    [profile, options.entropy, options.trust, options.engineMode, options.boundaryHardening]
  );

  const activeGeneratedTraitCount = Array.isArray(traits?.generatedTraits)
    ? traits.generatedTraits.length
    : 0;
  const centrifugeMutationCount = activeMatrix.length + recessiveBuffer.length;
  const totalMutationCount =
    centrifugeMutationCount > 0
      ? centrifugeMutationCount
      : immutableEvolutionLog.length > 0
        ? immutableEvolutionLog.length
        : activeGeneratedTraitCount;

  const currentSSmooth = lastInvariantReport?.sSmooth ?? liveThermo.sSmooth;
  const currentTriad = options.boundaryHardening
    ? liveThermo.triadNode
    : (lastInvariantReport?.triadNode ?? liveThermo.triadNode);
  const currentEntropy = options.entropy ?? 60;

  const isCriticalSomaticStress =
    hysteresisLevel > 70 || currentSSmooth < 0.35 || currentTriad === 'GUT' || currentEntropy >= 80;
  const isElevatedSomaticStress =
    !isCriticalSomaticStress &&
    (hysteresisLevel > 40 || currentSSmooth < 0.55 || currentEntropy >= 65);

  const tabs = [
    {
      id: 'generator',
      label: 'Generator',
      icon: Settings2,
      badgeText: activeGeneratedTraitCount > 0 ? `${activeGeneratedTraitCount}T` : null,
      badgeTone: 'text-emerald-400',
      badgeTitle: `${activeGeneratedTraitCount} active generated traits`,
    },
    {
      id: 'sino-locks',
      label: 'Sino-Lock Matrix',
      icon: Sparkles,
      badgeText: isCriticalSomaticStress
        ? 'GUT'
        : isElevatedSomaticStress
          ? `${Math.round(currentSSmooth * 100)}%`
          : null,
      badgeTone: isCriticalSomaticStress ? 'text-rose-400' : 'text-amber-400',
      badgeTitle: `Somatic stability S_smooth=${currentSSmooth.toFixed(2)} (${currentTriad})`,
      isAlert: isCriticalSomaticStress,
    },
    { id: 'al-matrix', label: 'A-L Logic Matrix', icon: Cpu },
    { id: 'numeric-rng', label: 'Numeric RNG', icon: Hash },
    { id: 'scenarios', label: 'Scenario Module', icon: Layers },
    {
      id: 'centrifuge',
      label: 'Trait Centrifuge',
      icon: Zap,
      badgeText: totalMutationCount > 0 ? `Δ${totalMutationCount}` : null,
      badgeTone: 'text-cyan-300',
      badgeTitle: `${totalMutationCount} active trait mutations (Gen #${generation})`,
    },
    { id: 'profile', label: 'Generated Profile', icon: FileText },
    {
      id: 'simulation',
      label: 'Interactive Simulation',
      icon: Zap,
      badgeText: isCriticalSomaticStress
        ? `${Math.max(Math.round(hysteresisLevel), currentEntropy)}%`
        : isElevatedSomaticStress
          ? `${Math.max(Math.round(hysteresisLevel), currentEntropy)}%`
          : null,
      badgeTone: isCriticalSomaticStress ? 'text-rose-400' : 'text-amber-400',
      badgeTitle: isCriticalSomaticStress
        ? `Real-time Somatic Stress Alert (Entropy ${currentEntropy}% · Hysteresis ${Math.round(hysteresisLevel)}%)`
        : `Elevated Somatic Load (Entropy ${currentEntropy}%)`,
      isAlert: isCriticalSomaticStress || isElevatedSomaticStress,
    },
    { id: 'saved', label: 'Saved Profiles', icon: Archive },
    { id: 'workspace-sync', label: 'Workspace Sync', icon: Database },
    { id: 'user-guide', label: 'User Guide', icon: BookOpen },
    { id: 'chatbot', label: 'Architect Chat', icon: MessageSquare },
  ];

  return (
    <aside className="w-64 border-r border-zinc-800 bg-zinc-900/50 flex flex-col">
      <div className="p-6 border-b border-zinc-800 flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
          <Cpu size={18} />
        </div>
        <div>
          <h1 className="font-mono text-sm font-semibold text-zinc-100 tracking-tight">KINGEN · APEX V20.4</h1>
          <p className="text-[10px] text-zinc-500 font-mono uppercase tracking-wider">Companion Engine</p>
        </div>
      </div>

      <nav className="flex-1 p-4 space-y-1 overflow-y-auto" aria-label="Workspace Navigation">
        <div className="px-3 pb-2 mb-1 border-b border-zinc-800/70 flex items-center justify-between text-[11px] font-mono tabular-nums text-zinc-400">
          <span title="Active trait mutations across Generator and Centrifuge">
            Mutations: <strong className="text-emerald-400">{totalMutationCount}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span
            className={
              isCriticalSomaticStress
                ? 'text-rose-400 font-semibold inline-flex items-center gap-1'
                : isElevatedSomaticStress
                  ? 'text-amber-400 inline-flex items-center gap-1'
                  : 'text-zinc-400'
            }
            title={`Real-time somatic stress monitor · Triad ${currentTriad} · S_smooth=${currentSSmooth.toFixed(2)}`}
          >
            {isCriticalSomaticStress && <AlertTriangle size={11} className="text-rose-400 shrink-0" />}
            Stress {Math.max(Math.round(hysteresisLevel), currentEntropy)}%
          </span>
        </div>

        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <motion.button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              whileHover={prefersReducedMotion ? undefined : { scale: 1.02 }}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 450, damping: 28 }}
              className={clsx(
                'w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer',
                isActive
                  ? 'bg-zinc-800/80 text-emerald-400 shadow-sm border border-zinc-700/50'
                  : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/50 border border-transparent'
              )}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon size={16} className={clsx('shrink-0', isActive ? 'text-emerald-400' : 'text-zinc-500')} />
                <span className="truncate whitespace-nowrap">{tab.label}</span>
              </span>

              {tab.badgeText && (
                <span
                  title={tab.badgeTitle}
                  className={clsx(
                    'shrink-0 inline-flex items-center gap-1 font-mono text-[10px] font-semibold tabular-nums whitespace-nowrap',
                    tab.badgeTone
                  )}
                >
                  {tab.isAlert && <AlertTriangle size={10} className="shrink-0" />}
                  {tab.badgeText}
                </span>
              )}
            </motion.button>
          );
        })}
      </nav>
      
      <div className="p-4 border-t border-zinc-800 space-y-3">
        {user ? (
          <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800">
            <div className="flex items-center gap-2">
              <User size={14} className="text-emerald-400" />
              <span className="text-xs font-mono text-zinc-300 truncate max-w-[100px]">{user.username}</span>
            </div>
            <button onClick={logout} className="text-zinc-500 hover:text-red-400 transition-colors">
              <LogOut size={14} />
            </button>
          </div>
        ) : (
          <button
            onClick={() => setIsAuthModalOpen(true)}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-zinc-800/50 hover:bg-zinc-800 border border-zinc-700/50 text-zinc-300 text-sm font-medium transition-all"
          >
            <LogIn size={16} />
            Login / Sign Up
          </button>
        )}
        
        {/* Mode Toggle */}
        <div className="px-3 py-3 rounded-lg bg-zinc-950 border border-zinc-800 flex flex-col gap-2 relative overflow-hidden">
          {options.isLocalMode && (
            <div className="absolute inset-0 bg-blue-500/5 animate-pulse border border-blue-500/20 rounded-lg pointer-events-none" />
          )}
          <span className="text-xs font-mono text-zinc-500 uppercase tracking-wider flex items-center justify-between">
            Generation Mode
          </span>
          <button
            onClick={() => setOptions({ isLocalMode: !options.isLocalMode })}
            className={`w-full flex items-center justify-between p-1.5 rounded-md text-xs font-medium transition-all ${options.isLocalMode ? 'bg-blue-500/10 text-blue-400 border border-blue-500/30' : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'}`}
          >
            <span>{options.isLocalMode ? 'Local RNG/Logic' : 'Cloud AI'}</span>
            <div className={`w-2 h-2 rounded-full ${options.isLocalMode ? 'bg-blue-400' : 'bg-emerald-500 animate-pulse'}`} />
          </button>
        </div>

        {/* Global Auto-Sync Settings Control */}
        <div className="px-3 py-3 rounded-lg bg-zinc-950 border border-zinc-800 flex flex-col gap-2">
          <span className="text-xs font-mono text-zinc-500 uppercase tracking-wider flex items-center justify-between">
            Hive Sync Engine
          </span>
          <button
            onClick={() => setOptions({ isAutoSyncActive: !options.isAutoSyncActive })}
            className={`w-full flex items-center justify-between p-1.5 rounded-md text-xs font-medium transition-all ${options.isAutoSyncActive ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30' : 'bg-zinc-800/40 text-zinc-500 border border-zinc-800/40 hover:text-zinc-300'}`}
          >
            <span className="flex items-center gap-1.5">
              <Tooltip
                align="left"
                content={
                  <div className="text-left font-sans space-y-1">
                    <div className="font-semibold text-zinc-100">Direct Hive Sync Trigger</div>
                    <p className="text-[11px] text-zinc-300 leading-snug">
                      Toggles continuous local IndexedDB delta batching (and opt-in Firestore mirroring when enabled in Settings).
                    </p>
                  </div>
                }
              >
                <RefreshCw size={12} className={options.isAutoSyncActive && !options.isLocalMode ? 'animate-spin' : ''} />
              </Tooltip>
              Auto-Sync
            </span>
            <div className={`w-2 h-2 rounded-full ${options.isAutoSyncActive ? 'bg-emerald-400 animate-ping' : 'bg-zinc-600'}`} />
          </button>
        </div>

        {/* Export Clean GitHub Source ZIP & Clear Apex State */}
        <div className="px-3 py-3 rounded-lg bg-zinc-950 border border-zinc-800 flex flex-col gap-2">
          <button
            onClick={handleExportProjectZip}
            disabled={zipExportState === 'exporting'}
            className="w-full flex items-center justify-center gap-1.5 px-3 py-2 bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-50 text-emerald-300 border border-emerald-500/40 rounded-md transition-all text-xs font-mono uppercase font-bold"
            title="Download clean GitHub-ready repository source archive (.zip)"
          >
            <Download size={13} />
            <span>
              {zipExportState === 'exporting'
                ? 'Packaging ZIP...'
                : zipExportState === 'done'
                ? 'Source ZIP Exported'
                : zipExportState === 'error'
                ? 'ZIP Export Failed'
                : 'Export Source (.ZIP)'}
            </span>
          </button>

          <button
            onClick={() => resetApexState()}
            className="w-full flex items-center justify-center gap-1.5 px-3 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-500 border border-red-500/30 rounded-md transition-all text-xs font-mono uppercase font-bold"
          >
            Clear / Reset Apex State
          </button>
        </div>

        <div className="px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 flex items-center gap-2">
          <div className={`w-2 h-2 rounded-full ${options.isLocalMode ? 'bg-blue-400' : 'bg-emerald-500 animate-pulse'}`} />
          <span className="text-xs font-mono text-zinc-500">{options.isLocalMode ? 'Offline Engine Active' : 'System Online'}</span>
        </div>

        {/* Hive Integrity Indicator */}
        <div className="px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 flex flex-col gap-1">
          <span className="text-[9px] font-mono text-zinc-600 uppercase tracking-wider flex items-center justify-between">
            Hive Integrity 
            <Shield size={10} className={hiveIntegrity.includes('Stable') ? 'text-emerald-500' : 'text-amber-500'} />
          </span>
          <span className={`text-[10px] font-mono ${hiveIntegrity.includes('Stable') ? 'text-emerald-400' : 'text-amber-400 animate-pulse'}`}>
            {hiveIntegrity}
          </span>
        </div>

        <HealthDashboard />
      </div>
      {isAuthModalOpen && <AuthModal onClose={() => setIsAuthModalOpen(false)} />}
    </aside>
  );
}
