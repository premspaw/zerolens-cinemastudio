import React, { useState } from 'react';
import { ChevronDown, Check } from 'lucide-react';
import { cn } from '../../../lib/utils';

// Modern Higgsfield-style Segmented Chip Selector
export const SegmentedControl = React.memo(({ options, value, onChange, label, icon: Icon, badge }) => (
  <div className="space-y-1.5 w-full">
    {label && (
      <div className="flex items-center justify-between">
        <label className="text-[10px] font-black uppercase tracking-[0.16em] text-zinc-400 flex items-center gap-1.5">
          {Icon && <Icon className="w-3.5 h-3.5 text-zinc-400" />}
          <span>{label}</span>
        </label>
        {badge && (
          <span className="text-[9px] font-mono font-bold text-zinc-500 bg-white/[0.04] px-1.5 py-0.5 rounded border border-white/[0.06]">
            {badge}
          </span>
        )}
      </div>
    )}
    <div className="grid grid-flow-col auto-cols-fr gap-1 bg-black/80 p-1 rounded-xl border border-white/[0.08] md:backdrop-blur-xl">
      {options.map((opt) => {
        const isSelected = String(opt.value) === String(value);
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={cn(
              "py-2 px-2.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 relative select-none cursor-pointer",
              isSelected
                ? "bg-white/[0.12] text-white shadow-[0_2px_12px_rgba(0,0,0,0.5)] border border-white/20 font-extrabold"
                : "text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]"
            )}
          >
            {opt.icon && <span className="shrink-0">{opt.icon}</span>}
            <span className="truncate">{opt.label}</span>
          </button>
        );
      })}
    </div>
  </div>
));

SegmentedControl.displayName = 'SegmentedControl';

// Solid High-Contrast Dropdown for Rock-Solid Readability on Mobile & Desktop
export const GlassSelect = React.memo(({ value, onChange, options = [], label, icon: Icon, align = 'up', badge }) => {
  const [open, setOpen] = useState(false);
  const selectedOption = (options && options.find(o => String(o.value) === String(value))) || (options && options[0]) || { label: '', value: '' };

  return (
    <div className="relative space-y-1.5 w-full">
      {label && (
        <div className="flex items-center justify-between">
          <label className="text-[10px] font-black uppercase tracking-[0.16em] text-zinc-400 flex items-center gap-1.5">
            {Icon && <Icon className="w-3.5 h-3.5 text-zinc-400" />}
            <span>{label}</span>
          </label>
          {badge && (
            <span className="text-[9px] font-mono text-zinc-500">{badge}</span>
          )}
        </div>
      )}
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className={cn(
          "w-full h-[38px] flex items-center justify-between bg-zinc-900 border border-white/10 hover:border-white/20 rounded-xl px-3 text-xs text-white transition-all select-none cursor-pointer",
          open && "border-[#c8f135]/80 shadow-[0_0_20px_rgba(200,241,53,0.2)] bg-zinc-800"
        )}
      >
        <span className="truncate font-semibold flex items-center gap-2">
          {selectedOption.icon && <span className="shrink-0">{selectedOption.icon}</span>}
          <span className="truncate">{selectedOption.label}</span>
        </span>
        <ChevronDown size={14} className={cn("text-zinc-400 transition-transform duration-200 shrink-0", open && "rotate-180")} />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-[240] bg-black/40" onClick={() => setOpen(false)} />
          <div 
            className={cn(
              "absolute left-0 right-0 z-[250] bg-[#12141d] border border-zinc-700/90 rounded-2xl shadow-[0_25px_80px_rgba(0,0,0,1)] py-1.5 overflow-hidden max-h-64 overflow-y-auto custom-scrollbar",
              align === 'down' ? "top-full mt-1.5" : "bottom-full mb-1.5"
            )}
            style={{ backgroundColor: '#12141d' }}
          >
            {options.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={cn(
                  "w-full text-left px-3.5 py-2.5 text-xs font-semibold flex items-center justify-between transition-all border-b border-white/[0.04] last:border-0 cursor-pointer select-none bg-[#12141d]",
                  String(opt.value) === String(value)
                    ? "bg-[#c8f135]/20 text-[#c8f135] font-bold"
                    : "text-zinc-200 hover:bg-zinc-800 hover:text-white"
                )}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {opt.icon && <span className="text-sm shrink-0">{opt.icon}</span>}
                  <div className="flex flex-col min-w-0">
                    <span className="truncate text-white font-medium">{opt.label}</span>
                    {opt.desc && <span className="text-[10px] text-zinc-400 font-normal truncate mt-0.5">{opt.desc}</span>}
                  </div>
                </div>
                {String(opt.value) === String(value) && (
                  <Check size={14} className="text-[#c8f135] shrink-0 ml-2" />
                )}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
});

GlassSelect.displayName = 'GlassSelect';

