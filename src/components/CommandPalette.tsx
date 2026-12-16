import React, { useState, useEffect, useRef } from 'react';
import { Search, Terminal, FileText, Settings, Database, Activity, Cpu, Wand2 } from 'lucide-react';
import { clsx } from 'clsx';
import { motion, AnimatePresence } from 'motion/react';
import { useGeneratorStore } from '../store/generatorStore';
import { batchRNGSynthesis } from '../services/apexLocalEngine';
import { get } from 'idb-keyval';
import { encodeState, decodeState } from '../utils/compression';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (tab: string) => void;
  onForceSync: () => void;
}

const commands = [
  { id: 'nav_generator', title: 'Go to Generator', icon: Terminal, action: 'generator' },
  { id: 'nav_numeric_rng', title: 'Go to Numeric RNG Matrix', icon: Cpu, action: 'numeric-rng' },
  { id: 'nav_profile', title: 'Go to Profile Viewer', icon: FileText, action: 'profile' },
  { id: 'nav_simulation', title: 'Go to Biotronic Sim', icon: Activity, action: 'simulation' },
  { id: 'nav_saved', title: 'Go to Mem Hive Archive', icon: Database, action: 'saved' },
  { id: 'force_sync', title: 'Trigger Immediate Sync', icon: Search, isAction: true },
  { id: 'batch_rng', title: 'Execute Batch RNG Synthesis (Spawn 50)', icon: Wand2, isAction: true },
];

export function CommandPalette({ isOpen, onClose, onNavigate, onForceSync }: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const { options, rngOptions } = useGeneratorStore();

  const filteredCommands = commands.filter(cmd => 
    cmd.title.toLowerCase().includes(query.toLowerCase())
  );

  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
      setQuery('');
      setSelectedIndex(0);
    }
  }, [isOpen]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  const handleExecute = async (index: number) => {
    const cmd = filteredCommands[index];
    if (!cmd) return;
    
    if (cmd.isAction) {
      if (cmd.id === 'force_sync') onForceSync();
      else if (cmd.id === 'batch_rng') {
        const traitsRaw = await get('apex_traits');
        if (traitsRaw) {
          const variants = batchRNGSynthesis(traitsRaw, options, rngOptions, 50);
          const formattedVariants = variants.map((v: any, i: number) => ({
            id: `batch-${Date.now()}-${i}`,
            date: new Date().toISOString(),
            traits: variants[i].traits || traitsRaw,
            profile: v,
            isCloud: false
          }));
          
          let existingData: any[] = [];
          const localStr = localStorage.getItem('apex_saved_profiles');
          if (localStr) {
             existingData = decodeState(localStr) || [];
          }
          const updatedData = [...formattedVariants, ...existingData];
          localStorage.setItem('apex_saved_profiles', encodeState(updatedData));
          onNavigate('saved');
        }
      }
    } else {
      if (cmd.action) onNavigate(cmd.action);
    }
    onClose();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex(prev => (prev + 1) % filteredCommands.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex(prev => (prev - 1 + filteredCommands.length) % filteredCommands.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      handleExecute(selectedIndex);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-start justify-center pt-[15vh]">
      <div 
        className="absolute inset-0"
        onClick={onClose}
      />
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        transition={{ duration: 0.15 }}
        className="w-full max-w-2xl bg-zinc-900 border border-zinc-700 shadow-2xl rounded-xl overflow-hidden relative z-10"
      >
        <div className="p-4 border-b border-zinc-800 flex items-center gap-3">
          <Search size={18} className="text-zinc-500" />
          <input
            ref={inputRef}
            type="text"
            className="flex-1 bg-transparent border-none outline-none text-zinc-100 placeholder:text-zinc-500 font-mono text-sm leading-none"
            placeholder="Search commands... (e.g. Generate, Sync)"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
          />
          <div className="text-[10px] font-mono text-zinc-500 px-2 py-1 bg-zinc-800 rounded">ESC</div>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2">
          {filteredCommands.length > 0 ? (
            filteredCommands.map((cmd, idx) => (
              <div
                key={cmd.id}
                onClick={() => handleExecute(idx)}
                className={clsx(
                  "flex items-center gap-3 px-4 py-3 rounded-lg cursor-pointer transition-colors",
                  idx === selectedIndex ? "bg-emerald-500/10 text-emerald-400" : "text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
                )}
              >
                <cmd.icon size={16} className={idx === selectedIndex ? "text-emerald-400" : "text-zinc-500"} />
                <span className="font-mono text-xs">{cmd.title}</span>
                {idx === selectedIndex && (
                  <span className="ml-auto text-[10px] font-mono bg-emerald-500/20 px-2 py-0.5 rounded">ENTER</span>
                )}
              </div>
            ))
          ) : (
            <div className="p-8 text-center text-zinc-500 font-mono text-xs">
              No commands found tracking with query.
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
