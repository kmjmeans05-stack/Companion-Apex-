import { useState, useEffect } from 'react';
import { verifyIndexedDBIntegrity } from '../services/apexLocalEngine';
import { Shield, AlertCircle, CheckCircle2, RefreshCw, Database } from 'lucide-react';
import { get, set } from 'idb-keyval';

export function IntegrityMonitor() {
  const [flags, setFlags] = useState<any[]>([]);
  const [isChecking, setIsChecking] = useState(false);
  const [isRepairing, setIsRepairing] = useState(false);

  const runCheck = async () => {
    setIsChecking(true);
    try {
      const results = await verifyIndexedDBIntegrity();
      setFlags(results);
    } catch (e) {
      console.error(e);
    } finally {
      setIsChecking(false);
    }
  };

  useEffect(() => {
    runCheck();
  }, []);

  const handleRepairAll = async () => {
    setIsRepairing(true);
    try {
      const profiles = await get('apex_offline_saved_profiles') || [];
      if (!Array.isArray(profiles)) return;
      
      const repaired = profiles.map(p => {
        // Provide blank compliant placeholders for missing fields
        return {
          ...p,
          generatedTraits: p.generatedTraits || [],
          backstory: p.backstory || '[AUTO_REPAIRED_V20_BACKSTORY_PLACEHOLDER]',
          responseDirective: p.responseDirective || '[AUTO_REPAIRED_V20_DIRECTIVE_PLACEHOLDER]',
          additionalContext: p.additionalContext || '[AUTO_REPAIRED_V20_CONTEXT_PLACEHOLDER]'
        };
      });
      
      await set('apex_offline_saved_profiles', repaired);
      await runCheck(); // Verify repair
    } catch (error) {
      console.error("Repair failed", error);
    } finally {
      setIsRepairing(false);
    }
  };

  return (
    <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-6">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-lg font-semibold text-zinc-100 flex items-center gap-2">
          {flags.length === 0 ? <Shield className="text-emerald-400" /> : <AlertCircle className="text-amber-500" />}
          V20 Integrity Monitor
        </h3>
        <button
          onClick={runCheck}
          disabled={isChecking || isRepairing}
          className="p-2 rounded-lg text-zinc-400 hover:text-emerald-400 hover:bg-zinc-900 transition-all disabled:opacity-50"
          title="Re-run Check"
        >
          <RefreshCw size={16} className={isChecking ? "animate-spin" : ""} />
        </button>
      </div>

      <div className="space-y-4 max-h-[300px] overflow-y-auto mb-6 pr-2">
        {flags.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-8 text-center bg-zinc-900/50 rounded-lg border border-zinc-800/50">
            <CheckCircle2 size={32} className="text-emerald-500 mb-3" />
            <p className="text-zinc-300 font-medium">All Local Profiles Valid</p>
            <p className="text-zinc-500 text-sm mt-1">No metadata corruption detected.</p>
          </div>
        ) : (
          flags.map((flag, idx) => (
            <div key={idx} className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-4">
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-sm font-semibold text-amber-400 flex items-center gap-2">
                  <Database size={14} />
                  {flag.name || 'Unknown Profile'} (ID: {flag.id?.substring(0,8) || 'N/A'})
                </h4>
                <span className="text-[10px] font-mono font-bold px-2 py-1 bg-amber-500/20 text-amber-500 rounded text-uppercase">
                  Corrupted / Missing
                </span>
              </div>
              <p className="text-xs text-zinc-400 mt-2 font-mono break-words">
                Missing: {flag.missingFields?.join(', ')}
              </p>
            </div>
          ))
        )}
      </div>

      {flags.length > 0 && (
        <button
          onClick={handleRepairAll}
          disabled={isRepairing}
          className="w-full py-3 bg-emerald-500 hover:bg-emerald-600 text-zinc-950 font-bold rounded-lg transition-colors flex items-center justify-center gap-2 disabled:opacity-75"
        >
          {isRepairing ? <RefreshCw size={18} className="animate-spin" /> : <Shield size={18} />}
          {isRepairing ? 'Reconciling Metadata...' : 'Repair All Profiles'}
        </button>
      )}
    </div>
  );
}
