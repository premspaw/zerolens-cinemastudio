import React from 'react';
import { LayoutGrid, Layers } from 'lucide-react';
import { cn } from '../../../lib/utils';

export function MarketingTemplateTabs({ activeTab, onSelect, compact = false }) {
  return (
    <div role="group" aria-label="Template type"
      className="grid min-w-0 flex-1 grid-cols-2 gap-2">
      {[
        { id: 'image', label: 'Templates', Icon: LayoutGrid },
        { id: 'carousel', label: 'Carousels', Icon: Layers },
      ].map(({ id, label, Icon }) => {
        const active = activeTab === id;
        return (
          <button
            key={id}
            type="button"
            aria-pressed={active}
            onClick={() => onSelect(id)}
            className={cn(
              'flex min-w-0 items-center justify-center gap-1.5 rounded-xl border font-semibold whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135]',
              compact ? 'h-10 text-[11px]' : 'h-11 text-[11px] md:text-xs',
              active
                ? 'border-[#c8f135] bg-[#c8f135]/15 text-[#dcff71]'
                : 'border-white/25 bg-neutral-900 text-neutral-100 hover:bg-neutral-800 hover:border-white/50'
            )}
          >
            {!compact && <Icon aria-hidden="true" className="size-3.5 shrink-0 text-[#c8f135] md:size-4" />}
            <span>{id === 'image' && !compact && <span className="hidden md:inline">Browse </span>}{label}</span>
          </button>
        );
      })}
    </div>
  );
}
