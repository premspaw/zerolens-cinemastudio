import React from 'react';
import { CATEGORIES } from '../templatesConstants';
import { cn } from '../../../lib/utils';

export function CategoryChipsBar({
  selectedCategory,
  setSelectedCategory,
  templates,
}) {
  return (
    <div className="flex items-center overflow-x-auto no-scrollbar gap-1.5 sm:gap-2 p-1 sm:p-1.5 bg-[#0C0C0E]/90 border border-[#2A2E3D] rounded-xl sm:rounded-2xl shrink-0">
      {CATEGORIES.map((cat) => {
        const Icon = cat.icon;
        const isSelected = selectedCategory === cat.id;
        const count =
          cat.id === 'all'
            ? templates.length
            : templates.filter((t) => t.category === cat.id).length;

        return (
          <button
            key={cat.id}
            type="button"
            onClick={() => setSelectedCategory(cat.id)}
            className={cn(
              'flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-lg sm:rounded-xl text-[10.5px] sm:text-[11px] font-black uppercase tracking-wider transition-all cursor-pointer select-none active:scale-95 shrink-0 whitespace-nowrap',
              isSelected
                ? 'bg-[#D5FF40] text-[#0C0C0E] shadow-[0_0_20px_rgba(213,255,64,0.3)] font-black'
                : 'text-[#C0C2B8] hover:text-white hover:bg-white/5'
            )}
          >
            <Icon size={14} className={isSelected ? 'text-[#0C0C0E]' : cat.color} />
            <span>{cat.label}</span>
            <span
              className={cn(
                'text-[9px] font-mono font-bold px-1.5 py-0.2 rounded-md',
                isSelected ? 'bg-black/20 text-[#0C0C0E] font-extrabold' : 'bg-white/10 text-[#C0C2B8]'
              )}
            >
              {count}
            </span>
          </button>
        );
      })}
    </div>
  );
}

