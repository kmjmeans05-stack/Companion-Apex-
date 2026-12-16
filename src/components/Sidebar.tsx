import { Cpu, FileText, MessageSquare, Settings2, Archive, LogIn, LogOut, User, Zap, Hash, Shield, BookOpen, RefreshCw, Layers, Database, Sparkles, Download } from 'lucide-react';
import { clsx } from 'clsx';
import { useAuth } from '../AuthContext';
import { useState, useMemo } from 'react';
import { AuthModal } from './AuthModal';
import { useGeneratorStore } from '../store/generatorStore';
import { useEvolutionStore } from '../store/evolutionStore';
import { useProfile } from '../contexts/ProfileContext';
import { run12ModuleSyncDiagnostics } from '../services/moduleSyncDiagnostics';
import { HealthDashboard } from './HealthDashboard';
import { triggerBlobDownload } from '../utils/fileDownloader';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export function Sidebar({ activeTab, setActiveTab }: SidebarProps) {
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

  const tabs = [
    { id: 'generator', label: 'Generator', icon: Settings2 },
    { id: 'sino-locks', label: 'Sino-Lock Matrix', icon: Sparkles },
    { id: 'al-matrix', label: 'A-L Logic Matrix', icon: Cpu },
    { id: 'numeric-rng', label: 'Numeric RNG', icon: Hash },
    { id: 'scenarios', label: 'Scenario Module', icon: Layers },
    { id: 'centrifuge', label: 'Trait Centrifuge', icon: Zap },
    { id: 'profile', label: 'Generated Profile', icon: FileText },
    { id: 'simulation', label: 'Interactive Simulation', icon: Zap },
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
      
      <nav className="flex-1 p-4 space-y-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={clsx(
                "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200",
                isActive 
                  ? "bg-zinc-800/80 text-emerald-400 shadow-sm border border-zinc-700/50" 
                  : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/50 border border-transparent"
              )}
            >
              <Icon size={16} className={isActive ? "text-emerald-400" : "text-zinc-500"} />
              {tab.label}
            </button>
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
              <RefreshCw size={12} className={options.isAutoSyncActive && !options.isLocalMode ? "animate-spin" : ""} />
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
