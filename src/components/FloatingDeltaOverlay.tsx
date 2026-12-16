import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useGeneratorStore } from '../store/generatorStore';
import { useProfile } from '../contexts/ProfileContext';
import { calculateCirculatoryInterlock } from '../services/circulatorySystem';
import { Layers, ChevronRight, X, CheckCircle2, Activity, Zap, Radio, ShieldAlert, Move, Minimize2, Maximize2 } from 'lucide-react';

export interface ICSTickerEvent {
  id: string;
  timestamp: string;
  category: 'SOMATIC' | 'HYSTERESIS' | 'BLEEDOVER' | 'MEMORY_LINK' | 'TROJAN';
  title: string;
  detail: string;
  severity: 'normal' | 'elevated' | 'critical';
}

const getNodeForImpact = (field: string) => {
  if (['somaticPriority', 'kineticBiomarkers', 'physicalTells'].includes(field)) return { name: 'NEA', color: 'text-rose-400 bg-rose-500/10 border-rose-500/20' };
  if (['backstory', 'keyMemories', 'conceptualDrift', 'traits'].includes(field)) return { name: 'CDS', color: 'text-amber-400 bg-amber-500/10 border-amber-500/20' };
  if (['interlockingState', 'trojanState', 'resonance', 'stability', 'entropy', 'trust', 'stress'].includes(field)) return { name: 'GLSO', color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20' };
  return { name: 'TFC', color: 'text-blue-400 bg-blue-500/10 border-blue-500/20' };
};

export function FloatingDeltaOverlay() {
  const syncHistory = useGeneratorStore(state => state.syncHistory);
  const { profile, traits } = useProfile();
  
  const [show, setShow] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [activeTab, setActiveTab] = useState<'ics_stream' | 'delta_alert'>('ics_stream');
  const [latestItem, setLatestItem] = useState<any>(null);
  const [icsEvents, setIcsEvents] = useState<ICSTickerEvent[]>([]);
  const lastProfileStateRef = useRef<string>('');

  // 1. Monitor Sync History for Delta Tracking Alerts
  useEffect(() => {
    if (syncHistory.length > 0) {
      const recent = syncHistory[0];
      if (recent.impacts && recent.impacts.length > 0 && recent.id !== latestItem?.id) {
        setLatestItem(recent);
        setActiveTab('delta_alert');
        setShow(true);
      }
    }
  }, [syncHistory, latestItem]);

  // 2. High-Frequency Monitoring of Profile for ICS State Changes
  useEffect(() => {
    if (!profile) return;

    const currentSnapshot = JSON.stringify({
      somaticPriority: profile.somaticPriority,
      interlockingState: profile.interlockingState,
      kineticBiomarkers: profile.kineticBiomarkers,
      keyMemories: profile.keyMemories?.length || 0,
      backstory: profile.backstory?.slice(0, 50),
      trojanState: profile.trojanState
    });

    if (currentSnapshot !== lastProfileStateRef.current) {
      lastProfileStateRef.current = currentSnapshot;

      const instinct = profile.interlockingState?.baseInstinct || traits?.instinct || 'sp/sx';
      const erpEnabled = profile.somaticPriority === 'high' || traits?.isNSFW;
      const computedICS = calculateCirculatoryInterlock(instinct, erpEnabled, traits || {});

      const newEvents: ICSTickerEvent[] = [];
      const timeStr = new Date().toLocaleTimeString();

      // Somatic Priority check
      newEvents.push({
        id: `ics_${Date.now()}_som`,
        timestamp: timeStr,
        category: 'SOMATIC',
        title: `Somatic Priority -> ${computedICS.somaticPriority.toUpperCase()}`,
        detail: computedICS.somaticPriority === 'High' 
          ? 'SX-instinct dominance forces physiological reactions prior to verbalization.'
          : 'Cognitive dominant baseline routing.',
        severity: computedICS.somaticPriority === 'High' ? 'elevated' : 'normal'
      });

      // Bleedover check
      if (computedICS.bleedOver) {
        newEvents.push({
          id: `ics_${Date.now()}_bld`,
          timestamp: timeStr,
          category: 'BLEEDOVER',
          title: 'Neural Bleed-Over Vector',
          detail: computedICS.bleedOver.slice(0, 95) + (computedICS.bleedOver.length > 95 ? '...' : ''),
          severity: computedICS.bleedOver.includes('erratically') ? 'critical' : 'normal'
        });
      }

      // Memory Link / Key Memories check
      if (profile.keyMemories) {
        newEvents.push({
          id: `ics_${Date.now()}_mem`,
          timestamp: timeStr,
          category: 'MEMORY_LINK',
          title: 'Dynamic Memory Resonance Active',
          detail: `Linked LOD-0 memory pointers engaged (Threshold >= 0.50).`,
          severity: 'normal'
        });
      }

      // Kinetic Stress Hysteresis
      if (profile.kineticBiomarkers) {
        newEvents.push({
          id: `ics_${Date.now()}_kin`,
          timestamp: timeStr,
          category: 'HYSTERESIS',
          title: `Kinetic Drift: S = ${profile.kineticBiomarkers.stabilityScore || 0.85}`,
          detail: `Proximity ${profile.kineticBiomarkers.proximity || 5.0}m | EntropyNorm ${profile.kineticBiomarkers.entropyNorm || 0.60}`,
          severity: (profile.kineticBiomarkers.stabilityScore < 0.7) ? 'critical' : 'normal'
        });
      }

      setIcsEvents(prev => [...newEvents, ...prev].slice(0, 30));
      setShow(true);
    }
  }, [profile, traits]);

  if (!show) return null;

  return (
    <AnimatePresence>
      {isMinimized ? (
        /* Minimized Floating Pill */
        <motion.div
          drag
          dragMomentum={false}
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.8, opacity: 0 }}
          whileHover={{ scale: 1.05 }}
          className="fixed bottom-6 right-6 z-50 flex items-center gap-2 px-3 py-2 bg-zinc-950/90 backdrop-blur-md border border-emerald-500/50 shadow-lg shadow-emerald-500/20 rounded-full cursor-grab active:cursor-grabbing font-mono select-none"
        >
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
          </span>
          <span className="text-[11px] font-bold text-emerald-400 tracking-wider">ICS STREAM</span>
          <span className="text-[10px] px-1.5 py-0.2 bg-emerald-500/20 text-emerald-300 rounded-full border border-emerald-500/30">
            {icsEvents.length}
          </span>
          <button
            onClick={() => setIsMinimized(false)}
            className="p-1 hover:bg-zinc-800 rounded-full text-zinc-400 hover:text-emerald-400 transition-colors"
            title="Expand ICS Overlay"
          >
            <Maximize2 size={13} />
          </button>
          <button
            onClick={() => setShow(false)}
            className="p-1 hover:bg-zinc-800 rounded-full text-zinc-400 hover:text-zinc-200 transition-colors"
            title="Close Overlay"
          >
            <X size={13} />
          </button>
        </motion.div>
      ) : (
        /* Expanded Moveable Floating Overlay */
        <motion.div
          drag
          dragMomentum={false}
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          transition={{ duration: 0.2 }}
          className="fixed bottom-6 right-6 w-96 bg-zinc-950/95 backdrop-blur-md border border-emerald-500/40 shadow-2xl shadow-emerald-500/15 rounded-xl overflow-hidden z-50 flex flex-col font-mono select-none"
        >
          {/* Header with Draggable Handle & Ticker Controls */}
          <div className="bg-zinc-900 border-b border-zinc-800 p-2.5 flex items-center justify-between cursor-grab active:cursor-grabbing">
            <div className="flex items-center gap-2">
              <span title="Drag to reposition">
                <Move size={12} className="text-zinc-500" />
              </span>
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <div className="flex bg-zinc-950 border border-zinc-800 rounded p-0.5" onPointerDown={(e) => e.stopPropagation()}>
                <button
                  onClick={() => setActiveTab('ics_stream')}
                  className={`px-2 py-0.5 text-[9px] uppercase tracking-wider rounded transition-colors ${
                    activeTab === 'ics_stream' ? 'bg-emerald-500/20 text-emerald-400 font-bold border border-emerald-500/30' : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  ICS Stream ({icsEvents.length})
                </button>
                <button
                  onClick={() => setActiveTab('delta_alert')}
                  className={`px-2 py-0.5 text-[9px] uppercase tracking-wider rounded transition-colors ${
                    activeTab === 'delta_alert' ? 'bg-emerald-500/20 text-emerald-400 font-bold border border-emerald-500/30' : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Delta Alerts
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1" onPointerDown={(e) => e.stopPropagation()}>
              <button 
                onClick={() => setIsMinimized(true)} 
                className="text-zinc-400 hover:text-emerald-400 p-1 transition-colors"
                title="Minimize to Pill"
              >
                <Minimize2 size={13} />
              </button>
              <button 
                onClick={() => setShow(false)} 
                className="text-zinc-500 hover:text-zinc-300 p-1 transition-colors"
                title="Close Overlay"
              >
                <X size={14} />
              </button>
            </div>
          </div>

          {/* Content */}
          <div className="p-3 max-h-72 overflow-y-auto space-y-2 cursor-default">
            {activeTab === 'ics_stream' ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[9px] text-zinc-500 border-b border-zinc-800/60 pb-1">
                  <span className="flex items-center gap-1 text-emerald-400/90 font-bold uppercase">
                    <Radio size={10} className="animate-pulse" /> High-Frequency ICS Ticker
                  </span>
                  <span>Draggable • 60Hz</span>
                </div>

                {icsEvents.length === 0 ? (
                  <div className="text-[10px] text-zinc-500 py-4 text-center">
                    Awaiting somatic state flux or profile mutation...
                  </div>
                ) : (
                  icsEvents.slice(0, 5).map(event => {
                    const badgeColor = 
                      event.category === 'SOMATIC' ? 'bg-purple-500/20 text-purple-300 border-purple-500/30' :
                      event.category === 'HYSTERESIS' ? 'bg-amber-500/20 text-amber-300 border-amber-500/30' :
                      event.category === 'BLEEDOVER' ? 'bg-red-500/20 text-red-300 border-red-500/30' :
                      'bg-emerald-500/20 text-emerald-300 border-emerald-500/30';

                    return (
                      <div key={event.id} className="p-2 rounded bg-zinc-900/80 border border-zinc-800 flex flex-col gap-1 text-[9px]">
                        <div className="flex items-center justify-between">
                          <span className={`px-1.5 py-0.5 rounded text-[8px] font-bold uppercase border ${badgeColor}`}>
                            {event.category}
                          </span>
                          <span className="text-zinc-500 text-[8px]">{event.timestamp}</span>
                        </div>
                        <div className="font-bold text-zinc-200 mt-0.5">{event.title}</div>
                        <div className="text-zinc-400 text-[8px] leading-relaxed">{event.detail}</div>
                      </div>
                    );
                  })
                )}
              </div>
            ) : (
              /* Delta Alert Tab */
              <div className="space-y-2.5">
                <div className="text-[10px] text-zinc-400 flex items-center gap-1.5">
                  <Activity size={12} className="text-emerald-400" />
                  <span>State divergence detected. Synchronized to Hive.</span>
                </div>

                {latestItem?.impacts?.slice(0, 3).map((impact: any, idx: number) => {
                  const node = getNodeForImpact(impact.field);
                  return (
                  <div key={idx} className="bg-zinc-900/80 p-2 border border-zinc-800 rounded flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <span className={`text-[8px] font-bold px-1 py-0.5 rounded border uppercase ${node.color}`} title={`Divergence tracked by ${node.name} Node`}>
                        {node.name}
                      </span>
                      <span className="text-[9px] text-zinc-300 font-bold uppercase">
                        {impact.field}
                        {impact.evolutionaryImplication && (
                          <span className="text-emerald-400 ml-2 italic lowercase text-[8px] font-normal">
                            (Self-healed)
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[9px]">
                      <span className="text-red-400 truncate max-w-[120px]" title={String(impact.before)}>
                        {impact.before}
                      </span>
                      <ChevronRight size={10} className="text-zinc-600" />
                      <span className="text-emerald-400 truncate max-w-[120px]" title={String(impact.after)}>
                        {impact.after}
                      </span>
                    </div>
                  </div>
                )})}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="p-2 border-t border-zinc-800/80 bg-zinc-950 flex items-center justify-between text-[8px] text-zinc-500">
            <span className="flex items-center gap-1 text-emerald-400">
              <CheckCircle2 size={10} /> Moveable ICS Telemetry
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsMinimized(true)}
                className="text-zinc-400 hover:text-zinc-200 underline uppercase"
              >
                Minimize
              </button>
              <span>•</span>
              <button
                onClick={() => setShow(false)}
                className="text-zinc-400 hover:text-zinc-200 underline uppercase"
              >
                Dismiss
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

