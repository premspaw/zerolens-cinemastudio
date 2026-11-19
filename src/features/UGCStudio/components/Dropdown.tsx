import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';

export interface DropdownOption {
  value: string;
  label: string;
  badge?: string;
}

interface DropdownProps {
  label?: string;
  value: string;
  options: Array<string | DropdownOption>;
  onChange: (val: any) => void;
  icon?: any;
  className?: string;
  triggerClassName?: string;
  direction?: 'up' | 'down' | 'auto';
  menuWidth?: number;
  ariaLabel?: string;
}

export const Dropdown = ({
  label,
  value,
  options,
  onChange,
  icon: Icon,
  className = '',
  triggerClassName = '',
  direction = 'auto',
  menuWidth,
  ariaLabel,
}: DropdownProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [pos, setPos] = useState<{
    top?: string;
    bottom?: string;
    left: string;
    width: string;
  }>({ left: '0px', width: '160px' });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const normalizedOptions: DropdownOption[] = options.map((opt) =>
    typeof opt === 'string' ? { value: opt, label: opt } : opt
  );
  const selectedOption = normalizedOptions.find((opt) => opt.value === value);
  const displayLabel = selectedOption ? selectedOption.label : value;

  const toggleDropdown = () => {
    if (!isOpen && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      const maxViewportWidth = window.innerWidth - 16;
      const desiredWidth = Math.min(maxViewportWidth, Math.max(menuWidth || 176, rect.width));
      let left = rect.left;
      if (left + desiredWidth > window.innerWidth - 8) {
        left = window.innerWidth - desiredWidth - 8;
      }
      if (left < 8) {
        left = 8;
      }

      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;
      const estimatedMenuHeight = Math.min(240, normalizedOptions.length * 36 + 12);

      const openUp =
        direction === 'up'
          ? spaceAbove >= Math.min(estimatedMenuHeight, 140) || spaceAbove > spaceBelow
          : direction === 'down'
            ? spaceBelow < estimatedMenuHeight && spaceAbove > spaceBelow
            : spaceBelow < estimatedMenuHeight && spaceAbove > spaceBelow;

      if (openUp) {
        setPos({
          bottom: `${window.innerHeight - rect.top + 6}px`,
          left: `${left}px`,
          width: `${desiredWidth}px`,
        });
      } else {
        setPos({
          top: `${rect.bottom + 6}px`,
          left: `${left}px`,
          width: `${desiredWidth}px`,
        });
      }
    }
    setIsOpen((prev) => !prev);
  };

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (
        triggerRef.current &&
        !triggerRef.current.contains(e.target as Node) &&
        (!menuRef.current || !menuRef.current.contains(e.target as Node))
      ) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    const handleScroll = (e: Event) => {
      if (menuRef.current && menuRef.current.contains(e.target as Node)) return;
      setIsOpen(false);
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleScroll, { capture: true, passive: true });
    window.addEventListener('resize', handleScroll, { passive: true });

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleScroll, { capture: true });
      window.removeEventListener('resize', handleScroll);
    };
  }, [isOpen]);

  return (
    <div className={`relative flex flex-col gap-1 min-w-0 font-sans ${className}`}>
      {label && (
        <label className="text-[10px] font-medium text-neutral-400 truncate block">
          {label}
        </label>
      )}
      <div className="relative">
        <button
          ref={triggerRef}
          type="button"
          onClick={toggleDropdown}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          aria-label={ariaLabel || label || displayLabel}
          className={`w-full h-8 flex items-center justify-between gap-1.5 rounded-lg border px-2 text-[11px] font-medium transition-colors cursor-pointer touch-manipulation outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135]/25 ${
            isOpen
              ? 'border-[#c8f135]/45 bg-[#c8f135]/10 text-[#c8f135]'
              : 'border-white/[0.08] bg-neutral-900 text-neutral-200 hover:bg-neutral-800/90 hover:border-white/20'
          } ${triggerClassName}`}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            {Icon && <Icon size={12} className="text-[#c8f135] shrink-0" />}
            <span className="truncate">{displayLabel}</span>
          </div>
          <ChevronDown
            size={12}
            className={`shrink-0 transition-transform duration-150 ${
              isOpen ? 'rotate-180 text-[#c8f135]' : 'text-neutral-400'
            }`}
          />
        </button>

        {isOpen &&
          createPortal(
            <>
              <div className="fixed inset-0 z-[9998]" onClick={() => setIsOpen(false)} />
              <div
                ref={menuRef}
                role="listbox"
                style={{
                  position: 'fixed',
                  top: pos.top,
                  bottom: pos.bottom,
                  left: pos.left,
                  width: pos.width,
                }}
                className="z-[9999] rounded-xl border border-white/[0.1] bg-neutral-950/[0.98] shadow-[0_18px_48px_rgba(0,0,0,0.75)] overflow-hidden backdrop-blur-2xl ring-1 ring-white/[0.04] font-sans"
              >
                <div className="max-h-60 overflow-y-auto overscroll-contain custom-scrollbar p-1 space-y-0.5">
                  {normalizedOptions.map((opt) => {
                    const isSelected = value === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => {
                          onChange(opt.value);
                          setIsOpen(false);
                        }}
                        className={`w-full flex items-center justify-between gap-2 text-left px-2.5 py-2 text-xs font-medium transition-colors rounded-lg cursor-pointer touch-manipulation ${
                          isSelected
                            ? 'bg-[#c8f135]/12 text-[#c8f135] font-semibold'
                            : 'text-neutral-200 hover:bg-white/[0.06] hover:text-white'
                        }`}
                      >
                        <span className="truncate">{opt.label}</span>
                        <span className="flex items-center gap-1.5 shrink-0">
                          {opt.badge && (
                            <span
                              className={`text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded-md ${
                                isSelected
                                  ? 'bg-[#c8f135]/20 text-[#c8f135]'
                                  : 'bg-white/[0.06] text-neutral-400'
                              }`}
                            >
                              {opt.badge}
                            </span>
                          )}
                          {isSelected && <Check className="size-3.5 text-[#c8f135] shrink-0" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>,
            document.body
          )}
      </div>
    </div>
  );
};
