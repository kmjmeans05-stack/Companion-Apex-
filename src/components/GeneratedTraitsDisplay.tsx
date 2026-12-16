import React, { useState, useMemo, useEffect } from 'react';
import { useProfile } from '../contexts/ProfileContext';
import { validateTraits } from '../services/traitGenerator';
import { Trait } from '../data/traits';
import { Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer, Tooltip } from 'recharts';
import { RefreshCw, Trash2, Dices, Lock, Unlock } from 'lucide-react';

export interface GeneratedTraitsDisplayProps {
  traits?: any[];
  includeTraits?: boolean;
  onToggleInclude?: () => void;
  lockedTraits?: Set<string>;
  onToggleLock?: (id: string) => void;
  onUpdate?: (t: any) => void;
  onDelete?: (id: string) => void;
  onClear?: () => void;
  onRandomize?: () => void;
  keepSeed?: boolean;
  onToggleKeepSeed?: () => void;
}

export const GeneratedTraitsDisplay: React.FC<GeneratedTraitsDisplayProps> = (props) => {
  const { profile, setTraits: setProfileTraits, traits: contextTraits } = useProfile();
   const generatedTraits = contextTraits.generatedTraits || [];
   const setGeneratedTraits = (newTraits: any) => setProfileTraits({ ...contextTraits, generatedTraits: newTraits });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<Trait>>({});
  const [removedFeedback, setRemovedFeedback] = useState<string[]>([]);

  const validation = useMemo(() => validateTraits(generatedTraits as any), [generatedTraits]);

  const radarData = useMemo(() => {
    const categories: Record<string, number> = {
      'Personality': 0, 'Quirk': 0, 'Flaw': 0, 'Skill': 0, 'Background': 0, 'Motivation': 0, 'Fear': 0
    };
    generatedTraits.forEach((t: any) => {
      if (t.category && categories[t.category] !== undefined) {
        categories[t.category] += (t.finalWeight || t.weight || 1);
      }
    });
    return Object.keys(categories).map(key => ({
      subject: key,
      Value: Math.min(100, categories[key] * 10) // Scale simply for visual output
    }));
  }, [generatedTraits]);

  const handleEditClick = (trait: Trait) => {
    setEditingId(trait.id);
    setEditForm(trait);
  };

  const handleSaveEdit = () => {
    if (editingId) {
      setGeneratedTraits(generatedTraits.map(t => t.id === editingId ? { ...t, ...editForm } as any : t));
      setEditingId(null);
    }
  };

  const handleRemove = (id: string) => {
    setGeneratedTraits(generatedTraits.filter(t => t.id !== id));
  };

  const handleResolveConflicts = () => {
    const validIds = new Set<string>();
    const toRemove = new Set<string>();
    const removedNames: string[] = [];

    for (const t of generatedTraits as any) {
      if (t.prerequisites && t.prerequisites.some((p: string) => !generatedTraits.some(existing => existing.id === p))) {
        toRemove.add(t.id);
        removedNames.push(t.name);
        continue;
      }
      let conflicts = false;
      if (t.mutuallyExclusive) {
        for (const exc of t.mutuallyExclusive) {
          if (validIds.has(exc)) {
            conflicts = true;
            break;
          }
        }
      }
      for (const existingId of validIds) {
        const existingT = generatedTraits.find(x => x.id === existingId) as any;
        if (existingT?.mutuallyExclusive?.includes(t.id)) {
          conflicts = true;
          break;
        }
      }
      if (conflicts) {
        toRemove.add(t.id);
        removedNames.push(t.name);
      } else {
        validIds.add(t.id);
      }
    }

    if (removedNames.length > 0) {
      setRemovedFeedback(removedNames);
      setTimeout(() => setRemovedFeedback([]), 5000);
    }
    setGeneratedTraits(generatedTraits.filter(t => !toRemove.has(t.id)));
  };

  if (!generatedTraits || generatedTraits.length === 0) return null;

  return (
    <div className="mt-8 p-6 bg-zinc-950 rounded-xl border border-zinc-800">
      <div className="flex justify-between items-center mb-6">
        <div className="flex items-center gap-4">
          <h2 className="text-xl font-bold text-zinc-100 tracking-tight">Personality Ecosystem</h2>
          <div className="flex items-center gap-2 bg-zinc-900 border border-zinc-800 rounded-lg p-1 px-3">
            <input 
              type="checkbox" 
              id="keepSeed"
              checked={props.keepSeed}
              onChange={props.onToggleKeepSeed}
              className="rounded border-zinc-700 bg-zinc-950 text-emerald-500 focus:ring-emerald-500/50"
            />
            <label htmlFor="keepSeed" className="text-[10px] font-mono text-zinc-500 uppercase cursor-pointer select-none">
              Keep Seed
            </label>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={props.onRandomize}
            className="flex items-center gap-2 px-4 py-2 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 border border-emerald-500/20 rounded-lg transition-all text-xs font-semibold uppercase tracking-wider"
            title="Regenerate Traits based on current settings"
          >
            <RefreshCw size={14} className={props.traits?.length ? "" : "animate-spin"} />
            Regenerate
          </button>
          <button
            onClick={props.onClear}
            className="flex items-center gap-2 px-4 py-2 bg-red-500/10 text-red-400 hover:bg-red-500/20 border border-red-500/20 rounded-lg transition-all text-xs font-semibold uppercase tracking-wider"
            title="Clear All Traits"
          >
            <Trash2 size={14} />
            Clear All
          </button>
          {generatedTraits.length > 0 && (
            <span className="text-xs bg-emerald-500/10 border border-emerald-500/20 px-3 py-1.5 rounded-full text-emerald-400 font-mono uppercase tracking-wider shadow-sm">
              {generatedTraits.length} Points Active
            </span>
          )}
        </div>
      </div>

      <div className="mb-8 w-full h-[240px] bg-black/40 rounded-xl border border-zinc-900 overflow-hidden relative">
        <div className="absolute top-3 left-3 text-[10px] font-mono text-zinc-500 uppercase tracking-widest z-10">Ecosystem Distribution</div>
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart cx="50%" cy="50%" outerRadius="70%" data={radarData}>
            <PolarGrid stroke="#27272a" />
            <PolarAngleAxis dataKey="subject" tick={{ fill: '#71717a', fontSize: 10, fontFamily: 'monospace' }} />
            <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
            <Radar name="Traits" dataKey="Value" stroke="#10b981" fill="#10b981" fillOpacity={0.2} />
            <Tooltip
              contentStyle={{ backgroundColor: '#18181b', border: '1px solid #27272a', borderRadius: '8px', fontSize: '12px' }}
              itemStyle={{ color: '#e4e4e7' }}
              formatter={(value: any, name: string) => [`${value} Impact`, name]}
            />
          </RadarChart>
        </ResponsiveContainer>
      </div>

      {removedFeedback.length > 0 && (
        <div className="mb-6 p-4 bg-emerald-950/40 border border-emerald-500/50 rounded-lg text-emerald-100 animate-in fade-in">
          <div className="font-semibold mb-1 flex items-center gap-2 text-sm">
            <span className="text-emerald-500">✓</span> Auto-Resolve Executed. Purged Nodes:
          </div>
          <p className="text-xs text-emerald-300 font-mono mt-2">{removedFeedback.join(' | ')}</p>
        </div>
      )}

      {!(validation as any).isValid && (
        <div className="mb-6 p-4 bg-red-950/40 border border-red-500/50 rounded-lg text-red-100 animate-pulse">
          <div className="flex justify-between items-start mb-3">
            <h3 className="font-semibold flex items-center gap-2 text-sm">
              <span className="text-red-500">⚠</span> Collision Matrix Alert:
            </h3>
            <button
              onClick={handleResolveConflicts}
              className="bg-red-600/80 hover:bg-red-500 text-white px-3 py-1.5 text-[10px] uppercase font-mono tracking-widest rounded transition-colors border border-red-400/50"
            >
              Resolve Collisions
            </button>
          </div>
          <ul className="list-disc pl-5 text-[11px] font-mono space-y-1.5 text-red-300/80">
            {(validation as any).errors.map((err: string, i: number) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {generatedTraits.map((t: any) => {
          const trait = t as Trait;
          const isErrorNode = (validation as any).conflictingIds?.includes(trait.id) || (validation as any).errors.some((e: string) => e.includes(trait.name));
          
          return (
            <div
              key={trait.id}
              className={`p-5 rounded-lg border transition-all relative group cursor-pointer ${
                isErrorNode
                  ? 'border-red-500/50 bg-red-950/20 shadow-[0_0_15px_rgba(239,68,68,0.05)]'
                  : 'border-zinc-800 bg-zinc-900/40 hover:border-emerald-500/40 hover:shadow-lg'
              }`}
              onClick={() => editingId !== trait.id && handleEditClick(trait)}
            >
              {editingId === trait.id ? (
                <div className="space-y-4" onClick={e => e.stopPropagation()}>
                  <div className="flex justify-between items-center border-b border-zinc-800 pb-2">
                    <h4 className="text-[10px] font-bold text-emerald-500 uppercase font-mono tracking-widest">Node Diagnostic Edit</h4>
                    <button onClick={() => setEditingId(null)} className="text-zinc-500 hover:text-zinc-300 transition-colors shrink-0 p-1">✕</button>
                  </div>
                  
                  <input 
                    className="w-full bg-black/50 border border-zinc-800 text-zinc-100 p-2.5 rounded text-sm focus:border-emerald-500 outline-none transition-colors" 
                    value={editForm.name || ''} 
                    onChange={e => setEditForm({...editForm, name: e.target.value})} 
                    placeholder="Psychological Descriptor" 
                  />
                  <textarea 
                    className="w-full h-24 bg-black/50 border border-zinc-800 text-zinc-100 p-2.5 rounded text-sm resize-none focus:border-emerald-500 outline-none transition-colors" 
                    value={editForm.description || ''} 
                    onChange={e => setEditForm({...editForm, description: e.target.value})} 
                    placeholder="Somatic logic matrix mapping..." 
                  />
                  
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-mono uppercase text-zinc-500">Base Weight:</span>
                    <input 
                      type="number" 
                      step="0.1" 
                      className="flex-1 bg-black/50 border border-zinc-800 text-zinc-100 p-2 rounded text-sm focus:border-emerald-500 outline-none transition-colors" 
                      value={editForm.weight || 0} 
                      onChange={e => setEditForm({...editForm, weight: parseFloat(e.target.value)})} 
                    />
                  </div>
                  
                  <div className="flex gap-2 pt-2 border-t border-zinc-800 mt-2">
                    <button onClick={handleSaveEdit} className="flex-1 bg-emerald-600/90 hover:bg-emerald-500 text-zinc-100 py-2 rounded text-[10px] font-mono tracking-widest uppercase transition-colors">Integrate Delta</button>
                    <button onClick={() => handleRemove(trait.id)} className="px-4 bg-red-950/40 hover:bg-red-900/60 text-red-500 hover:text-red-400 py-2 rounded text-[10px] font-mono tracking-widest uppercase transition-colors border border-red-900/50">Purge</button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex justify-between items-start mb-3 gap-4">
                    <div>
                      <h3 className="font-semibold text-zinc-100 group-hover:text-emerald-400 transition-colors text-sm">
                        {trait.name}
                      </h3>
                      <span className="text-[10px] text-zinc-600 font-mono tracking-wider">{trait.id}</span>
                    </div>
                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      <span className={`text-[9px] uppercase font-bold tracking-widest px-2 py-0.5 rounded-sm border ${
                        trait.rarity === 'Legendary' ? 'bg-amber-500/10 text-amber-500 border-amber-500/30' :
                        trait.rarity === 'Epic' ? 'bg-purple-500/10 text-purple-400 border-purple-500/30' :
                        trait.rarity === 'Rare' ? 'bg-blue-500/10 text-blue-400 border-blue-500/30' :
                        'bg-zinc-800 text-zinc-400 border-zinc-700'
                      }`}>
                        {trait.rarity}
                      </span>
                      {trait.finalWeight !== undefined && (
                        <span className="text-[9px] font-mono text-zinc-500 tracking-wider">
                          W: {trait.finalWeight.toFixed(3)}
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="text-[9px] font-bold text-emerald-500/80 mb-2 tracking-widest uppercase">{trait.category}</p>
                  <p className="text-xs text-zinc-400 leading-relaxed max-w-[90%]">{trait.description}</p>

                  {(trait.prerequisites || trait.mutuallyExclusive) && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      {trait.prerequisites?.map(p => (
                        <span key={p} className="text-[9px] font-mono bg-blue-500/10 text-blue-400 px-2 py-0.5 rounded border border-blue-500/20">REQ: {p}</span>
                      ))}
                      {trait.mutuallyExclusive?.map(m => (
                        <span key={m} className="text-[9px] font-mono bg-red-500/10 text-red-400 px-2 py-0.5 rounded border border-red-500/20">EXC: {m}</span>
                      ))}
                    </div>
                  )}

                  <div className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity">
                    <div className="w-6 h-6 flex items-center justify-center bg-black/50 border border-zinc-800 rounded text-zinc-500 hover:text-emerald-400 hover:border-emerald-500/50 transition-colors text-xs shadow-md">
                      ✎
                    </div>
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
