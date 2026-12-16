import React, { useState } from 'react';
import { HelpCircle } from 'lucide-react';

interface TooltipProps {
  content: React.ReactNode;
  children?: React.ReactNode;
  align?: 'left' | 'center' | 'right';
  widthClass?: string;
}

export function Tooltip({
  content,
  children,
  align = 'center',
  widthClass = 'w-68',
}: TooltipProps) {
  const [isVisible, setIsVisible] = useState(false);

  const alignClasses =
    align === 'left'
      ? 'left-0'
      : align === 'right'
        ? 'right-0'
        : 'left-1/2 -translate-x-1/2';

  return (
    <span
      className="relative inline-flex items-center"
      onMouseEnter={() => setIsVisible(true)}
      onMouseLeave={() => setIsVisible(false)}
      onFocus={() => setIsVisible(true)}
      onBlur={() => setIsVisible(false)}
    >
      {children || (
        <button
          type="button"
          aria-label="Parameter explanation"
          className="inline-flex items-center justify-center text-zinc-500 hover:text-emerald-400 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald-400 rounded cursor-help transition-colors ml-1.5"
        >
          <HelpCircle size={13} />
        </button>
      )}

      {isVisible && (
        <div
          role="tooltip"
          className={`absolute z-50 ${widthClass} max-w-[300px] p-3 mt-2 text-xs font-sans leading-relaxed text-zinc-200 bg-zinc-900 border border-zinc-700 rounded-lg shadow-2xl top-full ${alignClasses} pointer-events-none`}
        >
          {content}
        </div>
      )}
    </span>
  );
}

interface ParameterHelpTooltipProps {
  title: string;
  summary: string;
  mathEffect?: string;
  tuningTip?: string;
  align?: 'left' | 'center' | 'right';
}

export function ParameterHelpTooltip({
  title,
  summary,
  mathEffect,
  tuningTip,
  align = 'center',
}: ParameterHelpTooltipProps) {
  return (
    <Tooltip
      align={align}
      content={
        <div className="space-y-1.5 text-left">
          <div className="font-semibold text-zinc-100 border-b border-zinc-800 pb-1">
            {title}
          </div>
          <p className="text-[11px] text-zinc-300 leading-snug">{summary}</p>
          {mathEffect && (
            <p className="text-[10px] font-mono text-emerald-300 leading-snug">
              Effect: {mathEffect}
            </p>
          )}
          {tuningTip && (
            <p className="text-[10px] text-zinc-400 leading-snug">
              Tip: {tuningTip}
            </p>
          )}
        </div>
      }
    />
  );
}
