import { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { motion, AnimatePresence } from 'motion/react';
import { AlertTriangle, Save, X, Check, ArrowRightLeft, Database, HardDrive, Code2, Layers, CheckCircle2, GitCompare, MinusCircle, PlusCircle } from 'lucide-react';
import { SyncPipelineMatrix } from '../services/syncPipelineMatrix';

interface ConflictResolutionOverlayProps {
  localState: any;
  remoteState: any;
  onResolve: (mergedState: any) => void;
  onCancel: () => void;
}

// Utility to flatten an object into path keys
function flattenObject(ob: any, prefix = false): Record<string, any> {
  const toReturn: Record<string, any> = {};
  for (const i in ob) {
    if (!ob.hasOwnProperty(i)) continue;
    
    if ((typeof ob[i]) === 'object' && ob[i] !== null && !Array.isArray(ob[i])) {
      const flatObject = flattenObject(ob[i]);
      for (const x in flatObject) {
        if (!flatObject.hasOwnProperty(x)) continue;
        toReturn[(prefix ? prefix + '.' : '') + i + '.' + x] = flatObject[x];
      }
    } else {
      toReturn[(prefix ? prefix + '.' : '') + i] = ob[i];
    }
  }
  return toReturn;
}

// Utility to unflatten an object
function unflattenObject(ob: Record<string, any>): any {
  const result: any = {};
  for (const i in ob) {
    const keys = i.split('.');
    keys.reduce((acc, current, index) => {
      if (index === keys.length - 1) {
        acc[current] = ob[i];
      } else {
        acc[current] = acc[current] || (/^\d+$/.test(keys[index + 1]) ? [] : {});
      }
      return acc[current];
    }, result);
  }
  return result;
}

export function ConflictResolutionOverlay({ localState, remoteState, onResolve, onCancel }: ConflictResolutionOverlayProps) {
  const d3Container = useRef<HTMLDivElement>(null);
  const [viewMode, setViewMode] = useState<'granular' | 'diff' | 'raw_json'>('granular');
  const [isProcessing, setIsProcessing] = useState(false);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const flatLocal = flattenObject(localState || {});
  const flatRemote = flattenObject(remoteState || {});
  
  const allKeys = Array.from(new Set([...Object.keys(flatLocal), ...Object.keys(flatRemote)]));
  
  // Find only differing keys
  const differences = allKeys.filter(key => {
    return JSON.stringify(flatLocal[key]) !== JSON.stringify(flatRemote[key]);
  });

  const driftPercentage = allKeys.length > 0 ? Math.round((differences.length / allKeys.length) * 100) : 0;
  
  // Starting resolved state defaults to local
  const [resolvedFlatState, setResolvedFlatState] = useState<Record<string, any>>(() => {
    return { ...flatLocal };
  });

  useEffect(() => {
    if (!d3Container.current || differences.length === 0) return;
    const container = d3Container.current;
    container.innerHTML = ''; // Clear previous

    const width = container.clientWidth || 300;
    const height = Math.max(300, differences.length * 36 + 40);
    
    const svg = d3.select(container)
      .append('svg')
      .attr('width', width)
      .attr('height', height);

    const leftX = width * 0.2;
    const rightX = width * 0.8;
    const middleX = width * 0.5;

    // Headings
    svg.append('text').attr('x', leftX).attr('y', 20).attr('text-anchor', 'middle').text('Local (IDB)').attr('fill', '#ef4444').attr('font-size', '11px').attr('font-family', 'monospace');
    svg.append('text').attr('x', rightX).attr('y', 20).attr('text-anchor', 'middle').text('Remote (Cloud)').attr('fill', '#34d399').attr('font-size', '11px').attr('font-family', 'monospace');

    differences.forEach((key, i) => {
      const y = 48 + i * 36;
      
      // Links indicating divergence
      svg.append('path')
        .attr('d', `M${leftX},${y} C${middleX},${y} ${middleX},${y} ${rightX},${y}`)
        .attr('stroke', '#52525b')
        .attr('stroke-width', 1.5)
        .attr('stroke-dasharray', '3,3')
        .attr('opacity', 0.6)
        .attr('fill', 'none');

      // Local node
      svg.append('circle').attr('cx', leftX).attr('cy', y).attr('r', 4.5).attr('fill', '#ef4444');
      
      // Remote node
      svg.append('circle').attr('cx', rightX).attr('cy', y).attr('r', 4.5).attr('fill', '#10b981');

      // Center label
      const shortKey = key.length > 22 ? '...' + key.substring(key.length - 22) : key;
      svg.append('text')
        .attr('x', middleX)
        .attr('y', y - 6)
        .attr('text-anchor', 'middle')
        .text(shortKey)
        .attr('fill', '#e4e4e7')
        .attr('font-size', '9px')
        .attr('font-family', 'monospace');
    });

  }, [differences, flatLocal, flatRemote, viewMode]);

  const handleForceLocal = async () => {
    setIsProcessing(true);
    try {
      await SyncPipelineMatrix.forceLocalResolution();
      setActionSuccess('Force Local resolution committed successfully.');
      setTimeout(() => {
        onResolve(localState);
      }, 500);
    } catch (e: any) {
      console.error(e);
      setIsProcessing(false);
    }
  };

  const handleForceRemote = async () => {
    setIsProcessing(true);
    try {
      const res = await SyncPipelineMatrix.forceRemoteResolution();
      setActionSuccess('Force Remote resolution committed successfully.');
      setTimeout(() => {
        onResolve(res.profile || remoteState);
      }, 500);
    } catch (e: any) {
      console.error(e);
      setIsProcessing(false);
    }
  };

  const handleGranularMerge = async () => {
    setIsProcessing(true);
    try {
      const mergedFlat = { ...flatRemote, ...resolvedFlatState };
      for (const k in mergedFlat) {
        if (mergedFlat[k] === undefined) delete mergedFlat[k];
      }
      const unflattened = unflattenObject(mergedFlat);
      await SyncPipelineMatrix.resolveGranular(unflattened);
      setActionSuccess('Granular merge committed successfully.');
      setTimeout(() => {
        onResolve(unflattened);
      }, 500);
    } catch (e: any) {
      console.error(e);
      setIsProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-zinc-950/90 backdrop-blur-md">
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.96 }}
        className="bg-zinc-950 border border-emerald-500/40 rounded-xl max-w-5xl w-full max-h-[92vh] overflow-hidden flex flex-col shadow-2xl shadow-emerald-500/10"
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-zinc-800 bg-zinc-900/70">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-400">
              <AlertTriangle size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-zinc-100 font-mono tracking-tight">
                  MANUAL CONFLICT RESOLUTION MATRIX
                </h2>
                <span className="text-[10px] font-mono font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30 px-2 py-0.5 rounded">
                  {driftPercentage}% Drift ({differences.length} divergent keys)
                </span>
              </div>
              <p className="text-xs text-zinc-400 font-mono">
                Compare local IndexedDB state with remote Firestore consensus. Select individual fields or execute atomic override.
              </p>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <div className="flex bg-zinc-900 border border-zinc-800 rounded-lg p-0.5">
              <button
                onClick={() => setViewMode('granular')}
                className={`flex items-center gap-1.5 px-3 py-1 text-xs font-mono rounded transition-colors ${
                  viewMode === 'granular' ? 'bg-zinc-800 text-emerald-400 font-bold' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Layers size={12} /> Granular Selector
              </button>
              <button
                onClick={() => setViewMode('diff')}
                className={`flex items-center gap-1.5 px-3 py-1 text-xs font-mono rounded transition-colors ${
                  viewMode === 'diff' ? 'bg-zinc-800 text-emerald-400 font-bold' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <GitCompare size={12} /> Diff View
              </button>
              <button
                onClick={() => setViewMode('raw_json')}
                className={`flex items-center gap-1.5 px-3 py-1 text-xs font-mono rounded transition-colors ${
                  viewMode === 'raw_json' ? 'bg-zinc-800 text-emerald-400 font-bold' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Code2 size={12} /> Side-by-Side JSON
              </button>
            </div>
            <button onClick={onCancel} className="text-zinc-500 hover:text-zinc-300 p-1">
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Global Quick Action Override Bar */}
        <div className="bg-zinc-900/40 px-4 py-2.5 border-b border-zinc-800 flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2 text-xs font-mono text-zinc-400">
            <ArrowRightLeft size={14} className="text-emerald-400" />
            <span>Atomic Resolution Overrides:</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                const localEntropy = localState?.entropy ?? 50;
                const remoteEntropy = remoteState?.entropy ?? 50;
                if (localEntropy <= remoteEntropy) {
                  setResolvedFlatState({ ...flatLocal });
                  setActionSuccess(`Auto-Resolved: Local (${localEntropy}) ≤ Remote (${remoteEntropy})`);
                } else {
                  setResolvedFlatState({ ...flatRemote });
                  setActionSuccess(`Auto-Resolved: Remote (${remoteEntropy}) < Local (${localEntropy})`);
                }
              }}
              disabled={isProcessing}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-500/20 hover:bg-blue-500/30 text-blue-300 border border-blue-500/40 rounded-lg text-xs font-mono font-bold transition-all disabled:opacity-50"
            >
              <ArrowRightLeft size={13} /> Auto-Resolve by Entropy
            </button>
            <button
              onClick={handleForceLocal}
              disabled={isProcessing}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 rounded-lg text-xs font-mono font-bold transition-all disabled:opacity-50"
            >
              <HardDrive size={13} /> Force Local (Overwrite Remote)
            </button>
            <button
              onClick={handleForceRemote}
              disabled={isProcessing}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-red-500/20 hover:bg-red-500/30 text-red-300 border border-red-500/40 rounded-lg text-xs font-mono font-bold transition-all disabled:opacity-50"
            >
              <Database size={13} /> Force Remote (Overwrite Local)
            </button>
          </div>
        </div>

        {/* Main Content Area */}
        <div className="flex-1 overflow-y-auto p-4 flex flex-col lg:flex-row gap-4 bg-zinc-950/50 min-h-[400px]">
          {viewMode === 'granular' ? (
            <>
              {/* D3 Topology Column */}
              <div className="w-full lg:w-1/3 bg-zinc-900/40 rounded-lg border border-zinc-800 flex flex-col">
                <div className="p-3 border-b border-zinc-800 flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-zinc-300 font-mono">D3.js Delta Topology</h3>
                  <span className="text-[10px] text-zinc-500 font-mono">{differences.length} Nodes</span>
                </div>
                <div ref={d3Container} className="flex-1 overflow-y-auto w-full p-2"></div>
              </div>

              {/* Granular Field Selection Column */}
              <div className="flex-1 bg-zinc-900/40 rounded-lg border border-zinc-800 flex flex-col">
                <div className="p-3 border-b border-zinc-800 flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-zinc-300 font-mono">Field-Level Consensus Selector</h3>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setResolvedFlatState({ ...flatLocal })}
                      className="text-[10px] bg-red-500/20 text-red-400 hover:bg-red-500/30 px-2 py-1 rounded border border-red-500/30 font-mono font-medium"
                    >
                      Select All Local
                    </button>
                    <button
                      onClick={() => setResolvedFlatState({ ...flatRemote })}
                      className="text-[10px] bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30 px-2 py-1 rounded border border-emerald-500/30 font-mono font-medium"
                    >
                      Select All Remote
                    </button>
                  </div>
                </div>
                
                <div className="flex-1 overflow-y-auto p-3 space-y-2.5 max-h-[420px]">
                  {differences.map(key => {
                    const isLocalSelected = JSON.stringify(resolvedFlatState[key]) === JSON.stringify(flatLocal[key]);
                    
                    return (
                      <div key={key} className="p-3 rounded-lg border border-zinc-800 bg-zinc-900/60 flex flex-col gap-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-mono font-bold text-zinc-300 break-all">{key}</span>
                          <span className="text-[9px] font-mono text-zinc-500 uppercase">
                            Target Choice: <span className={isLocalSelected ? 'text-red-400' : 'text-emerald-400'}>{isLocalSelected ? 'LOCAL' : 'REMOTE'}</span>
                          </span>
                        </div>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mt-1">
                          {/* Local Choice Card */}
                          <button
                            onClick={() => setResolvedFlatState(prev => ({ ...prev, [key]: flatLocal[key] }))}
                            className={`p-2.5 rounded border text-left flex items-start gap-2 transition-all ${
                              isLocalSelected 
                                ? 'bg-red-500/10 border-red-500/50 text-red-300' 
                                : 'bg-zinc-950 border-zinc-800 text-zinc-500 hover:border-zinc-700'
                            }`}
                          >
                            <div className={`mt-0.5 rounded-full p-0.5 ${isLocalSelected ? 'bg-red-500/20 text-red-400' : 'bg-transparent text-transparent'}`}>
                              <Check size={12} />
                            </div>
                            <div className="flex-1 overflow-hidden">
                              <div className="text-[9px] text-red-500/80 mb-0.5 font-bold font-mono">LOCAL (INDEXEDDB)</div>
                              <div className="text-xs font-mono break-words whitespace-pre-wrap">
                                {flatLocal[key] !== undefined ? JSON.stringify(flatLocal[key], null, 2) : <span className="italic opacity-50">Empty / Undefined</span>}
                              </div>
                            </div>
                          </button>
                          
                          {/* Remote Choice Card */}
                          <button
                            onClick={() => setResolvedFlatState(prev => ({ ...prev, [key]: flatRemote[key] }))}
                            className={`p-2.5 rounded border text-left flex items-start gap-2 transition-all ${
                              !isLocalSelected 
                                ? 'bg-emerald-500/10 border-emerald-500/50 text-emerald-300' 
                                : 'bg-zinc-950 border-zinc-800 text-zinc-500 hover:border-zinc-700'
                            }`}
                          >
                            <div className={`mt-0.5 rounded-full p-0.5 ${!isLocalSelected ? 'bg-emerald-500/20 text-emerald-400' : 'bg-transparent text-transparent'}`}>
                              <Check size={12} />
                            </div>
                            <div className="flex-1 overflow-hidden">
                              <div className="text-[9px] text-emerald-500/80 mb-0.5 font-bold font-mono">REMOTE (FIRESTORE)</div>
                              <div className="text-xs font-mono break-words whitespace-pre-wrap">
                                {flatRemote[key] !== undefined ? JSON.stringify(flatRemote[key], null, 2) : <span className="italic opacity-50">Empty / Undefined</span>}
                              </div>
                            </div>
                          </button>
                        </div>
                      </div>
                    );
                  })}

                  {differences.length === 0 && (
                    <div className="h-40 flex flex-col items-center justify-center text-zinc-500 text-sm font-mono gap-2">
                      <CheckCircle2 size={24} className="text-emerald-400" />
                      <span>Zero structural divergence detected. Local and Remote states are identical.</span>
                    </div>
                  )}
                </div>
              </div>
            </>
          ) : viewMode === 'diff' ? (
            /* Visual Field-by-Field Unified Diff View */
            <div className="flex-1 bg-zinc-900/40 rounded-lg border border-zinc-800 flex flex-col overflow-hidden">
              <div className="p-3 bg-zinc-900 border-b border-zinc-800 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <GitCompare size={14} className="text-emerald-400" />
                  <h3 className="text-xs font-semibold text-zinc-300 font-mono">
                    Visual Field-Level Diff Inspector ({differences.length} Divergences)
                  </h3>
                </div>
                <div className="flex items-center gap-3 text-[10px] font-mono">
                  <span className="flex items-center gap-1 text-red-400">
                    <PlusCircle size={11} /> Local (IndexedDB)
                  </span>
                  <span className="flex items-center gap-1 text-emerald-400">
                    <MinusCircle size={11} /> Remote (Firestore)
                  </span>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3 max-h-[460px]">
                {differences.length === 0 ? (
                  <div className="h-40 flex flex-col items-center justify-center text-zinc-500 text-sm font-mono gap-2">
                    <CheckCircle2 size={24} className="text-emerald-400" />
                    <span>Zero discrepancies detected. State is synchronized.</span>
                  </div>
                ) : (
                  differences.map(key => {
                    const localVal = flatLocal[key];
                    const remoteVal = flatRemote[key];
                    const isLocalSelected = JSON.stringify(resolvedFlatState[key]) === JSON.stringify(localVal);

                    return (
                      <div key={key} className="rounded-lg border border-zinc-800 bg-zinc-950 overflow-hidden font-mono text-xs">
                        {/* Field header */}
                        <div className="px-3 py-2 bg-zinc-900/80 border-b border-zinc-800 flex items-center justify-between">
                          <span className="font-bold text-zinc-300 break-all">{key}</span>
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] text-zinc-500">Active Choice:</span>
                            <button
                              onClick={() => setResolvedFlatState(prev => ({ ...prev, [key]: isLocalSelected ? remoteVal : localVal }))}
                              className={`px-2 py-0.5 rounded text-[10px] font-bold border transition-colors ${
                                isLocalSelected
                                  ? 'bg-red-500/20 text-red-300 border-red-500/40'
                                  : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                              }`}
                            >
                              {isLocalSelected ? 'USE LOCAL' : 'USE REMOTE'}
                            </button>
                          </div>
                        </div>

                        {/* Diff lines */}
                        <div className="p-2.5 space-y-1.5 bg-black/40">
                          {/* Remote State line (minus) */}
                          <div className="flex items-start gap-2 p-2 rounded bg-emerald-950/20 border border-emerald-900/30 text-emerald-300">
                            <MinusCircle size={13} className="text-emerald-400 mt-0.5 shrink-0" />
                            <div className="flex-1 overflow-x-auto">
                              <span className="text-[9px] text-emerald-500/80 block font-bold">REMOTE (CURRENT CLOUD)</span>
                              <pre className="text-xs whitespace-pre-wrap break-words font-mono text-emerald-300/90">
                                {remoteVal !== undefined ? JSON.stringify(remoteVal, null, 2) : '<undefined / absent>'}
                              </pre>
                            </div>
                          </div>

                          {/* Local State line (plus) */}
                          <div className="flex items-start gap-2 p-2 rounded bg-red-950/20 border border-red-900/30 text-red-300">
                            <PlusCircle size={13} className="text-red-400 mt-0.5 shrink-0" />
                            <div className="flex-1 overflow-x-auto">
                              <span className="text-[9px] text-red-500/80 block font-bold">LOCAL (INDEXEDDB EDIT)</span>
                              <pre className="text-xs whitespace-pre-wrap break-words font-mono text-red-300/90">
                                {localVal !== undefined ? JSON.stringify(localVal, null, 2) : '<undefined / absent>'}
                              </pre>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          ) : (
            /* Side-by-Side Raw JSON View */
            <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-zinc-900/40 rounded-lg border border-red-500/30 flex flex-col overflow-hidden">
                <div className="p-3 bg-red-500/10 border-b border-red-500/20 flex items-center justify-between">
                  <span className="text-xs font-mono font-bold text-red-400 flex items-center gap-1.5">
                    <HardDrive size={14} /> LOCAL PROFILE (IndexedDB)
                  </span>
                  <span className="text-[10px] font-mono text-zinc-400">{JSON.stringify(localState || {}).length} bytes</span>
                </div>
                <pre className="flex-1 p-4 overflow-y-auto font-mono text-xs text-zinc-300 bg-zinc-950/80 whitespace-pre-wrap max-h-[420px]">
                  {JSON.stringify(localState, null, 2)}
                </pre>
              </div>

              <div className="bg-zinc-900/40 rounded-lg border border-emerald-500/30 flex flex-col overflow-hidden">
                <div className="p-3 bg-emerald-500/10 border-b border-emerald-500/20 flex items-center justify-between">
                  <span className="text-xs font-mono font-bold text-emerald-400 flex items-center gap-1.5">
                    <Database size={14} /> REMOTE PROFILE (Firestore)
                  </span>
                  <span className="text-[10px] font-mono text-zinc-400">{JSON.stringify(remoteState || {}).length} bytes</span>
                </div>
                <pre className="flex-1 p-4 overflow-y-auto font-mono text-xs text-zinc-300 bg-zinc-950/80 whitespace-pre-wrap max-h-[420px]">
                  {JSON.stringify(remoteState, null, 2)}
                </pre>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-zinc-800 flex items-center justify-between bg-zinc-900">
          <div className="text-xs font-mono text-zinc-400">
            {actionSuccess ? (
              <span className="text-emerald-400 flex items-center gap-1">
                <CheckCircle2 size={14} /> {actionSuccess}
              </span>
            ) : (
              <span>Ready for consensus resolution.</span>
            )}
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={onCancel}
              disabled={isProcessing}
              className="px-4 py-2 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 rounded-lg text-xs font-mono transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleGranularMerge}
              disabled={isProcessing || differences.length === 0}
              className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-mono font-bold flex items-center gap-2 transition-all shadow-lg shadow-emerald-500/20 disabled:opacity-50"
            >
              <Save size={14} /> Execute Granular Merge ({differences.length} Fields)
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
