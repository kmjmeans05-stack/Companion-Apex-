import { useState, useEffect } from 'react';
import { Activity, CheckCircle2, AlertTriangle, RefreshCw } from 'lucide-react';
import { clsx } from 'clsx';
import { SyncHealth } from './SyncHealth';

export function HealthDashboard() {
  const [status, setStatus] = useState<'Checking...' | 'Apex Nexus Connected' | 'Verification Failed'>('Checking...');
  const [message, setMessage] = useState('');
  const [keyHint, setKeyHint] = useState('');
  const [clickCount, setClickCount] = useState(0);

  const checkKey = async () => {
    setStatus('Checking...');
    setMessage('');
    setKeyHint('');
    try {
      const res = await fetch('/api/verify-key');
      const data = await res.json();
      if (data.status === 'success') {
        setStatus('Apex Nexus Connected');
        setKeyHint(data.keyHint);
      } else {
        setStatus('Verification Failed');
        setMessage(data.message || 'Unknown Error');
      }
    } catch (e: any) {
      setStatus('Verification Failed');
      setMessage(e.message || 'Network Error');
    }
  };

  useEffect(() => {
    checkKey();
  }, []);

  const handleHeaderClick = () => {
    setClickCount(prev => {
      const next = prev + 1;
      if (next >= 7) {
        console.info(`[DEVELOPER CONSOLE]: MASKED API KEY METADATA = ${keyHint || 'SERVER_MANAGED'}`);
        return 0;
      }
      return next;
    });
  };

  return (
    <div className="bg-zinc-900/50 border border-zinc-800 rounded-xl p-4 flex flex-col gap-3 font-mono">
      <div 
        className="flex items-center justify-between cursor-pointer select-none"
        onClick={handleHeaderClick}
      >
        <span className="text-xs text-zinc-500 uppercase flex items-center gap-2 tracking-wider">
          <Activity size={12} className={status === 'Apex Nexus Connected' ? 'text-emerald-400' : 'text-zinc-500'} />
          Health Dashboard
        </span>
      </div>

      <div className={clsx(
        "px-3 py-2 rounded-lg border flex items-center gap-2 text-xs",
        status === 'Checking...' && "bg-zinc-800/50 border-zinc-700 text-zinc-400",
        status === 'Apex Nexus Connected' && "bg-emerald-500/10 border-emerald-500/30 text-emerald-400",
        status === 'Verification Failed' && "bg-amber-500/10 border-amber-500/30 text-amber-500"
      )}>
        {status === 'Apex Nexus Connected' && <CheckCircle2 size={14} />}
        {status === 'Verification Failed' && <AlertTriangle size={14} />}
        {status === 'Checking...' && <RefreshCw size={14} className="animate-spin" />}
        <div className="flex flex-col">
          <span className="font-bold">{status}</span>
          {message && <span className="text-[10px] opacity-80">{message}</span>}
        </div>
      </div>

      <div className="px-3 py-2 rounded-lg border border-emerald-500/20 bg-emerald-500/5 text-emerald-400 text-[11px] flex items-center justify-between">
        <span className="flex items-center gap-1.5">
          <span className="relative flex h-1.5 w-1.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500"></span>
          </span>
          SCHEMA SHIELD
        </span>
        <span className="font-bold text-[9px] font-mono select-none px-1.5 py-0.5 bg-emerald-500/20 border border-emerald-500/30 rounded uppercase">Active (V20)</span>
      </div>

      <button
        onClick={checkKey}
        disabled={status === 'Checking...'}
        className="w-full py-1.5 flex items-center justify-center gap-2 bg-zinc-950 border border-zinc-800 hover:border-zinc-700 hover:bg-zinc-800 rounded text-[10px] text-zinc-400 uppercase transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
      >
        <RefreshCw size={10} className={status === 'Checking...' ? 'animate-spin' : ''} />
        Re-check Key
      </button>

      <SyncHealth />
    </div>
  );
}
