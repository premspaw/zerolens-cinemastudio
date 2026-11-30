import React, { useEffect, useMemo, useState } from 'react';
import { Sparkles, X, Slash } from 'lucide-react';
import { cn } from '../../lib/utils';
import {
  getSlashCommandsByScope,
  getSlashCategoriesByScope,
} from '../../constants/slashCommands';

/**
 * Reusable Slash Command Popover for Marketing Studio (`scope="marketing"`)
 * and Image Chat (`scope="personal"`).
 */
export function SlashCommandMenu({
  open,
  scope = 'marketing',
  query = '',
  preferredCategory = 'featured',
  placement = 'up',
  accent = 'lime',
  onSelect,
  onClose,
  className,
}) {
  const categories = useMemo(() => getSlashCategoriesByScope(scope), [scope]);
  const allCommands = useMemo(() => getSlashCommandsByScope(scope), [scope]);

  const [activeTab, setActiveTab] = useState(preferredCategory || 'featured');
  const [highlightIndex, setHighlightIndex] = useState(0);

  // Sync default tab to preferredCategory whenever the menu opens
  useEffect(() => {
    if (open) {
      setActiveTab(preferredCategory || 'featured');
      setHighlightIndex(0);
    }
  }, [open, preferredCategory]);

  const normalizedQuery = String(query || '').trim().toLowerCase();

  const filteredCommands = useMemo(() => {
    if (normalizedQuery) {
      return allCommands.filter(
        (item) =>
          item.command.toLowerCase().includes(normalizedQuery) ||
          item.label.toLowerCase().includes(normalizedQuery) ||
          item.desc.toLowerCase().includes(normalizedQuery) ||
          item.category.toLowerCase().includes(normalizedQuery)
      );
    }
    if (activeTab === 'featured') {
      return allCommands.filter((item) => item.featured);
    }
    return allCommands.filter((item) => item.category === activeTab);
  }, [allCommands, activeTab, normalizedQuery]);

  useEffect(() => {
    setHighlightIndex(0);
  }, [normalizedQuery, activeTab]);

  // Keyboard navigation when menu is open
  useEffect(() => {
    if (!open) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose?.();
      } else if (e.key === 'ArrowDown') {
        if (filteredCommands.length === 0) return;
        e.preventDefault();
        setHighlightIndex((prev) => (prev + 1) % filteredCommands.length);
      } else if (e.key === 'ArrowUp') {
        if (filteredCommands.length === 0) return;
        e.preventDefault();
        setHighlightIndex((prev) => (prev - 1 + filteredCommands.length) % filteredCommands.length);
      } else if ((e.key === 'Tab' || e.key === 'Enter') && filteredCommands.length > 0 && normalizedQuery !== '') {
        // Auto-complete highlighted command on Tab or Enter while typing `/...`
        e.preventDefault();
        const chosen = filteredCommands[highlightIndex] || filteredCommands[0];
        if (chosen) onSelect?.(chosen);
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [open, filteredCommands, highlightIndex, normalizedQuery, onSelect, onClose]);

  if (!open) return null;

  const isRose = accent === 'rose';

  return (
    <div
      role="listbox"
      aria-label={scope === 'personal' ? 'Personal image prompts' : 'Marketing slash commands'}
      className={cn(
        'absolute inset-x-0 z-50 rounded-2xl bg-[#12141E] border shadow-[0_18px_50px_rgba(0,0,0,0.92)] overflow-hidden flex flex-col',
        isRose ? 'border-rose-400/45' : 'border-[#D5FF40]/45',
        placement === 'up' ? 'bottom-full mb-2' : 'top-full mt-2',
        className
      )}
    >
      {/* Header */}
      <div className="px-3.5 py-2.5 border-b border-white/[0.08] bg-[#171A26] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={cn(
              'w-6 h-6 rounded-lg flex items-center justify-center shrink-0 border',
              isRose
                ? 'bg-rose-500/15 border-rose-400/35 text-rose-300'
                : 'bg-[#D5FF40]/15 border-[#D5FF40]/35 text-[#D5FF40]'
            )}
          >
            <Slash size={12} className="stroke-[2.5]" />
          </span>
          <div className="min-w-0 flex items-baseline gap-2">
            <span className="text-[13.5px] sm:text-[14px] font-bold tracking-[-0.01em] text-white truncate">
              {scope === 'personal' ? 'Slash Prompts' : 'Marketing Slash Prompts'}
            </span>
            {normalizedQuery && (
              <span
                className={cn(
                  'text-[11px] font-mono font-semibold px-1.5 py-0.5 rounded-md truncate',
                  isRose
                    ? 'bg-rose-500/15 text-rose-300'
                    : 'bg-[#D5FF40]/12 text-[#D5FF40]'
                )}
              >
                /{normalizedQuery}
              </span>
            )}
          </div>
        </div>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onClose?.()}
          className="w-6 h-6 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] text-zinc-300 hover:text-white flex items-center justify-center cursor-pointer shrink-0 transition-colors"
          aria-label="Close slash commands"
        >
          <X size={13} />
        </button>
      </div>

      {/* Category Filter Pills (shown when not typing a search filter) */}
      {!normalizedQuery && (
        <div className="px-3 py-2 border-b border-white/[0.06] bg-[#141722] flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {categories.map((cat) => {
            const active = activeTab === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setActiveTab(cat.id)}
                className={cn(
                  'shrink-0 px-3 py-1 rounded-lg text-[12px] font-semibold tracking-[-0.01em] transition-colors cursor-pointer touch-manipulation',
                  active
                    ? isRose
                      ? 'bg-rose-500 text-white'
                      : 'bg-[#D5FF40] text-[#0A0B0E] font-bold'
                    : 'bg-white/[0.05] hover:bg-white/[0.1] text-zinc-300'
                )}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Command List */}
      <div className="max-h-[280px] sm:max-h-[320px] overflow-y-auto overscroll-contain custom-scrollbar p-2 space-y-1">
        {filteredCommands.length === 0 ? (
          <div className="py-6 px-3 text-center text-xs text-zinc-400">
            No prompt shortcut matches <span className="font-mono font-semibold text-white">/{normalizedQuery}</span>
          </div>
        ) : (
          filteredCommands.map((item, idx) => {
            const isHighlighted = idx === highlightIndex;
            return (
              <button
                key={item.command}
                type="button"
                role="option"
                aria-selected={isHighlighted}
                onMouseEnter={() => setHighlightIndex(idx)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onSelect?.(item)}
                className={cn(
                  'w-full px-3 py-2.5 rounded-xl text-left flex items-center justify-between gap-3 transition-colors cursor-pointer touch-manipulation',
                  isHighlighted
                    ? isRose
                      ? 'bg-rose-500/18 border border-rose-400/45'
                      : 'bg-[#D5FF40]/14 border border-[#D5FF40]/45'
                    : 'hover:bg-white/[0.06] border border-transparent'
                )}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[14px] sm:text-[15px] font-bold tracking-[-0.015em] text-white leading-tight truncate">
                      {item.label}
                    </span>
                    <span
                      className={cn(
                        'font-mono text-[11px] font-semibold px-1.5 py-0.5 rounded-md shrink-0 leading-none',
                        isRose
                          ? 'bg-rose-500/15 text-rose-300'
                          : 'bg-[#D5FF40]/12 text-[#D5FF40]'
                      )}
                    >
                      {item.command}
                    </span>
                  </div>
                  <p className="text-[11px] font-normal text-zinc-400/90 leading-snug truncate mt-1">
                    {item.desc}
                  </p>
                </div>
                <Sparkles
                  size={13}
                  className={cn(
                    'shrink-0 opacity-70',
                    isRose ? 'text-rose-300' : 'text-[#D5FF40]'
                  )}
                />
              </button>
            );
          })
        )}
      </div>

      {/* Subtle Footer Hint */}
      <div className="px-3.5 py-2 border-t border-white/[0.06] bg-[#10121B] flex items-center justify-between text-[10.5px] text-zinc-500">
        <span>Tap a prompt + attach photo → Generate</span>
        <span className="font-mono hidden sm:inline">↑↓ · Tab · Esc</span>
      </div>
    </div>
  );
}
