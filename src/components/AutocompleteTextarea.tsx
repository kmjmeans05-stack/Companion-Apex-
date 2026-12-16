import React, { useState, useRef, useEffect } from 'react';
import { clsx } from 'clsx';
import { TRAIT_POOL } from '../data/traits';

interface AutocompleteTextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  value: string;
  onChange: (e: any) => void;
  error?: boolean;
}

export function AutocompleteTextarea({ value, onChange, error, className, ...props }: AutocompleteTextareaProps) {
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [suggestions, setSuggestions] = useState<{ id: string; name: string; category: string }[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [cursorPos, setCursorPos] = useState(0);
  const [searchTerm, setSearchTerm] = useState('');
  
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const autocompleteTrigger = '@'; // Trigger character

  const handleInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    onChange(e);
    
    // Check if the current cursor position is right after a trigger character
    const cursor = e.target.selectionStart;
    setCursorPos(cursor);
    
    // Find the last trigger character before cursor
    const textBeforeCursor = val.substring(0, cursor);
    const triggerIndex = textBeforeCursor.lastIndexOf(autocompleteTrigger);
    
    if (triggerIndex !== -1) {
      // Check if there are spaces between the trigger and cursor (we don't want to show suggestions if they typed a space)
      const searchStr = textBeforeCursor.substring(triggerIndex + 1);
      if (!/\s/.test(searchStr)) {
        setSearchTerm(searchStr);
        setSelectedIndex(0);
        
        let filtered = TRAIT_POOL.filter(t => 
          t.id.toLowerCase().includes(searchStr.toLowerCase()) || 
          t.name.toLowerCase().includes(searchStr.toLowerCase())
        );
        filtered = filtered.slice(0, 10);
        
        if (filtered.length > 0) {
          setSuggestions(filtered.map(t => ({ id: t.id, name: t.name, category: t.category })));
          setShowSuggestions(true);
        } else {
          setShowSuggestions(false);
        }
        return;
      }
    }
    
    setShowSuggestions(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (!showSuggestions) return;
    
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex(prev => (prev + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex(prev => (prev - 1 + suggestions.length) % suggestions.length);
    } else if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault();
      insertSuggestion(suggestions[selectedIndex].id);
    } else if (e.key === 'Escape') {
      setShowSuggestions(false);
    }
  };

  const insertSuggestion = (id: string) => {
    if (!textareaRef.current) return;
    
    const textBeforeCursor = value.substring(0, cursorPos);
    const textAfterCursor = value.substring(cursorPos);
    
    const triggerIndex = textBeforeCursor.lastIndexOf(autocompleteTrigger);
    
    if (triggerIndex !== -1) {
      const newTextBefore = textBeforeCursor.substring(0, triggerIndex) + id + ' ';
      
      const newEvent = {
        target: { value: newTextBefore + textAfterCursor }
      };
      
      onChange(newEvent as any);
      setShowSuggestions(false);
      
      // Attempt to restore focus & cursor position after render
      setTimeout(() => {
        if (textareaRef.current) {
          textareaRef.current.focus();
          const newPos = newTextBefore.length;
          textareaRef.current.setSelectionRange(newPos, newPos);
        }
      }, 0);
    }
  };

  return (
    <div className="relative w-full">
      <textarea
        {...props}
        ref={textareaRef}
        value={value}
        onChange={handleInput}
        onKeyDown={handleKeyDown}
        onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
        className={clsx(
          className,
          error ? 'border-red-500/50 focus:ring-red-500/50' : 'border-zinc-800 focus:border-emerald-500/50 focus:ring-emerald-500/50'
        )}
      />
      
      {showSuggestions && (
        <div 
          className="absolute z-50 w-64 bg-zinc-900 border border-emerald-500/30 rounded-lg shadow-2xl overflow-hidden shadow-emerald-500/10"
          style={{
            // Attempt to position somewhat below typing area
            top: 'calc(100% - 10px)',
            left: '10px'
          }}
        >
          <div className="p-1.5 text-[9px] font-mono text-zinc-500 uppercase tracking-widest border-b border-zinc-800 bg-zinc-950">
            Apex Hive Index
          </div>
          <ul className="max-h-48 overflow-y-auto w-full custom-scrollbar">
            {suggestions.map((item, idx) => (
              <li
                key={item.id}
                onMouseDown={(e) => {
                  e.preventDefault(); // Prevents blur
                  insertSuggestion(item.id);
                }}
                className={clsx(
                  "px-3 py-2 cursor-pointer transition-colors flex flex-col gap-0.5",
                  idx === selectedIndex ? "bg-emerald-500/20" : "hover:bg-zinc-800"
                )}
              >
                <div className="flex justify-between items-center text-xs">
                  <span className={idx === selectedIndex ? "text-emerald-400 font-bold" : "text-zinc-200"}>{item.id}</span>
                  <span className="text-[9px] text-zinc-500 bg-zinc-800/50 px-1 py-0.5 rounded">{item.category}</span>
                </div>
                <span className="text-[10px] text-zinc-500 truncate">{item.name}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
