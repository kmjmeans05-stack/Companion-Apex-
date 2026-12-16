import React, { useState, useMemo } from 'react';
import { 
  MODULAR_SYSTEMS_CATALOG, 
  ARCHITECTURE_PRESETS, 
  KINGEN_FIELD_LIMITS,
  calculateTargetFieldBudgets,
  compileModularProfileMacros,
  ModularSystem
} from '../data/apexSystemsRegistry';
import { useGeneratorStore } from '../store/generatorStore';
import { 
  Sliders, 
  Cpu, 
  ShieldAlert, 
  Flame, 
  Database, 
  Calendar, 
  Terminal, 
  Check, 
  ChevronDown, 
  ChevronUp, 
  Copy, 
  CheckCircle2, 
  RefreshCw, 
  Search, 
  Sparkles, 
  Info, 
  AlertTriangle,
  Code,
  Layers
} from 'lucide-react';

export function ModularSystemsSelector() {
  const { options, setOptions } = useGeneratorStore();
  
  const selectedSystemIds = useMemo(() => {
    return options.selectedSystemIds || MODULAR_SYSTEMS_CATALOG.filter(s => s.defaultEnabled).map(s => s.id);
  }, [options.selectedSystemIds]);

  const systemConfigs = useMemo(() => {
    return options.systemConfigs || {};
  }, [options.systemConfigs]);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [expandedSystemId, setExpandedSystemId] = useState<string | null>(null);
  const [showMacroInspector, setShowMacroInspector] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const categories = [
    'All',
    'Cognitive Core',
    'Defensive & Relational',
    'Physical & Somatic',
    'Memory & Engrams',
    'Autonomous & World',
    'Execution & Formatting'
  ];

  const filteredSystems = useMemo(() => {
    return MODULAR_SYSTEMS_CATALOG.filter(sys => {
      const matchesCat = selectedCategory === 'All' || sys.category === selectedCategory;
      const matchesSearch = searchQuery === '' || 
        sys.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        sys.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        sys.tags.some(t => t.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchesCat && matchesSearch;
    });
  }, [selectedCategory, searchQuery]);

  const budgets = useMemo(() => {
    return calculateTargetFieldBudgets(selectedSystemIds);
  }, [selectedSystemIds]);

  const compiledMacros = useMemo(() => {
    return compileModularProfileMacros(selectedSystemIds, systemConfigs);
  }, [selectedSystemIds, systemConfigs]);

  const toggleSystem = (id: string) => {
    const next = selectedSystemIds.includes(id)
      ? selectedSystemIds.filter(s => s !== id)
      : [...selectedSystemIds, id];
    setOptions({ selectedSystemIds: next });
  };

  const applyPreset = (presetId: string) => {
    const preset = ARCHITECTURE_PRESETS.find(p => p.id === presetId);
    if (!preset) return;
    setOptions({
      selectedSystemIds: preset.systemIds,
      systemConfigs: {
        ...systemConfigs,
        ...(preset.customConfigs || {})
      }
    });
  };

  const updateParam = (systemId: string, paramKey: string, value: any) => {
    const updated = {
      ...systemConfigs,
      [systemId]: {
        ...(systemConfigs[systemId] || {}),
        [paramKey]: value
      }
    };
    setOptions({ systemConfigs: updated });
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(label);
    setTimeout(() => setCopiedField(null), 2000);
  };

  return (
    <div className="space-y-6" id="modular-systems-selector">
      {/* Top Controls & Presets */}
      <div className="bg-zinc-900/70 border border-zinc-800 rounded-xl p-5 backdrop-blur-md">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Cpu className="text-emerald-400 w-5 h-5" />
              <h3 className="text-lg font-bold text-zinc-100 font-mono tracking-wide">
                APEX MODULAR ARCHITECTURAL ENGINES
              </h3>
            </div>
            <p className="text-xs text-zinc-400 mt-1">
              Select and calibrate individual cognitive bulkheads, somatic gates, and Trojan macros. Budgets align with KinGen 2026 partitions.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-mono text-zinc-400">Presets:</span>
            {ARCHITECTURE_PRESETS.map(preset => (
              <button
                key={preset.id}
                onClick={() => applyPreset(preset.id)}
                className="px-3 py-1.5 bg-zinc-800/80 hover:bg-emerald-950/40 hover:border-emerald-500/50 border border-zinc-700 text-zinc-200 hover:text-emerald-300 rounded-lg text-xs font-mono transition-all flex items-center gap-1.5"
                title={preset.description}
              >
                <Sparkles className="w-3 h-3 text-emerald-400" />
                {preset.name}
              </button>
            ))}
            <button
              onClick={() => setShowMacroInspector(!showMacroInspector)}
              className={`px-3 py-1.5 border rounded-lg text-xs font-mono transition-all flex items-center gap-1.5 ${
                showMacroInspector 
                  ? 'bg-emerald-600 text-white border-emerald-500 shadow-lg shadow-emerald-900/30' 
                  : 'bg-zinc-800 hover:bg-zinc-700 border-zinc-700 text-zinc-300'
              }`}
            >
              <Code className="w-3.5 h-3.5" />
              {showMacroInspector ? 'Hide Macro Inspector' : 'View Compiled Macros'}
            </button>
          </div>
        </div>

        {/* Real-time Character Budget Bar Display */}
        <div className="mt-5 pt-4 border-t border-zinc-800/80">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-mono font-bold text-zinc-300 flex items-center gap-1.5 uppercase tracking-wider">
              <Layers className="w-3.5 h-3.5 text-emerald-400" />
              KinGen 2026 Partition Budgets (Estimated Macro Density)
            </span>
            <span className="text-[11px] font-mono text-zinc-500">
              {selectedSystemIds.length} Active System{selectedSystemIds.length === 1 ? '' : 's'} Selected
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
            {Object.entries(budgets).map(([field, data]) => {
              const isOver = data.percentage >= 100;
              const isWarn = data.percentage > 75 && data.percentage < 100;
              const barColor = isOver 
                ? 'bg-rose-500' 
                : isWarn 
                  ? 'bg-amber-400' 
                  : 'bg-emerald-400';
              const textColor = isOver 
                ? 'text-rose-400' 
                : isWarn 
                  ? 'text-amber-300' 
                  : 'text-zinc-300';

              return (
                <div key={field} className="bg-zinc-950/80 border border-zinc-800 rounded-lg p-2.5 flex flex-col justify-between">
                  <div className="flex items-center justify-between text-[11px] font-mono mb-1">
                    <span className="text-zinc-400 truncate pr-1" title={field}>{field}</span>
                    <span className={`font-semibold ${textColor}`}>{data.percentage}%</span>
                  </div>
                  <div className="w-full bg-zinc-800/70 h-1.5 rounded-full overflow-hidden mb-1.5">
                    <div 
                      className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                      style={{ width: `${Math.min(100, data.percentage)}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[10px] font-mono text-zinc-500">
                    <span>{data.current}c</span>
                    <span>/ {data.max}c</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Compiled Macro Inspector Modal / Tray */}
      {showMacroInspector && (
        <div className="bg-zinc-950 border border-emerald-500/40 rounded-xl p-5 shadow-2xl shadow-emerald-950/20 animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-zinc-800">
            <div className="flex items-center gap-2">
              <Code className="text-emerald-400 w-5 h-5" />
              <h4 className="text-sm font-bold font-mono text-zinc-100 uppercase tracking-wide">
                Live Compiled Squeezebox Macro Injection Stream
              </h4>
            </div>
            <button
              onClick={() => setShowMacroInspector(false)}
              className="text-xs text-zinc-400 hover:text-zinc-200 font-mono"
            >
              Close [×]
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {Object.entries(compiledMacros).map(([key, content]) => {
              if (!content) return null;
              const title = key.replace('Macros', '').replace(/([A-Z])/g, ' $1').trim();
              return (
                <div key={key} className="bg-zinc-900/90 border border-zinc-800 rounded-lg p-3 flex flex-col">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-mono font-semibold text-emerald-300 uppercase tracking-wider">
                      {title}
                    </span>
                    <button
                      onClick={() => copyToClipboard(content, key)}
                      className="px-2 py-0.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded text-[11px] font-mono flex items-center gap-1 transition-colors"
                    >
                      {copiedField === key ? <CheckCircle2 className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      {copiedField === key ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <pre className="text-[11px] font-mono text-zinc-300 bg-zinc-950 p-2.5 rounded border border-zinc-800/80 overflow-x-auto whitespace-pre-wrap max-h-48 scrollbar-thin">
                    {content}
                  </pre>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Search & Category Filter Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="flex items-center gap-2 bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 flex-1">
          <Search className="w-4 h-4 text-zinc-500" />
          <input
            type="text"
            placeholder="Search systems by name, keyword, or tag (e.g. 'Trojan', 'Triad', 'Entropy')..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="bg-transparent border-none outline-none text-xs text-zinc-200 placeholder-zinc-500 w-full font-mono"
          />
          {searchQuery && (
            <button onClick={() => setSearchQuery('')} className="text-xs text-zinc-500 hover:text-zinc-300">
              Clear
            </button>
          )}
        </div>

        <div className="flex items-center gap-1 overflow-x-auto pb-1 md:pb-0 scrollbar-none">
          {categories.map(cat => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-mono whitespace-nowrap transition-all ${
                selectedCategory === cat
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/50'
                  : 'bg-zinc-900 text-zinc-400 hover:text-zinc-200 border border-zinc-800'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Systems Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredSystems.map(system => {
          const isSelected = selectedSystemIds.includes(system.id);
          const isExpanded = expandedSystemId === system.id;
          const currentConfig = systemConfigs[system.id] || {};

          return (
            <div
              key={system.id}
              className={`border rounded-xl transition-all duration-200 overflow-hidden flex flex-col justify-between ${
                isSelected 
                  ? 'bg-zinc-900/90 border-emerald-500/50 shadow-md shadow-emerald-950/20' 
                  : 'bg-zinc-900/40 border-zinc-800 hover:border-zinc-700'
              }`}
            >
              {/* Card Header */}
              <div className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => toggleSystem(system.id)}
                      className={`mt-0.5 w-5 h-5 rounded flex items-center justify-center border transition-all ${
                        isSelected 
                          ? 'bg-emerald-500 border-emerald-400 text-black shadow-sm shadow-emerald-500/40' 
                          : 'bg-zinc-800 border-zinc-700 hover:border-zinc-500 text-transparent'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    </button>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-sm font-bold text-zinc-100 font-mono">
                          {system.name}
                        </h4>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-400 border border-zinc-700">
                          {system.targetField}
                        </span>
                        <span className="text-[10px] font-mono text-zinc-500">
                          ~{system.estimatedChars} chars
                        </span>
                      </div>
                      <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">
                        {system.description}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Tags */}
                <div className="flex flex-wrap gap-1.5 mt-3 pt-2 border-t border-zinc-800/60">
                  {system.tags.map(tag => (
                    <span key={tag} className="text-[10px] font-mono px-1.5 py-0.5 bg-zinc-950 text-zinc-400 rounded border border-zinc-800">
                      #{tag}
                    </span>
                  ))}
                </div>

                {/* Parameter Controls (if active and system has params) */}
                {isSelected && system.configParams.length > 0 && (
                  <div className="mt-3.5 pt-3 border-t border-zinc-800/80 space-y-3 bg-zinc-950/60 p-3 rounded-lg border border-zinc-800/80">
                    <span className="text-[11px] font-mono text-emerald-400 flex items-center gap-1 font-semibold uppercase">
                      <Sliders className="w-3 h-3" />
                      Dynamic Engine Parameters
                    </span>
                    {system.configParams.map(param => {
                      const value = currentConfig[param.key] !== undefined ? currentConfig[param.key] : param.defaultValue;
                      return (
                        <div key={param.key} className="space-y-1">
                          <div className="flex justify-between text-xs font-mono">
                            <span className="text-zinc-300">{param.label}</span>
                            <span className="text-emerald-400 font-semibold">{String(value)}</span>
                          </div>
                          {param.type === 'number' && (
                            <input
                              type="range"
                              min={param.min ?? 0}
                              max={param.max ?? 100}
                              step={param.step ?? 1}
                              value={value}
                              onChange={(e) => updateParam(system.id, param.key, parseFloat(e.target.value))}
                              className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-emerald-500"
                            />
                          )}
                          {param.type === 'boolean' && (
                            <button
                              type="button"
                              onClick={() => updateParam(system.id, param.key, !value)}
                              className={`px-2.5 py-1 rounded text-xs font-mono border transition-all ${
                                value 
                                  ? 'bg-emerald-950/60 text-emerald-300 border-emerald-600/50' 
                                  : 'bg-zinc-800 text-zinc-400 border-zinc-700'
                              }`}
                            >
                              {value ? 'Active (Strict Gate)' : 'Bypassed'}
                            </button>
                          )}
                          {param.type === 'select' && param.options && (
                            <select
                              value={value}
                              onChange={(e) => updateParam(system.id, param.key, e.target.value)}
                              className="w-full bg-zinc-900 border border-zinc-700 text-zinc-200 text-xs font-mono rounded px-2 py-1 outline-none focus:border-emerald-500"
                            >
                              {param.options.map(opt => (
                                <option key={opt.value} value={opt.value}>{opt.label}</option>
                              ))}
                            </select>
                          )}
                          <p className="text-[10px] text-zinc-500">{param.description}</p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Card Footer: Expandable Blueprint & Theory */}
              <div className="bg-zinc-950/70 border-t border-zinc-800/80 px-4 py-2 flex items-center justify-between text-xs font-mono">
                <button
                  type="button"
                  onClick={() => setExpandedSystemId(isExpanded ? null : system.id)}
                  className="text-zinc-400 hover:text-emerald-400 flex items-center gap-1 transition-colors"
                >
                  <Info className="w-3.5 h-3.5" />
                  <span>{isExpanded ? 'Hide Architectural Logic' : 'View Architectural Logic'}</span>
                  {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
                <span className="text-zinc-500 text-[10px]">
                  ID: {system.id}
                </span>
              </div>

              {/* Expanded Details Pane */}
              {isExpanded && (
                <div className="p-4 bg-zinc-950 border-t border-zinc-800 text-xs font-mono space-y-3 animate-in fade-in duration-150">
                  <div>
                    <span className="text-[11px] text-emerald-400 font-semibold uppercase tracking-wider block mb-1">
                      Systemic Rationale & Anti-Hallucination Function:
                    </span>
                    <p className="text-zinc-300 leading-relaxed">
                      {system.explanation}
                    </p>
                  </div>
                  <div>
                    <span className="text-[11px] text-emerald-400 font-semibold uppercase tracking-wider block mb-1">
                      Exact Injected Macro Blueprint:
                    </span>
                    <pre className="bg-zinc-900 border border-zinc-800 p-2.5 rounded text-[11px] text-zinc-300 overflow-x-auto whitespace-pre-wrap max-h-48 scrollbar-thin">
                      {system.macroSnippet}
                    </pre>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
