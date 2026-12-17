import React, { useMemo } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { openHysteresisDrawerWithSinoHighlight } from '../utils/telemetryBus';

interface ResonanceMeterProps {
  traits: any[];
  pendingTrait: any | null;
}

export function ResonanceMeter({ traits, pendingTrait }: ResonanceMeterProps) {
  const data = useMemo(() => {
    let synergy = 50;
    let tension = 50;
    
    const allTraits = [...traits];
    if (pendingTrait && !allTraits.some(t => t.id === pendingTrait.id)) {
      allTraits.push(pendingTrait);
    }
    
    // Quick estimation for live resonance
    const traitIds = new Set(allTraits.map(t => t.id));
    allTraits.forEach(t => {
      synergy += 2; // base value
      
      // Synergies (prerequisites fulfilled)
      if (t.prerequisites) {
        t.prerequisites.forEach((p: string) => {
          if (traitIds.has(p)) synergy += 10;
        });
      }
      
      // Tension (mutually exclusive)
      if (t.mutuallyExclusive) {
        t.mutuallyExclusive.forEach((m: string) => {
          if (traitIds.has(m)) tension += 15;
        });
      }
    });

    const max = Math.max(synergy + tension, 100);
    const normalizedSynergy = Math.round((synergy / max) * 100);
    const normalizedTension = Math.round((tension / max) * 100);

    return [
      { name: 'Synergy', value: normalizedSynergy, color: '#10b981' },
      { name: 'Tension', value: normalizedTension, color: '#f59e0b' },
    ];
  }, [traits, pendingTrait]);

  const synergyValue = data[0].value;
  const isHealthy = synergyValue >= 50;

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4 h-full flex flex-col relative overflow-hidden">
      <div className="absolute top-0 right-0 p-2">
        <div className={`px-2 py-1 rounded text-[10px] font-bold font-mono tracking-widest ${isHealthy ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'}`}>
          {isHealthy ? 'STABLE' : 'VOLATILE'}
        </div>
      </div>
      <h4
        role="button"
        tabIndex={0}
        onClick={() =>
          openHysteresisDrawerWithSinoHighlight({
            highlightSinoDependencies: true,
            source: 'ResonanceMeter',
          })
        }
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openHysteresisDrawerWithSinoHighlight({
              highlightSinoDependencies: true,
              source: 'ResonanceMeter',
            });
          }
        }}
        title="Click to open Hysteresis Telemetry Drawer & highlight Sino-Lock matrix dependencies"
        className="text-sm font-bold text-zinc-300 hover:text-emerald-300 font-mono mb-4 text-center cursor-pointer transition-colors"
      >
        LIVE RESONANCE SIGNAL
      </h4>
      
      <div className="flex-1 w-full flex items-center justify-center -mt-2">
        <ResponsiveContainer width="100%" height={140}>
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="80%"
              innerRadius={60}
              outerRadius={80}
              startAngle={180}
              endAngle={0}
              paddingAngle={2}
              dataKey="value"
              stroke="none"
              animationBegin={0}
              animationDuration={800}
            >
              {data.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.color} opacity={0.8} />
              ))}
            </Pie>
            <Tooltip 
              contentStyle={{ backgroundColor: '#18181b', border: '1px solid #27272a', borderRadius: '8px', fontSize: '12px' }}
              itemStyle={{ color: '#e4e4e7' }}
              formatter={(value: any, name: string) => [`${value}%`, name]}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>

      <div className="flex justify-between items-center px-4 mt-2">
        <div className="text-left">
          <div className="text-xl font-bold text-emerald-400 font-mono">{data[0].value}%</div>
          <div className="text-[10px] text-zinc-500 uppercase">Synergy</div>
        </div>
        <div className="text-right">
          <div className="text-xl font-bold text-amber-400 font-mono">{data[1].value}%</div>
          <div className="text-[10px] text-zinc-500 uppercase">Tension</div>
        </div>
      </div>
    </div>
  );
}
