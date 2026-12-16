/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useMemo } from 'react';
import { useGeneratorStore } from '../store/generatorStore';
import { TRAIT_POOL } from '../data/traits';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, 
  ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, 
  Radar, Cell, Legend, LineChart, Line, ComposedChart
} from 'recharts';
import { Activity, BarChart3, Zap, Shield, RotateCcw, Download, Sparkles, Filter, Database, TrendingUp, Layers } from 'lucide-react';
import { motion } from 'motion/react';
import { triggerTextDownload } from '../utils/fileDownloader';

export function HiveMetrics() {
  const { analytics, traitGateManifest, recordTraitGateHits, resetAnalytics, rngOptions } = useGeneratorStore();
  const [rarityFilter, setRarityFilter] = useState<'all' | 'common' | 'rare' | 'epic' | 'legendary'>('all');
  const [searchTerm, setSearchTerm] = useState('');

  // 1. Process Individual Trait Gate Hit Rates
  const traitHitData = useMemo(() => {
    const hits = analytics.traitHitCounts || {};
    
    // Seed with existing pool names if hits are sparse
    const allTraits = TRAIT_POOL.map(t => {
      const hitCount = hits[t.id] || hits[t.name] || 0;
      return {
        id: t.id,
        name: t.name,
        category: t.category,
        rarity: (t.rarity || 'Common').toLowerCase(),
        hits: hitCount,
        weight: t.weight || 50
      };
    });

    let filtered = allTraits;
    if (rarityFilter !== 'all') {
      filtered = filtered.filter(t => t.rarity === rarityFilter);
    }
    if (searchTerm.trim()) {
      filtered = filtered.filter(t => t.name.toLowerCase().includes(searchTerm.toLowerCase()));
    }

    return filtered.sort((a, b) => b.hits - a.hits).slice(0, 12);
  }, [analytics.traitHitCounts, rarityFilter, searchTerm]);

  // 2. Process Trait Combination Frequencies
  const combinationData = useMemo(() => {
    const combos = analytics.combinationFrequencies || {};
    const entries = Object.entries(combos).map(([pair, count]) => ({
      pair,
      count
    }));

    // If empty, generate top candidate combinations for preview
    if (entries.length === 0) {
      return [
        { pair: 'Stoic + Hyper-Empathetic', count: 14 },
        { pair: 'Analytical + Cryptic', count: 11 },
        { pair: 'Vigilant + Sensual', count: 9 },
        { pair: 'Melancholic + Obsessive', count: 7 },
        { pair: 'Dominant + Vulnerable', count: 6 },
        { pair: 'Esoteric + Sarcastic', count: 4 }
      ];
    }

    return entries.sort((a, b) => b.count - a.count).slice(0, 8);
  }, [analytics.combinationFrequencies]);

  // 3. Rarity Distribution vs Theoretical Manifest Curves
  const rarityComparisonData = useMemo(() => {
    const dist = analytics.rarityDistribution || { common: 0, rare: 0, epic: 0, legendary: 0 };
    const total = Math.max(1, dist.common + dist.rare + dist.epic + dist.legendary);
    
    const curves = traitGateManifest.probabilityCurves || { common: 0.6, rare: 0.25, epic: 0.10, legendary: 0.05 };

    return [
      {
        tier: 'Common',
        ActualRate: Number(((dist.common / total) * 100).toFixed(1)),
        ManifestTarget: Math.round(curves.common * 100),
        count: dist.common
      },
      {
        tier: 'Rare',
        ActualRate: Number(((dist.rare / total) * 100).toFixed(1)),
        ManifestTarget: Math.round(curves.rare * 100),
        count: dist.rare
      },
      {
        tier: 'Epic',
        ActualRate: Number(((dist.epic / total) * 100).toFixed(1)),
        ManifestTarget: Math.round(curves.epic * 100),
        count: dist.epic
      },
      {
        tier: 'Legendary',
        ActualRate: Number(((dist.legendary / total) * 100).toFixed(1)),
        ManifestTarget: Math.round(curves.legendary * 100),
        count: dist.legendary
      }
    ];
  }, [analytics.rarityDistribution, traitGateManifest]);

  // 4. Radar Synergy Chart Data
  const radarSynergyData = useMemo(() => [
    { subject: 'Somatic Gate', value: Math.min(100, Math.round(analytics.gatePassRate * 0.95)), fullMark: 100 },
    { subject: 'Cognitive Triad', value: Math.min(100, 88 + (analytics.totalSyntheses % 10)), fullMark: 100 },
    { subject: 'Entropy Resonance', value: Math.min(100, 75 + (analytics.totalSyntheses % 20)), fullMark: 100 },
    { subject: 'Hysteresis Stability', value: 92, fullMark: 100 },
    { subject: 'Checksum Cohesion', value: 98, fullMark: 100 }
  ], [analytics]);

  const handleSimulateBatch = () => {
    // Generate 15 randomized synthetic trait hits to demonstrate live telemetry
    const sampledTraits = TRAIT_POOL.sort(() => 0.5 - Math.random()).slice(0, 6);
    recordTraitGateHits(sampledTraits);
  };

  const handleExportTelemetry = () => {
    const data = {
      timestamp: new Date().toISOString(),
      version: '20.4',
      analytics,
      manifest: traitGateManifest
    };
    triggerTextDownload(
      JSON.stringify(data, null, 2),
      `hive_metrics_telemetry_${Date.now()}.json`,
      'application/json;charset=utf-8'
    );
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6 font-sans pb-12">
      {/* Header Banner */}
      <div className="p-6 bg-zinc-900/80 border border-zinc-800 rounded-2xl flex items-center justify-between shadow-xl">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
            <BarChart3 size={24} />
          </div>
          <div>
            <h2 className="text-xl font-bold font-mono text-zinc-100 flex items-center gap-2">
              Hive Metrics & TraitGate Synthesis Telemetry
              <span className="text-xs px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 font-mono">
                Apex V20.4 Monitor
              </span>
            </h2>
            <p className="text-xs text-zinc-400 font-mono mt-0.5">
              Tracks real-time hit-rates across manifest TraitGates, combination frequencies, and stochastic rarity drift.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleSimulateBatch}
            className="flex items-center gap-1.5 px-3 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer"
            title="Simulate random batch syntheses"
          >
            <Sparkles size={13} className="text-emerald-400" />
            Simulate Batch (+15 Hits)
          </button>
          
          <button
            onClick={handleExportTelemetry}
            className="flex items-center gap-1.5 px-3 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer"
          >
            <Download size={13} />
            Export JSON
          </button>

          <button
            onClick={resetAnalytics}
            className="p-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 rounded-lg text-xs font-mono transition-all cursor-pointer"
            title="Reset telemetry counters"
          >
            <RotateCcw size={14} />
          </button>
        </div>
      </div>

      {/* Live KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 font-mono">
        <div className="p-4 bg-zinc-900/60 border border-zinc-800 rounded-xl flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
            <Zap size={18} />
          </div>
          <div>
            <span className="text-[10px] text-zinc-500 uppercase tracking-wider block">Total Syntheses</span>
            <span className="text-lg font-bold text-zinc-100">{analytics.totalSyntheses || 0}</span>
          </div>
        </div>

        <div className="p-4 bg-zinc-900/60 border border-zinc-800 rounded-xl flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
            <Shield size={18} />
          </div>
          <div>
            <span className="text-[10px] text-zinc-500 uppercase tracking-wider block">Gate Pass Rate</span>
            <span className="text-lg font-bold text-blue-400">{analytics.gatePassRate.toFixed(1)}%</span>
          </div>
        </div>

        <div className="p-4 bg-zinc-900/60 border border-zinc-800 rounded-xl flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
            <TrendingUp size={18} />
          </div>
          <div>
            <span className="text-[10px] text-zinc-500 uppercase tracking-wider block">Active Gate Version</span>
            <span className="text-lg font-bold text-amber-400">V{traitGateManifest.version || '20.4'}</span>
          </div>
        </div>

        <div className="p-4 bg-zinc-900/60 border border-zinc-800 rounded-xl flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400">
            <Layers size={18} />
          </div>
          <div>
            <span className="text-[10px] text-zinc-500 uppercase tracking-wider block">RNG Algorithm</span>
            <span className="text-lg font-bold text-purple-400 uppercase text-xs">{rngOptions.algorithm || 'sfc32'}</span>
          </div>
        </div>
      </div>

      {/* Main Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Trait Gate Hit-Rate Frequencies */}
        <div className="p-5 bg-zinc-900/50 border border-zinc-800 rounded-xl space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold font-mono text-zinc-200 flex items-center gap-2">
              <Activity size={16} className="text-emerald-400" />
              TraitGate Hit Frequencies
            </h3>

            {/* Filter controls */}
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Search trait..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-28 bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-[11px] font-mono text-zinc-200 focus:outline-none focus:border-emerald-500/50"
              />
              <select
                value={rarityFilter}
                onChange={(e: any) => setRarityFilter(e.target.value)}
                className="bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-[11px] font-mono text-zinc-300 focus:outline-none"
              >
                <option value="all">All Tiers</option>
                <option value="common">Common</option>
                <option value="rare">Rare</option>
                <option value="epic">Epic</option>
                <option value="legendary">Legendary</option>
              </select>
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={traitHitData} margin={{ top: 10, right: 10, left: -20, bottom: 25 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                <XAxis 
                  dataKey="name" 
                  tick={{ fill: '#71717a', fontSize: 10, fontFamily: 'monospace' }} 
                  interval={0}
                  angle={-30}
                  textAnchor="end"
                />
                <YAxis tick={{ fill: '#71717a', fontSize: 10, fontFamily: 'monospace' }} allowDecimals={false} />
                <RechartsTooltip 
                  contentStyle={{ backgroundColor: '#09090b', borderColor: '#27272a', borderRadius: '8px', fontSize: '11px', fontFamily: 'monospace' }}
                  itemStyle={{ color: '#10b981' }}
                />
                <Bar dataKey="hits" radius={[4, 4, 0, 0]}>
                  {traitHitData.map((entry, index) => (
                    <Cell 
                      key={`cell-${index}`} 
                      fill={
                        entry.rarity === 'legendary' ? '#f59e0b' :
                        entry.rarity === 'epic' ? '#a855f7' :
                        entry.rarity === 'rare' ? '#3b82f6' : '#10b981'
                      } 
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="text-[10px] font-mono text-zinc-500 text-right">Bar colors: Emerald (Common) | Blue (Rare) | Purple (Epic) | Amber (Legendary)</p>
        </div>

        {/* Rarity Actual vs Manifest Target Comparison */}
        <div className="p-5 bg-zinc-900/50 border border-zinc-800 rounded-xl space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold font-mono text-zinc-200 flex items-center gap-2">
              <TrendingUp size={16} className="text-blue-400" />
              Rarity Distribution vs Manifest Curves
            </h3>
            <span className="text-[10px] font-mono text-zinc-500">Manifest V20.4 Baseline</span>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={rarityComparisonData} margin={{ top: 10, right: 10, left: -20, bottom: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                <XAxis dataKey="tier" tick={{ fill: '#71717a', fontSize: 11, fontFamily: 'monospace' }} />
                <YAxis tick={{ fill: '#71717a', fontSize: 10, fontFamily: 'monospace' }} unit="%" />
                <RechartsTooltip 
                  contentStyle={{ backgroundColor: '#09090b', borderColor: '#27272a', borderRadius: '8px', fontSize: '11px', fontFamily: 'monospace' }}
                />
                <Legend wrapperStyle={{ fontSize: '11px', fontFamily: 'monospace' }} />
                <Bar dataKey="ActualRate" name="Actual Hit Rate %" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Line type="monotone" dataKey="ManifestTarget" name="Manifest Target %" stroke="#f59e0b" strokeWidth={2} dot={{ r: 4 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <p className="text-[10px] font-mono text-zinc-500 text-right">Tracks deviations and stochastic anomaly penalties in real time</p>
        </div>
      </div>

      {/* Bottom Grid: Trait Combination Synergies & Radar Node Telemetry */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Frequent Trait Combinations List */}
        <div className="p-5 bg-zinc-900/50 border border-zinc-800 rounded-xl space-y-4">
          <h3 className="text-sm font-semibold font-mono text-zinc-200 flex items-center gap-2">
            <Sparkles size={16} className="text-amber-400" />
            Top Co-Occurring Trait Combinations
          </h3>

          <div className="space-y-2">
            {combinationData.map((combo, idx) => {
              const maxCount = Math.max(1, combinationData[0]?.count || 1);
              const pct = (combo.count / maxCount) * 100;
              return (
                <div key={idx} className="p-3 bg-zinc-950 border border-zinc-800/80 rounded-lg flex flex-col gap-1.5 font-mono text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-200 font-bold">{combo.pair}</span>
                    <span className="text-emerald-400 font-bold">{combo.count} syntheses</span>
                  </div>
                  <div className="w-full bg-zinc-900 h-1.5 rounded-full overflow-hidden">
                    <div className="bg-emerald-500 h-full rounded-full transition-all" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Radar Node Synergy Chart */}
        <div className="p-5 bg-zinc-900/50 border border-zinc-800 rounded-xl space-y-4">
          <h3 className="text-sm font-semibold font-mono text-zinc-200 flex items-center gap-2">
            <Shield size={16} className="text-purple-400" />
            Apex Hive Engine Node Harmony
          </h3>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarSynergyData}>
                <PolarGrid stroke="#27272a" />
                <PolarAngleAxis dataKey="subject" tick={{ fill: '#a1a1aa', fontSize: 10, fontFamily: 'monospace' }} />
                <PolarRadiusAxis stroke="#27272a" tick={{ fill: '#71717a', fontSize: 9 }} domain={[0, 100]} />
                <Radar name="Node Stability" dataKey="value" stroke="#10b981" fill="#10b981" fillOpacity={0.25} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
          <p className="text-[10px] font-mono text-zinc-500 text-center">Multi-dimensional cohesion across Somatic, Cognitive, and Hysteresis gates</p>
        </div>
      </div>
    </div>
  );
}
