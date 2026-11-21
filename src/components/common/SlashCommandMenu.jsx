import React, { useEffect, useMemo, useState } from 'react';
import { Sparkles, X, Slash } from 'lucide-react';
import { cn } from '../../lib/utils';
import {
  getSlashCommandsByScope,
  getSlashCategoriesByScope,
} from '../../constants/slashCommands';

/**
 * Extract an active slash query if the user is typing a command at the start
 * of the prompt (e.g. "/", "/food", "/brand-k"). Returns `null` once a space
 * follows a completed token (e.g. "/food-ad spicy burger").
 */
export function getActiveSlashQuery(value) {
  const str = String(value || '');
  if (!str.startsWith('/')) return null;
  if (/\s/.test(str)) return null;
  return str.slice(1).toLowerCase();
}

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
  }, [allCommands, activeTab, normalizedQuery, scope]);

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
      <div className="px-3 py-2 border-b border-white/[0.08] bg-[#171A26] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className={cn(
              'w-5 h-5 rounded-md flex items-center justify-center shrink-0 border',
              isRose
                ? 'bg-rose-500/15 border-rose-400/35 text-rose-300'
                : 'bg-[#D5FF40]/15 border-[#D5FF40]/35 text-[#D5FF40]'
            )}
          >
            <Slash size={11} className="stroke-[2.5]" />
          </span>
          <span className="text-[11px] font-black uppercase tracking-wider text-white truncate">
            {scope === 'personal' ? 'Personal Image Prompts' : 'Marketing Slash Prompts'}
          </span>
          {normalizedQuery && (
            <span className="text-[10px] font-mono text-zinc-400 truncate">
              /{normalizedQuery}
            </span>
          )}
        </div>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onClose?.()}
          className="w-6 h-6 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] text-zinc-300 hover:text-white flex items-center justify-center cursor-pointer shrink-0"
          aria-label="Close slash commands"
        >
          <X size={12} />
        </button>
      </div>

      {/* Category Filter Pills (shown when not typing a search filter) */}
      {!normalizedQuery && (
        <div className="px-2.5 py-1.5 border-b border-white/[0.06] bg-[#141722] flex items-center gap-1 overflow-x-auto no-scrollbar">
          {categories.map((cat) => {
            const active = activeTab === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setActiveTab(cat.id)}
                className={cn(
                  'shrink-0 px-2.5 py-1 rounded-lg text-[10.5px] font-bold transition-colors cursor-pointer touch-manipulation',
                  active
                    ? isRose
                      ? 'bg-rose-500 text-white'
                      : 'bg-[#D5FF40] text-[#0A0B0E]'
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
      <div className="max-h-[240px] sm:max-h-[270px] overflow-y-auto overscroll-contain custom-scrollbar p-1.5 space-y-1">
        {filteredCommands.length === 0 ? (
          <div className="py-5 px-3 text-center text-xs text-zinc-400">
            No prompt shortcut matches <span className="font-mono text-white">/{normalizedQuery}</span>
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
                  'w-full px-2.5 py-2 rounded-xl text-left flex items-center justify-between gap-2.5 transition-colors cursor-pointer touch-manipulation',
                  isHighlighted
                    ? isRose
                      ? 'bg-rose-500/20 border border-rose-400/45'
                      : 'bg-[#D5FF40]/15 border border-[#D5FF40]/45'
                    : 'hover:bg-white/[0.06] border border-transparent'
                )}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        'font-mono text-xs font-extrabold shrink-0',
                        isRose ? 'text-rose-300' : 'text-[#D5FF40]'
                      )}
                    >
                      {item.command}
                    </span>
                    <span className="text-[11px] font-semibold text-white truncate">
                      {item.label}
                    </span>
                  </div>
                  <p className="text-[10.5px] text-zinc-400 truncate mt-0.5">
                    {item.desc}
                  </p>
                </div>
                <Sparkles
                  size={12}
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
      <div className="px-3 py-1.5 border-t border-white/[0.06] bg-[#10121B] flex items-center justify-between text-[10px] text-zinc-400">
        <span>Tap a command + attach photo → Generate</span>
        <span className="font-mono hidden sm:inline">↑↓ · Tab · Esc</span>
      </div>
    </div>
  );
}
