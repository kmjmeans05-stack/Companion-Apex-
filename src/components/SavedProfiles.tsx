import { useState, useEffect, useCallback, useRef } from 'react';
import { Trash2, Upload, User, Cloud, Download, RefreshCw, History, X, Save, ShieldCheck, Scissors, Database, CheckCircle2, Sparkles, AlertCircle } from 'lucide-react';
import { useAuth } from '../AuthContext';
import { encodeState, decodeState } from '../utils/compression';
import { IntegrityMonitor } from './IntegrityMonitor';
import { get, set, entries, clear } from 'idb-keyval';
import { SchemaAuditService } from '../services/schemaAuditService';
import { useGeneratorStore } from '../store/generatorStore';
import { ApexMemoryPruner, PruneStats } from '../services/apexMemoryPruner';
import { migrateToApexHive204 } from '../services/schemaMigration';
import { sanitizeExportFilename, triggerTextDownload } from '../utils/fileDownloader';
import { StateSnapshotTimeline } from './StateSnapshotTimeline';

interface SavedProfilesProps {
  setProfile: (profile: any) => void;
  setTraits: (traits: any) => void;
  setActiveTab: (tab: string) => void;
  setHistory: (history: any[]) => void;
  setCurrentIndex: (index: number) => void;
}

export function SavedProfiles({ setProfile, setTraits, setActiveTab, setHistory, setCurrentIndex }: SavedProfilesProps) {
  const [savedProfiles, setSavedProfiles] = useState<any[]>([]);
  const [selectedProfileVersions, setSelectedProfileVersions] = useState<any[] | null>(null);
  const [loadingVersions, setLoadingVersions] = useState(false);
  const [manifestStatus, setManifestStatus] = useState<string>('');
  const [internalTab, setInternalTab] = useState<'profiles' | 'generations' | 'snapshots' | 'synclog'>('profiles');
  const [isPruning, setIsPruning] = useState(false);
  const [pruneStats, setPruneStats] = useState<PruneStats | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { user, token } = useAuth();
  const { syncHistory, generationHistory } = useGeneratorStore();

  const fetchProfiles = useCallback(async () => {
    if (user && token) {
      try {
        const res = await fetch('/api/profiles', {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          setSavedProfiles(data.map((p: any) => ({
            id: p.id,
            date: p.created_at,
            traits: p.data.traits,
            profile: p.data.profile,
            isCloud: true
          })));
          return;
        }
      } catch (err) {
        console.error("Failed to fetch cloud profiles", err);
      }
    }
    
    // Fallback to local storage
    const data = localStorage.getItem('apex_saved_profiles');
    if (data) {
      try {
        setSavedProfiles(decodeState(data) || []);
      } catch (e) {
        console.error("Failed to parse saved profiles", e);
      }
    } else {
      setSavedProfiles([]);
    }
  }, [user, token]);

  useEffect(() => {
    fetchProfiles();
  }, [fetchProfiles]);

  const loadProfile = (item: any) => {
    setProfile(item.profile);
    setTraits(item.traits);
    if (item.history && item.history.length > 0) {
      setHistory(item.history);
      setCurrentIndex(item.currentIndex !== undefined ? item.currentIndex : item.history.length - 1);
    } else {
      setHistory([item.profile]);
      setCurrentIndex(0);
    }
    setActiveTab('profile');
  };

  const deleteProfile = async (id: string, isCloud?: boolean) => {
    if (isCloud && user && token) {
      try {
        const res = await fetch(`/api/profiles/${id}`, {
          method: 'DELETE',
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
          const newSaved = savedProfiles.filter(s => s.id !== id);
          setSavedProfiles(newSaved);
        }
      } catch (err) {
        console.error("Failed to delete cloud profile", err);
      }
    } else {
      const newSaved = savedProfiles.filter(s => s.id !== id);
      setSavedProfiles(newSaved);
      localStorage.setItem('apex_saved_profiles', encodeState(newSaved));
    }
  };

  const fetchVersions = async (id: string) => {
    if (!user || !token) return;
    setLoadingVersions(true);
    try {
      const res = await fetch(`/api/profiles/${id}/versions`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setSelectedProfileVersions(data);
      }
    } catch (err) {
      console.error("Failed to fetch versions", err);
    } finally {
      setLoadingVersions(false);
    }
  };

  const loadVersion = (version: any) => {
    setProfile(version.data.profile);
    setTraits(version.data.traits);
    if (version.data.history && version.data.history.length > 0) {
      setHistory(version.data.history);
      setCurrentIndex(version.data.currentIndex !== undefined ? version.data.currentIndex : version.data.history.length - 1);
    } else {
      setHistory([version.data.profile]);
      setCurrentIndex(0);
    }
    setActiveTab('profile');
    setSelectedProfileVersions(null);
  };

  const exportSyncManifest = async () => {
    try {
      setManifestStatus('Generating Delta Manifest...');
      const allEntries = await entries();
      const manifest: Record<string, any> = {};
      for (const [key, val] of allEntries) {
        manifest[key as string] = val;
      }
      
      const payload = JSON.stringify(manifest);
      const hash = await SchemaAuditService.generateSHA256(payload);
      const crc32 = SchemaAuditService.generateCRC32(payload);
      
      const exportedObject = {
        version: "V20.3",
        timestamp: new Date().toISOString(),
        sha256_checksum: hash,
        crc32_checksum: crc32,
        payload: manifest
      };

      triggerTextDownload(
        JSON.stringify(exportedObject, null, 2),
        `Apex_Forge_Manifest_${crc32}.json`,
        'application/json;charset=utf-8'
      );
      setManifestStatus('Manifest exported successfully.');
      setTimeout(() => setManifestStatus(''), 3000);
    } catch (e) {
      console.error(e);
      setManifestStatus('Failed to generate Sync Manifest.');
    }
  };

  const importSyncManifest = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      setManifestStatus('Validating manifest...');
      const text = await file.text();
      const parsed = JSON.parse(text);

      if (!parsed.payload || !parsed.sha256_checksum) {
        setManifestStatus('Invalid manifest file.');
        return;
      }

      const payloadString = JSON.stringify(parsed.payload);
      const computedHash = await SchemaAuditService.generateSHA256(payloadString);

      if (computedHash !== parsed.sha256_checksum) {
        setManifestStatus('SECURITY ALERT: Checksum mismatch. Manifest corrupted.');
        return;
      }

      setManifestStatus('Checksum verified. Hydrating IndexedDB...');
      await clear();
      for (const key of Object.keys(parsed.payload)) {
        await set(key, parsed.payload[key]);
      }
      
      setManifestStatus('Hydration complete. Refresh required.');
      setTimeout(() => window.location.reload(), 1500);

    } catch (e) {
      console.error(e);
      setManifestStatus('Failed to import manifest.');
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleImportProfile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const content = e.target?.result as string;
        const importedData = JSON.parse(content);
        
        if (!importedData || typeof importedData !== 'object') {
          throw new Error("Invalid profile format");
        }

        const rawProfile = importedData.profile || importedData;
        const migration = migrateToApexHive204(rawProfile);
        const profileToLoad = migration.migratedProfile;
        const traitsToLoad = importedData.traits || {
          name: profileToLoad.name || importedData.name || importedData.char_name || 'Imported Profile',
          role: migration.sourceFormat
        };

        if (migration.wasMigrated) {
          useGeneratorStore.getState().addSyncHistory({
            type: 'LEGACY_SCHEMA_MIGRATION',
            status: 'SUCCESS',
            impacts: [
              {
                field: `Source (${migration.sourceFormat})`,
                before: migration.originalVersion,
                after: `Hive ${migration.targetVersion}`,
                evolutionaryImplication:
                  migration.mappedFields.length > 0
                    ? `Mapped fields: ${migration.mappedFields.slice(0, 4).join(', ')}`
                    : 'Normalized baseline defaults'
              }
            ]
          });
          setManifestStatus(
            `Migrated ${migration.sourceFormat} (${migration.originalVersion}) to Apex Hive ${migration.targetVersion}.`
          );
        }

        setProfile(profileToLoad);
        setTraits(traitsToLoad);
        setHistory([profileToLoad]);
        setCurrentIndex(0);
        setActiveTab('profile');
        
      } catch (err) {
        console.error("Failed to parse imported profile", err);
        setManifestStatus("Failed to import profile. Ensure the file is valid character JSON.");
      }
    };
    reader.readAsText(file);
    
    event.target.value = '';
  };

  const exportProfile = (item: any, format: 'json' | 'txt', includeChecksum: boolean = false) => {
    let content = '';
    let type = '';
    let extension = '';

    if (format === 'json') {
      const exportData: any = { profile: item.profile, traits: item.traits };
      if (includeChecksum) {
        const engineManifest = ["ICS", "DML", "TROJAN_CALENDAR", "CAL_INJECT", "PROACTIVE", "SUBSTR_HIJACK", "HYSTERESIS", "SENSORY_TUNNEL", "LING_DEGRADE", "VERIFICATION_ENGINE", "HIVE_SYNTHESIS_LAYER", "SOMATIC_ENTROPY_MANDATE", "NEURO_ADAPTIVE_OVERLAY", "MODULAR_MEMORY_ARCHITECTURE", "HIDDEN_ANCHOR_GATE", "IDENTITY_ANCHORING", "DELTA_TRACKING_PROTOCOL"];
        const hash = (JSON.stringify(exportData)).split('').reduce((a, b) => { a = ((a << 5) - a) + b.charCodeAt(0); return a & a }, 0);
        exportData["_portability"] = {
          level: "APEX FORGE LEVEL 20",
          engineManifest,
          checksum: Math.abs(hash).toString(16).toUpperCase(),
          reference: "Apex_Hive_Index.md / evolve_profile.py"
        };
      }
      content = JSON.stringify(exportData, null, 2);
      type = 'application/json';
      extension = 'json';
    } else {
      content = `Name: ${item.traits?.name || 'Unknown'}\nRole: ${item.traits?.role || 'No Role'}\n\n`;
      Object.entries(item.profile).forEach(([key, value]) => {
        const displayKey = typeof key === 'string' ? key.toUpperCase() : String(key);
        content += `--- ${displayKey} ---\n${value}\n\n`;
      });
      type = 'text/plain';
      extension = 'txt';
    }

    const safeBaseName = sanitizeExportFilename(item.traits?.name || 'profile');
    triggerTextDownload(content, `${safeBaseName}.${extension}`, `${type};charset=utf-8`);
  };

  const [mockHiveUpdates, setMockHiveUpdates] = useState<any | null>(null);

  const handleExecutePruner = async () => {
    setIsPruning(true);
    try {
      const stats = await ApexMemoryPruner.executeFullMemoryPrune();
      setPruneStats(stats);
      // Reload local profiles
      const local = localStorage.getItem('apex_saved_profiles');
      if (local) {
        setSavedProfiles(decodeState(local) || []);
      }
    } catch (e) {
      console.error('[ApexMemoryPruner] Error running prune:', e);
    } finally {
      setIsPruning(false);
    }
  };

  useEffect(() => {
    // Randomly spawn a mock conflict for demonstration of Delta Tracking Protocol
    if (savedProfiles.length > 0 && !mockHiveUpdates && Math.random() < 0.2) {
      setMockHiveUpdates({
        targetProfileId: savedProfiles[0].id,
        incomingData: {
          ...savedProfiles[0],
          profile: `[HIVE_DELTA_INJECT]\n${savedProfiles[0].profile}`
        },
        deltaImplication: 'High semantic drift observed in peer hive. Attempting memory chunk overwrite.'
      });
    }
  }, [savedProfiles]);

  const resolveConflict = (action: 'merge' | 'overwrite' | 'reject') => {
    if (!mockHiveUpdates) return;
    
    if (action === 'overwrite') {
      const updated = savedProfiles.map(p => p.id === mockHiveUpdates.targetProfileId ? mockHiveUpdates.incomingData : p);
      setSavedProfiles(updated);
      localStorage.setItem('apex_saved_profiles', encodeState(updated));
    }
    
    setMockHiveUpdates(null);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <IntegrityMonitor />

      <div className="flex flex-wrap border-b border-zinc-800">
        <button
          onClick={() => setInternalTab('profiles')}
          className={`px-5 py-3 font-mono text-xs sm:text-sm uppercase tracking-wider transition-colors whitespace-nowrap ${internalTab === 'profiles' ? 'border-b-2 border-emerald-500 text-emerald-400 font-bold' : 'text-zinc-500 hover:text-zinc-300'}`}
        >
          Saved Profiles
        </button>
        <button
          onClick={() => setInternalTab('generations')}
          className={`px-5 py-3 font-mono text-xs sm:text-sm uppercase tracking-wider transition-colors whitespace-nowrap ${internalTab === 'generations' ? 'border-b-2 border-amber-500 text-amber-400 font-bold' : 'text-zinc-500 hover:text-zinc-300'}`}
        >
          Generation History
        </button>
        <button
          onClick={() => setInternalTab('snapshots')}
          className={`px-5 py-3 font-mono text-xs sm:text-sm uppercase tracking-wider transition-colors whitespace-nowrap ${internalTab === 'snapshots' ? 'border-b-2 border-cyan-500 text-cyan-400 font-bold' : 'text-zinc-500 hover:text-zinc-300'}`}
        >
          Entropy Snapshots
        </button>
        <button
          onClick={() => setInternalTab('synclog')}
          className={`px-5 py-3 font-mono text-xs sm:text-sm uppercase tracking-wider transition-colors whitespace-nowrap ${internalTab === 'synclog' ? 'border-b-2 border-blue-500 text-blue-400 font-bold' : 'text-zinc-500 hover:text-zinc-300'}`}
        >
          Sync Log
        </button>
      </div>

      {mockHiveUpdates && internalTab === 'profiles' && (
        <div className="bg-red-950/20 border border-red-500/30 rounded-xl p-4 mb-6">
          <div className="flex items-center gap-2 mb-2">
            <RefreshCw size={16} className="text-red-400 animate-spin" />
            <h3 className="text-red-400 font-bold uppercase text-xs tracking-widest">DELTA TRACKING PROTOCOL: Sync Conflict Detected</h3>
          </div>
          <div className="bg-black/30 p-3 rounded font-mono text-[10px] text-zinc-300 mb-3 border border-red-900/30">
            <span className="text-red-300 font-bold mr-2">HIVE_IMPLICATION:</span>
            {mockHiveUpdates.deltaImplication}
          </div>
          <div className="flex gap-2 text-xs font-mono">
            <button onClick={() => resolveConflict('overwrite')} className="px-3 py-1.5 bg-red-500/20 text-red-300 border border-red-500/30 rounded hover:bg-red-500/30">Overwrite Local</button>
            <button onClick={() => resolveConflict('merge')} className="px-3 py-1.5 bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded hover:bg-amber-500/30">Manual Merge</button>
            <button onClick={() => resolveConflict('reject')} className="px-3 py-1.5 bg-zinc-800 text-zinc-400 border border-zinc-700 rounded hover:bg-zinc-700">Reject Hive Update</button>
          </div>
        </div>
      )}

      {internalTab === 'profiles' && (
      <div>
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-zinc-100 mb-2">Saved Profiles</h2>
            <p className="text-zinc-400 text-sm">Load or manage previously generated Apex V20 profiles.</p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            {manifestStatus && (
              <span className={`text-xs px-3 py-1 font-mono rounded ${manifestStatus.includes('ALERT') || manifestStatus.includes('Failed') ? 'bg-red-950/50 text-red-400 border border-red-900/50' : 'bg-emerald-950/50 text-emerald-400 border border-emerald-900/50'}`}>
                {manifestStatus}
              </span>
             )}
            <button
              onClick={exportSyncManifest}
              className="px-4 py-2 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-lg hover:bg-emerald-500/20 transition-all font-mono text-xs flex items-center justify-center gap-2"
              title="Export complete database structure with validation checks"
            >
              <Save size={14} /> Delta Sync Manifest
            </button>
            <input
              type="file"
              accept=".json"
              onChange={importSyncManifest}
              className="hidden"
              id="import-manifest"
              ref={fileInputRef}
            />
            <label
              htmlFor="import-manifest"
              className="cursor-pointer px-4 py-2 bg-zinc-800 text-zinc-300 border border-zinc-700/50 rounded-lg hover:bg-zinc-700 transition-all font-mono text-xs flex items-center justify-center gap-2"
              title="Import standard manifest to overwrite database"
            >
              <ShieldCheck size={14} /> Import Manifest
            </label>
           </div>
          <div className="flex gap-2">
          <input
            type="file"
            accept=".json"
            id="import-profile"
            className="hidden"
            onChange={handleImportProfile}
          />
          <label
            htmlFor="import-profile"
            className="flex items-center gap-2 px-4 py-2 rounded-lg border border-zinc-700 text-zinc-300 hover:bg-zinc-800 transition-all text-sm font-medium cursor-pointer"
          >
            <Upload size={16} />
            Import Profile
          </label>
          <button
            onClick={fetchProfiles}
            className="flex items-center gap-2 px-4 py-2 rounded-lg border border-zinc-700 text-zinc-300 hover:bg-zinc-800 transition-all text-sm font-medium"
          >
            <RefreshCw size={16} />
            Refresh Cloud Profiles
          </button>
        </div>
      </div>

      {/* Apex Hive Memory Pruner Panel */}
      <div className="mb-6 p-4 bg-zinc-950/70 border border-emerald-500/25 rounded-xl shadow-lg font-mono">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="p-2 bg-emerald-500/10 rounded-lg border border-emerald-500/30 text-emerald-400 mt-0.5">
              <Scissors size={18} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-xs font-bold text-zinc-200 uppercase tracking-wider">
                  Apex Memory Pruner (Hive Index Protocol)
                </h3>
                <span className="text-[9px] px-1.5 py-0.5 bg-emerald-950 text-emerald-300 border border-emerald-500/30 rounded font-bold">
                  AUTO-ENTROPY
                </span>
              </div>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                Automatically identifies and prunes low-entropy Drive Chunks and redundant history traces while preserving all core identity anchors.
              </p>
            </div>
          </div>

          <button
            onClick={handleExecutePruner}
            disabled={isPruning}
            className="px-4 py-2 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/40 rounded-lg text-xs font-mono font-bold flex items-center justify-center gap-2 transition-all shrink-0 disabled:opacity-50"
          >
            {isPruning ? <RefreshCw size={14} className="animate-spin text-emerald-400" /> : <Scissors size={14} />}
            <span>{isPruning ? 'Pruning Memory...' : 'Run Memory Prune'}</span>
          </button>
        </div>

        {pruneStats && (
          <div className="mt-3 pt-3 border-t border-zinc-800/80 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[10px]">
            <div className="p-2 bg-black/40 rounded border border-zinc-800">
              <span className="text-zinc-500 block">Profiles Scanned</span>
              <span className="text-zinc-200 font-bold">{pruneStats.scannedProfiles} items</span>
            </div>
            <div className="p-2 bg-black/40 rounded border border-zinc-800">
              <span className="text-zinc-500 block">Chunks Pruned</span>
              <span className="text-amber-400 font-bold">{pruneStats.driveChunksRemoved} chunks</span>
            </div>
            <div className="p-2 bg-black/40 rounded border border-zinc-800">
              <span className="text-zinc-500 block">Bytes Freed</span>
              <span className="text-emerald-400 font-bold">{(pruneStats.bytesFreed / 1024).toFixed(2)} KB</span>
            </div>
            <div className="p-2 bg-black/40 rounded border border-zinc-800">
              <span className="text-zinc-500 block">Protected Anchors</span>
              <span className="text-cyan-400 font-bold">{pruneStats.protectedAnchorsCount} anchors</span>
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {savedProfiles.map((item) => (
          <div key={item.id} className="bg-zinc-900/50 border border-zinc-800 rounded-xl p-6 flex flex-col">
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-zinc-800 flex items-center justify-center text-zinc-400">
                  <User size={20} />
                </div>
                <div>
                  <h3 className="font-semibold text-zinc-100 flex items-center gap-2">
                    {item.traits?.name || 'Unknown'}
                    {item.isCloud && <span title="Saved to Cloud"><Cloud size={14} className="text-emerald-400" /></span>}
                  </h3>
                  <p className="text-xs text-zinc-500 font-mono">{item.traits?.role || 'No Role'} • {item.traits?.mbti || 'N/A'}</p>
                </div>
              </div>
              <span className="text-[10px] text-zinc-600 font-mono">
                {new Date(item.date).toLocaleDateString()}
              </span>
            </div>
            
            <div className="flex-1 mb-6">
              <p className="text-sm text-zinc-400 line-clamp-3">
                {item.traits?.motivation || 'No motivation specified.'}
              </p>
            </div>

            <div className="flex items-center gap-2 mt-auto pt-4 border-t border-zinc-800/50">
              <button
                onClick={() => loadProfile(item)}
                className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-zinc-800 text-zinc-200 hover:bg-zinc-700 transition-all text-sm font-medium"
              >
                <Upload size={16} />
                Load
              </button>
              <button
                onClick={() => exportProfile(item, 'json')}
                className="px-3 py-2 rounded-lg border border-zinc-700 text-zinc-300 hover:bg-zinc-800 transition-all text-sm font-medium flex items-center gap-2"
                title="Export JSON"
              >
                <Download size={16} />
                JSON
              </button>
              <button
                onClick={() => exportProfile(item, 'json', true)}
                className="px-3 py-2 rounded-lg bg-indigo-500/10 text-indigo-400 hover:bg-indigo-500/20 border border-indigo-500/30 transition-all text-sm font-medium flex items-center gap-2"
                title="Export JSON with Checksum"
              >
                <Download size={16} />
                JSON (Checksum)
              </button>
              <button
                onClick={() => exportProfile(item, 'txt')}
                className="px-3 py-2 rounded-lg border border-zinc-700 text-zinc-300 hover:bg-zinc-800 transition-all text-sm font-medium flex items-center gap-2"
                title="Export TXT"
              >
                <Download size={16} />
                TXT
              </button>
              {item.isCloud && (
                <button
                  onClick={() => fetchVersions(item.id)}
                  className="px-3 py-2 rounded-lg border border-zinc-700 text-zinc-300 hover:bg-zinc-800 transition-all text-sm font-medium flex items-center gap-2"
                  title="View Versions"
                >
                  <History size={16} />
                  Versions
                </button>
              )}
              <button
                onClick={() => deleteProfile(item.id, item.isCloud)}
                className="px-3 py-2 rounded-lg border border-red-500/20 text-red-400 hover:bg-red-500/10 transition-all"
                title="Delete Profile"
              >
                <Trash2 size={16} />
              </button>
            </div>
          </div>
        ))}
      </div>

      {selectedProfileVersions && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-zinc-950 border border-zinc-800 rounded-xl w-full max-w-2xl max-h-[80vh] flex flex-col shadow-2xl">
            <div className="flex items-center justify-between p-6 border-b border-zinc-800">
              <h3 className="text-xl font-semibold text-zinc-100 flex items-center gap-2">
                <History size={20} className="text-emerald-400" />
                Profile Versions
              </h3>
              <button
                onClick={() => setSelectedProfileVersions(null)}
                className="p-2 rounded-lg hover:bg-zinc-800 text-zinc-400 hover:text-white transition-colors"
              >
                <X size={20} />
              </button>
            </div>
            <div className="p-6 overflow-y-auto flex-1">
              {loadingVersions ? (
                <div className="flex justify-center py-8">
                  <RefreshCw size={24} className="animate-spin text-emerald-400" />
                </div>
              ) : selectedProfileVersions.length === 0 ? (
                <p className="text-zinc-400 text-center py-8">No versions found.</p>
              ) : (
                <div className="space-y-4">
                  {selectedProfileVersions.map((v) => (
                    <div key={v.id} className="bg-zinc-900/50 border border-zinc-800 rounded-lg p-4 flex items-center justify-between">
                      <div>
                        <div className="font-semibold text-zinc-200">Version {v.version_number}</div>
                        <div className="text-xs text-zinc-500 font-mono mt-1">
                          {new Date(v.created_at).toLocaleString()}
                        </div>
                      </div>
                      <button
                        onClick={() => loadVersion(v)}
                        className="flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 transition-all text-sm font-medium"
                      >
                        <Upload size={16} />
                        Restore
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      </div>
      )}

      {internalTab === 'generations' && (
        <div className="space-y-4">
          <div className="mb-6 border-b border-zinc-800 pb-4">
            <h2 className="text-2xl font-semibold tracking-tight text-amber-400 mb-2 font-mono uppercase">Generation Archive</h2>
            <p className="text-zinc-400 text-sm">Review most recent generated profiles.</p>
          </div>
          {generationHistory.length === 0 ? (
            <div className="h-40 flex items-center justify-center text-zinc-500 font-mono text-xs border border-dashed border-zinc-800 rounded-lg">No generation history.</div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {generationHistory.map((gen) => (
                <div key={gen.id} className="bg-zinc-900/50 border border-zinc-800 rounded-lg p-4 flex items-center justify-between">
                  <div>
                     <h3 className="text-sm font-bold text-zinc-100 font-mono">{gen.traits?.name || 'Unknown Subject'}</h3>
                     <div className="text-xs text-zinc-500 font-mono mt-1">{new Date(gen.timestamp).toLocaleString()}</div>
                     <div className="text-[10px] text-zinc-600 font-mono mt-1 w-64 truncate">{gen.profile?.responseDirective || 'No base directive...'}</div>
                  </div>
                  <div className="flex flex-col gap-2">
                     <button
                       onClick={() => loadProfile({ profile: gen.profile, traits: gen.traits })}
                       className="px-4 py-2 border border-emerald-500/30 hover:bg-emerald-500/10 text-emerald-300 rounded font-mono text-[10px] uppercase font-bold transition-colors text-center w-full"
                     >
                       RELOAD STATE
                     </button>
                     <div className="flex gap-2">
                       <button
                         onClick={() => navigator.clipboard.writeText(JSON.stringify(gen, null, 2))}
                         className="px-2 py-1.5 border border-zinc-700 hover:bg-zinc-800 text-zinc-300 rounded font-mono text-[9px] transition-colors text-center w-full"
                       >
                         COPY JSON
                       </button>
                       <button
                         onClick={() => {
                           const txt = `Name: ${gen.traits?.name || 'Unknown'}\n\n` +
                             Object.entries(gen.profile || {}).map(([k,v]) => `[${k.toUpperCase()}]\n${v}`).join('\n\n');
                           navigator.clipboard.writeText(txt);
                         }}
                         className="px-2 py-1.5 border border-zinc-700 hover:bg-zinc-800 text-zinc-300 rounded font-mono text-[9px] transition-colors text-center w-full"
                       >
                         COPY TXT
                       </button>
                     </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {internalTab === 'synclog' && (
        <div className="space-y-4">
          <div className="mb-6 border-b border-zinc-800 pb-4">
            <h2 className="text-2xl font-semibold tracking-tight text-blue-400 mb-2 font-mono uppercase">Delta Sync Trace</h2>
            <p className="text-zinc-400 text-sm">Chronological events logged by the Apex Hive Index synchronizer.</p>
          </div>
          <div className="overflow-x-auto rounded-lg border border-zinc-800 bg-zinc-900/50">
             <table className="w-full text-left font-mono text-xs text-zinc-400">
                <thead className="bg-zinc-900 border-b border-zinc-800 text-zinc-300">
                   <tr>
                      <th className="p-3 font-semibold uppercase tracking-wider">Timestamp</th>
                      <th className="p-3 font-semibold uppercase tracking-wider">Operation</th>
                      <th className="p-3 font-semibold uppercase tracking-wider">Status</th>
                      <th className="p-3 font-semibold uppercase tracking-wider">Impacts</th>
                   </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/50">
                   {syncHistory.length === 0 && (
                     <tr>
                        <td colSpan={4} className="p-8 text-center text-zinc-600">No sync telemetry recorded.</td>
                     </tr>
                   )}
                   {syncHistory.map((log) => (
                      <tr key={log.id} className="hover:bg-zinc-800/30 transition-colors">
                         <td className="p-3 whitespace-nowrap">{log.timestamp}</td>
                         <td className="p-3 font-bold text-zinc-300">{log.type}</td>
                         <td className="p-3">
                           <span className={`px-2 py-1 rounded inline-block ${log.status === 'SUCCESS' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-amber-500/10 text-amber-500'}`}>{log.status}</span>
                         </td>
                         <td className="p-3">
                           {log.impacts && log.impacts.length > 0 ? (
                              <div className="space-y-1">
                                {log.impacts.map((imp, idx) => (
                                   <div key={idx} className="flex flex-col border border-zinc-800/50 p-1.5 rounded bg-zinc-950/50">
                                      <div className="text-[10px] text-blue-400 font-bold">{imp.field}</div>
                                      <div className="text-[9px] text-zinc-500 line-clamp-1">{String(imp.before)} -&gt; {String(imp.after)}</div>
                                   </div>
                                ))}
                              </div>
                           ) : <span className="text-zinc-600">None</span>}
                         </td>
                      </tr>
                   ))}
                </tbody>
             </table>
          </div>
        </div>
      )}

      {internalTab === 'snapshots' && (
        <StateSnapshotTimeline
          onRestoreProfile={(restoredProfile, restoredTraits) => {
            setProfile(restoredProfile);
            if (restoredTraits && Object.keys(restoredTraits).length > 0) {
              setTraits(restoredTraits);
            }
            setHistory([restoredProfile]);
            setCurrentIndex(0);
          }}
        />
      )}

    </div>
  );
}
