import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ChevronUp, ChevronDown, Check } from 'lucide-react';
import { cn } from '../../../lib/utils';

function DropUpSelect({
  value,
  onChange,
  options = [],
  placeholder = "Select",
  accentColor = "lime",
  className = "",
  triggerClassName = "",
  minMenuWidth = 220,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [pos, setPos] = useState({ bottom: '0px', left: '0px', width: 'auto', maxHeight: '280px' });
  const triggerRef = useRef(null);
  const menuRef = useRef(null);

  // Normalize options to a standard shape
  const normalizedOptions = options.map(opt => {
    if (typeof opt === 'object' && opt !== null) {
      return {
        value: opt.id !== undefined ? opt.id : opt.value,
        label: opt.label !== undefined ? opt.label : (opt.name !== undefined ? opt.name : String(opt.id || opt.value)),
        icon: opt.icon || null,
        badge: opt.badge || null,
        cost: opt.cost !== undefined ? opt.cost : null,
        desc: opt.desc || null,
      };
    }
    return {
      value: opt,
      label: String(opt),
      icon: null,
      badge: null,
      cost: null,
      desc: null,
    };
  });

  const selected = normalizedOptions.find(o => o.value === value) || normalizedOptions[0];

  const updatePosition = () => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const menuWidth = Math.max(minMenuWidth, rect.width);
    const finalWidth = Math.min(menuWidth, window.innerWidth - 20);
    
    let left = rect.left;
    if (left + finalWidth > window.innerWidth - 10) {
      left = Math.max(10, window.innerWidth - finalWidth - 10);
    }
    if (left < 10) left = 10;

    const availableHeight = rect.top - 16;
    const maxHeight = Math.max(140, Math.min(300, availableHeight));

    setPos({
      bottom: `${Math.max(10, window.innerHeight - rect.top + 6)}px`,
      left: `${left}px`,
      width: `${finalWidth}px`,
      maxHeight: `${maxHeight}px`,
    });
  };

  const toggleDropdown = () => {
    if (!isOpen) {
      updatePosition();
    }
    setIsOpen(prev => !prev);
  };

  useEffect(() => {
    if (!isOpen) return;

    const handleOutsideClick = (e) => {
      if (
        triggerRef.current && !triggerRef.current.contains(e.target) &&
        menuRef.current && !menuRef.current.contains(e.target)
      ) {
        setIsOpen(false);
      }
    };

    const handleScrollOrResize = () => {
      setIsOpen(false);
    };

    document.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('scroll', handleScrollOrResize, { capture: true, passive: true });
    window.addEventListener('resize', handleScrollOrResize, { passive: true });

    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('scroll', handleScrollOrResize, { capture: true });
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [isOpen]);

  const colorStyles = {
    lime: {
      activeBorder: 'border-lime-400/60',
      activeText: 'text-lime-400',
      activeBg: 'bg-lime-400/10',
      badge: 'bg-lime-400/15 text-lime-400 border-lime-400/30',
      ring: 'shadow-lime-400/10',
      check: 'text-lime-400',
    },
    fuchsia: {
      activeBorder: 'border-fuchsia-500/60',
      activeText: 'text-fuchsia-400',
      activeBg: 'bg-fuchsia-500/10',
      badge: 'bg-fuchsia-500/15 text-fuchsia-400 border-fuchsia-500/30',
      ring: 'shadow-fuchsia-500/10',
      check: 'text-fuchsia-400',
    },
    pink: {
      activeBorder: 'border-pink-500/60',
      activeText: 'text-pink-400',
      activeBg: 'bg-pink-500/10',
      badge: 'bg-pink-500/15 text-pink-400 border-pink-500/30',
      ring: 'shadow-pink-500/10',
      check: 'text-pink-400',
    },
    cyan: {
      activeBorder: 'border-cyan-400/60',
      activeText: 'text-cyan-400',
      activeBg: 'bg-cyan-400/10',
      badge: 'bg-cyan-400/15 text-cyan-400 border-cyan-400/30',
      ring: 'shadow-cyan-400/10',
      check: 'text-cyan-400',
    },
    blue: {
      activeBorder: 'border-blue-500/60',
      activeText: 'text-blue-400',
      activeBg: 'bg-blue-500/10',
      badge: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
      ring: 'shadow-blue-500/10',
      check: 'text-blue-400',
    },
  };
  const theme = colorStyles[accentColor] || colorStyles.lime;

  return (
    <div className={cn("relative w-full", className)}>
      <button
        ref={triggerRef}
        type="button"
        onClick={toggleDropdown}
        className={cn(
          "w-full bg-neutral-900 border rounded-xl px-2.5 py-2 text-xs font-bold transition-colors flex items-center justify-between gap-1.5 cursor-pointer text-left select-none focus-visible:ring-2 focus-visible:ring-[#c8f135]/60 focus-visible:outline-none",
          isOpen ? `${theme.activeBorder} ${theme.activeBg} text-neutral-100 shadow-lg` : "border-white/[0.08] hover:border-white/20 text-neutral-100",
          triggerClassName
        )}
      >
        <div className="flex items-center gap-1.5 min-w-0 flex-1 truncate">
          {selected?.icon && <span className="text-xs shrink-0">{selected.icon}</span>}
          <span className="truncate text-xs font-bold">{selected?.label || placeholder}</span>
          {selected?.badge && (
            <span className={cn("text-[7.5px] font-black px-1.5 py-0.5 rounded border uppercase shrink-0", theme.badge)}>
              {selected.badge}
            </span>
          )}
          {selected?.cost !== undefined && selected?.cost !== null && (
            <span className="text-[8.5px] font-mono tabular-nums px-1 py-0.2 rounded bg-white/[0.05] border border-white/[0.08] text-neutral-300 shrink-0">
              {selected.cost} Cr
            </span>
          )}
        </div>
        <ChevronDown
          size={14}
          className={cn(
            "text-neutral-400 transition-transform duration-200 shrink-0",
            isOpen ? "rotate-180 text-neutral-100" : ""
          )}
        />
      </button>

      {isOpen && createPortal(
        <>
          <div
            className="fixed inset-0 z-[9998]"
            onClick={() => setIsOpen(false)}
          />
          <div
            ref={menuRef}
            style={{
              position: 'fixed',
              bottom: pos.bottom,
              left: pos.left,
              width: pos.width,
            }}
            className={cn(
              "z-[9999] bg-neutral-900/95 backdrop-blur-2xl border border-white/[0.08] rounded-2xl shadow-2xl overflow-hidden ring-1 ring-white/[0.06] p-1.5 animate-in fade-in zoom-in-95 duration-150",
              theme.ring
            )}
          >
            <div
              style={{ maxHeight: pos.maxHeight }}
              className="overflow-y-auto custom-scrollbar space-y-1"
            >
              {normalizedOptions.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={String(opt.value)}
                    type="button"
                    onClick={() => {
                      onChange(opt.value);
                      setIsOpen(false);
                    }}
                    className={cn(
                      "w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-left transition-colors cursor-pointer group focus-visible:ring-2 focus-visible:ring-[#c8f135]/60 focus-visible:outline-none",
                      isSelected
                        ? `${theme.activeBg} ${theme.activeText} font-bold border border-white/10`
                        : "hover:bg-white/[0.06] text-neutral-300 hover:text-neutral-100"
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        {opt.icon && <span className="text-sm shrink-0">{opt.icon}</span>}
                        <span className="text-xs truncate">{opt.label}</span>
                        {opt.badge && (
                          <span className={cn("text-[7.5px] font-black px-1.5 py-0.5 rounded border uppercase shrink-0", theme.badge)}>
                            {opt.badge}
                          </span>
                        )}
                        {opt.cost !== undefined && opt.cost !== null && (
                          <span className="text-[8px] font-mono tabular-nums px-1 py-0.5 rounded bg-white/[0.05] border border-white/[0.08] text-neutral-300 shrink-0">
                            {opt.cost} Cr
                          </span>
                        )}
                      </div>
                      {opt.desc && (
                        <p className="text-[8px] text-neutral-400 font-mono truncate mt-0.5 pl-0.5">
                          {opt.desc}
                        </p>
                      )}
                    </div>
                    {isSelected && (
                      <Check size={13} className={cn("shrink-0", theme.check)} />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </>,
        document.body
      )}
    </div>
  );
}

export { DropUpSelect };
export default DropUpSelect;
