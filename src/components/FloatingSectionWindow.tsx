import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Move, Minimize2, Maximize2, X, Sparkles, Sliders, ExternalLink } from 'lucide-react';

interface FloatingSectionWindowProps {
  id: string;
  title: string;
  icon?: any;
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
  defaultPosition?: { x: number; y: number };
}

export function FloatingSectionWindow({
  id,
  title,
  icon: Icon,
  isOpen,
  onClose,
  children,
  defaultPosition = { x: 50, y: 80 }
}: FloatingSectionWindowProps) {
  const [isMinimized, setIsMinimized] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      {isMinimized ? (
        /* Minimized Dock Button */
        <motion.div
          drag
          dragMomentum={false}
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.8, opacity: 0 }}
          whileHover={{ scale: 1.05 }}
          className="fixed bottom-20 left-6 z-50 flex items-center gap-2 px-3 py-2 bg-zinc-950/90 backdrop-blur-md border border-emerald-500/50 shadow-lg shadow-emerald-500/20 rounded-full cursor-grab active:cursor-grabbing font-mono select-none"
        >
          {Icon && <Icon size={14} className="text-emerald-400" />}
          <span className="text-[11px] font-bold text-zinc-200">{title}</span>
          <button
            onClick={() => setIsMinimized(false)}
            className="p-1 hover:bg-zinc-800 rounded-full text-zinc-400 hover:text-emerald-400 transition-colors"
            title="Expand Screen"
          >
            <Maximize2 size={12} />
          </button>
          <button
            onClick={onClose}
            className="p-1 hover:bg-zinc-800 rounded-full text-zinc-400 hover:text-zinc-200 transition-colors"
            title="Dock back to main view"
          >
            <X size={12} />
          </button>
        </motion.div>
      ) : (
        /* Moveable, Adjustable Floating Screen */
        <motion.div
          drag={!isFullscreen}
          dragMomentum={false}
          initial={{ scale: 0.95, opacity: 0, x: defaultPosition.x, y: defaultPosition.y }}
          animate={{
            scale: 1,
            opacity: 1,
            x: isFullscreen ? 0 : undefined,
            y: isFullscreen ? 0 : undefined,
            width: isFullscreen ? '96vw' : '680px',
            height: isFullscreen ? '90vh' : 'auto',
            maxHeight: isFullscreen ? '90vh' : '80vh'
          }}
          exit={{ scale: 0.95, opacity: 0 }}
          transition={{ duration: 0.2 }}
          className={`fixed z-50 bg-zinc-950/95 backdrop-blur-md border border-emerald-500/40 shadow-2xl shadow-emerald-500/20 rounded-xl overflow-hidden flex flex-col font-sans select-none ${
            isFullscreen ? 'top-6 left-6 right-6 bottom-6' : 'top-16 left-12'
          }`}
        >
          {/* Header Drag Bar */}
          <div className="bg-zinc-900/90 border-b border-zinc-800 p-3 flex items-center justify-between cursor-grab active:cursor-grabbing">
            <div className="flex items-center gap-2">
              {!isFullscreen && (
                <span title="Drag window">
                  <Move size={13} className="text-zinc-500" />
                </span>
              )}
              {Icon && <Icon size={16} className="text-emerald-400" />}
              <span className="text-xs font-bold font-mono text-zinc-100 uppercase tracking-wider">
                {title}
              </span>
              <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                ADJUSTABLE SCREEN
              </span>
            </div>

            <div className="flex items-center gap-1" onPointerDown={(e) => e.stopPropagation()}>
              <button
                onClick={() => setIsFullscreen(!isFullscreen)}
                className="p-1.5 text-zinc-400 hover:text-emerald-400 hover:bg-zinc-800 rounded transition-colors"
                title={isFullscreen ? 'Restore Size' : 'Maximize Window'}
              >
                {isFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
              </button>
              <button
                onClick={() => setIsMinimized(true)}
                className="p-1.5 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 rounded transition-colors"
                title="Minimize to Dock"
              >
                <Sliders size={13} />
              </button>
              <button
                onClick={onClose}
                className="p-1.5 text-zinc-400 hover:text-red-400 hover:bg-zinc-800 rounded transition-colors"
                title="Dock back to main view"
              >
                <X size={14} />
              </button>
            </div>
          </div>

          {/* Body Content */}
          <div className="p-4 overflow-y-auto max-h-[70vh] custom-scrollbar cursor-default">
            {children}
          </div>

          {/* Footer Bar */}
          <div className="p-2 bg-zinc-950 border-t border-zinc-800/80 flex items-center justify-between text-[9px] font-mono text-zinc-500">
            <span className="flex items-center gap-1 text-emerald-400">
              <Sparkles size={10} /> Live Synced Screen
            </span>
            <button
              onClick={onClose}
              className="text-zinc-400 hover:text-zinc-200 underline uppercase"
            >
              Dock to List
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
