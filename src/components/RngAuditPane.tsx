import { useGeneratorStore } from '../store/generatorStore';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, LineChart, Line, CartesianGrid } from 'recharts';
import { Zap, Activity } from 'lucide-react';

export function RngAuditPane() {
  const generationHistory = useGeneratorStore(state => state.generationHistory);
  
  const recentGens = [...generationHistory].slice(0, 10).reverse();
  
  const data = recentGens.map((gen, idx) => ({
    name: `Gen ${idx + 1}`,
    entropy: gen.entropy || 0,
    intensity: gen.intensity || 0,
    timestamp: new Date(gen.timestamp).toLocaleTimeString()
  }));

  return (
    <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-4 h-full overflow-y-auto space-y-4 custom-scrollbar">
      <h4 className="text-xs font-mono text-fuchsia-400 uppercase tracking-widest flex items-center gap-2 pb-2 border-b border-zinc-900">
        <Zap size={14} className="text-fuchsia-400" /> RNG Audit Matrix
      </h4>
      
      {data.length === 0 ? (
        <p className="text-[10px] font-mono text-zinc-600 italic py-4 text-center">
          No generation history available. Generate profiles to see RNG entropy distribution.
        </p>
      ) : (
        <div className="space-y-6">
          <div className="bg-zinc-900/30 p-4 rounded-lg border border-zinc-900">
            <h5 className="text-[10px] font-mono text-zinc-400 uppercase tracking-widest mb-4 flex items-center gap-2">
              <Activity size={12} /> Somatic Entropy Distribution
            </h5>
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data} margin={{ top: 5, right: 5, bottom: 5, left: -20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#71717a' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: '#71717a' }} axisLine={false} tickLine={false} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#18181b', border: '1px solid #27272a', borderRadius: '8px', fontSize: '10px' }}
                    itemStyle={{ color: '#e4e4e7' }}
                  />
                  <Bar dataKey="entropy" name="Entropy" fill="#c026d3" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          
          <div className="bg-zinc-900/30 p-4 rounded-lg border border-zinc-900">
            <h5 className="text-[10px] font-mono text-zinc-400 uppercase tracking-widest mb-4 flex items-center gap-2">
              <Zap size={12} /> Intensity Variance
            </h5>
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data} margin={{ top: 5, right: 5, bottom: 5, left: -20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#71717a' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: '#71717a' }} axisLine={false} tickLine={false} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#18181b', border: '1px solid #27272a', borderRadius: '8px', fontSize: '10px' }}
                    itemStyle={{ color: '#e4e4e7' }}
                  />
                  <Line type="monotone" dataKey="intensity" name="Intensity" stroke="#f43f5e" strokeWidth={2} dot={{ fill: '#f43f5e', r: 4 }} activeDot={{ r: 6 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
