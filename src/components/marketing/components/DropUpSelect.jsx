import React, { useState, useRef, useEffect, useId } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check } from 'lucide-react';
import { cn } from '../../../lib/utils';
import CoinIcon from '../../common/CoinIcon';

function DropUpSelect({
  value,
  onChange,
  options = [],
  placeholder = "Select",
  accentColor = "lime",
  className = "",
  triggerClassName = "",
  minMenuWidth = 220,
  compact = false,
  triggerIcon = null,
  menuTitle = "",
  ariaLabel = "",
  ariaDescribedBy,
  placement = 'auto',
  disabled = false,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const menuId = useId();
  const [pos, setPos] = useState({ top: null, bottom: '0px', left: '0px', width: 'auto', maxHeight: '280px' });
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const openedAtRef = useRef(0);

  const normalizedOptions = options.map(opt => {
    if (typeof opt === 'object' && opt !== null) {
      const resolvedLabel = opt.label !== undefined ? opt.label : (opt.name !== undefined ? opt.name : String(opt.id || opt.value));
      return {
        value: opt.id !== undefined ? opt.id : opt.value,
        label: resolvedLabel,
        shortLabel: opt.shortLabel || resolvedLabel,
        icon: opt.icon || null,
        badge: opt.badge || null,
        cost: opt.cost !== undefined ? opt.cost : null,
        desc: opt.desc || null,
      };
    }
    return {
      value: opt,
      label: String(opt),
      shortLabel: String(opt),
      icon: null,
      badge: null,
      cost: null,
      desc: null,
    };
  });

  const selected = normalizedOptions.find(o => o.value === value || String(o.value) === String(value)) || normalizedOptions[0];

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

    const headerAllowance = menuTitle ? 36 : 14;
    const availableAbove = rect.top - 14;
    const availableBelow = window.innerHeight - rect.bottom - 14;
    const openDownward = placement === 'down'
      || (placement === 'auto' && availableAbove < 180 && availableBelow > availableAbove);

    if (openDownward) {
      const maxHeight = Math.max(placement === 'down' ? 0 : 140, Math.min(320, availableBelow - headerAllowance));
      setPos({
        top: `${Math.max(10, rect.bottom + 6)}px`,
        bottom: null,
        left: `${left}px`,
        width: `${finalWidth}px`,
        maxHeight: `${maxHeight}px`,
      });
    } else {
      const maxHeight = Math.max(placement === 'up' ? 0 : 140, Math.min(320, availableAbove - headerAllowance));
      setPos({
        top: null,
        bottom: `${Math.max(10, window.innerHeight - rect.top + 6)}px`,
        left: `${left}px`,
        width: `${finalWidth}px`,
        maxHeight: `${maxHeight}px`,
      });
    }
  };

  const toggleDropdown = (event) => {
    event?.stopPropagation?.();
    if (!isOpen) {
      openedAtRef.current = Date.now();
      updatePosition();
      if (event.detail === 0) {
        requestAnimationFrame(() => {
          const selectedOption = menuRef.current?.querySelector('[aria-pressed="true"]');
          (selectedOption || menuRef.current?.querySelector('button'))?.focus();
        });
      }
    }
    setIsOpen(prev => !prev);
  };

  useEffect(() => {
    if (!isOpen) return;
    if (disabled) {
      setIsOpen(false);
      return;
    }

    const handleOutsidePointer = (e) => {
      if (Date.now() - openedAtRef.current < 250) return;
      if (
        triggerRef.current && !triggerRef.current.contains(e.target) &&
        menuRef.current && !menuRef.current.contains(e.target)
      ) {
        setIsOpen(false);
      }
    };

    const handleExternalScroll = (e) => {
      // Never close when scrolling inside the menu itself or during mobile tap/momentum right after opening
      if (Date.now() - openedAtRef.current < 350) return;
      if (menuRef.current && (menuRef.current === e.target || menuRef.current.contains(e.target))) {
        return;
      }
      if (triggerRef.current && e.target?.contains?.(triggerRef.current)) {
        return;
      }
      setIsOpen(false);
    };

    const handleResize = () => {
      // Mobile browser address-bar show/hide triggers resize right as a user taps a pill — reposition instead of closing!
      if (Date.now() - openedAtRef.current < 500) {
        updatePosition();
        return;
      }
      updatePosition();
    };
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        if (triggerRef.current?.closest('dialog.campaign-sheet')) event.preventDefault();
        setIsOpen(false);
        triggerRef.current?.focus({ preventScroll: true });
      }
    };

    document.addEventListener('pointerdown', handleOutsidePointer);
    document.addEventListener('keydown', handleEscape);
    window.addEventListener('scroll', handleExternalScroll, { capture: true, passive: true });
    window.addEventListener('resize', handleResize, { passive: true });

    return () => {
      document.removeEventListener('pointerdown', handleOutsidePointer);
      document.removeEventListener('keydown', handleEscape);
      window.removeEventListener('scroll', handleExternalScroll, { capture: true });
      window.removeEventListener('resize', handleResize);
    };
  }, [isOpen, disabled]);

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
    <div className={cn("relative", compact ? "w-auto shrink-0" : "w-full", className)}>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={toggleDropdown}
        onKeyDown={(event) => {
          if (!isOpen && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
            event.preventDefault();
            event.currentTarget.click();
          }
        }}
        aria-label={ariaLabel || menuTitle || placeholder}
        aria-describedby={ariaDescribedBy}
        aria-expanded={isOpen}
        aria-controls={isOpen ? menuId : undefined}
        className={cn(
          compact
            ? "min-h-[34px] sm:min-h-[30px] h-[34px] sm:h-[30px] px-2 rounded-full bg-neutral-900/95 border text-[10.5px] font-semibold transition-colors flex items-center justify-between gap-1 cursor-pointer text-left select-none whitespace-nowrap touch-manipulation focus-visible:ring-2 focus-visible:ring-[#c8f135]/60 focus-visible:outline-none"
            : "w-full bg-neutral-900/90 border rounded-xl px-3 py-2.5 text-xs font-semibold transition-colors flex items-center justify-between gap-2 cursor-pointer text-left select-none touch-manipulation focus-visible:ring-2 focus-visible:ring-[#c8f135]/60 focus-visible:outline-none",
          isOpen ? `${theme.activeBorder} ${theme.activeBg} text-neutral-100 shadow-lg` : "border-white/[0.12] hover:border-white/25 text-neutral-100",
          'disabled:cursor-not-allowed disabled:opacity-50',
          triggerClassName
        )}
      >
        <div className={cn("flex items-center min-w-0 flex-1 truncate", compact ? "gap-1" : "gap-1.5")}>
          {(triggerIcon || selected?.icon) && (
            <span className="shrink-0 flex items-center">{triggerIcon || selected.icon}</span>
          )}
          <span className={cn("truncate", compact ? "text-[10.5px] font-semibold" : "text-xs font-semibold")}>
            {compact ? (selected?.shortLabel || placeholder) : (selected?.label || placeholder)}
          </span>
          {!compact && selected?.badge && (
            <span className={cn("text-[9px] font-semibold px-1.5 py-0.5 rounded-md border shrink-0", theme.badge)}>
              {selected.badge}
            </span>
          )}
          {!compact && selected?.cost !== undefined && selected?.cost !== null && (
            <span className="inline-flex items-center gap-1 text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded-md bg-white/[0.05] border border-white/[0.08] text-neutral-300 shrink-0">
              <CoinIcon size={11} />
              {selected.cost}
            </span>
          )}
        </div>
        <ChevronDown
          size={compact ? 10 : 14}
          className={cn(
            "text-neutral-400 transition-transform duration-150 shrink-0",
            compact ? "-mr-0.5" : "",
            isOpen ? "rotate-180 text-neutral-100" : ""
          )}
        />
      </button>

      {isOpen && !disabled && createPortal(
        <>
          <div
            className="fixed inset-0 z-[9998] bg-black/45 touch-manipulation"
            onClick={(e) => {
              e.stopPropagation();
              setIsOpen(false);
            }}
          />
          <div
            ref={menuRef}
            id={menuId}
            role="group"
            aria-label={menuTitle || ariaLabel || placeholder}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(event) => {
              if (!['ArrowDown', 'ArrowUp', 'Home', 'End', 'Tab'].includes(event.key)) return;
              if (event.key === 'Tab') {
                setIsOpen(false);
                triggerRef.current?.focus({ preventScroll: true });
                return;
              }
              event.preventDefault();
              const buttons = Array.from(event.currentTarget.querySelectorAll('button'));
              const index = buttons.indexOf(document.activeElement);
              const next = { Home: 0, End: buttons.length - 1, ArrowDown: index + 1, ArrowUp: index - 1 }[event.key];
              buttons[Math.min(buttons.length - 1, Math.max(0, next))]?.focus();
            }}
            style={{
              position: 'fixed',
              ...(pos.top ? { top: pos.top } : { bottom: pos.bottom }),
              left: pos.left,
              width: pos.width,
              backgroundColor: '#151822',
            }}
            className={cn(
              "z-[9999] bg-[#151822] border border-white/20 rounded-2xl shadow-[0_24px_64px_rgba(0,0,0,0.95)] overflow-hidden ring-1 ring-white/10 p-1.5",
              theme.ring
            )}
          >
            {menuTitle && (
              <div className="px-2.5 pt-1 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-neutral-400 border-b border-white/[0.08] mb-1">
                {menuTitle}
              </div>
            )}
            <div
              style={{ maxHeight: pos.maxHeight }}
              className="overflow-y-auto overscroll-contain touch-pan-y custom-scrollbar space-y-1"
            >
              {normalizedOptions.map((opt) => {
                const isSelected = opt.value === value || String(opt.value) === String(value);
                return (
                  <button
                    key={String(opt.value)}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={(e) => {
                      e.stopPropagation();
                      onChange(opt.value);
                      setIsOpen(false);
                      triggerRef.current?.focus({ preventScroll: true });
                    }}
                    className={cn(
                      "w-full min-h-[42px] sm:min-h-[38px] flex items-center justify-between gap-2 px-3 py-2.5 sm:py-2 rounded-xl text-left transition-colors cursor-pointer touch-manipulation group focus-visible:ring-2 focus-visible:ring-[#c8f135]/60 focus-visible:outline-none",
                      isSelected
                        ? `${theme.activeBg} ${theme.activeText} font-semibold border border-[#c8f135]/35`
                        : "hover:bg-white/[0.08] text-neutral-100 hover:text-white border border-transparent"
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        {opt.icon && <span className="shrink-0 flex items-center">{opt.icon}</span>}
                        <span className="text-xs font-semibold truncate">{opt.label}</span>
                        {opt.badge && (
                          <span className={cn("text-[9px] font-semibold px-1.5 py-0.5 rounded-md border shrink-0", theme.badge)}>
                            {opt.badge}
                          </span>
                        )}
                        {opt.cost !== undefined && opt.cost !== null && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded-md bg-white/[0.05] border border-white/[0.08] text-[#c8f135] shrink-0">
                            <CoinIcon size={11} />
                            {opt.cost}
                          </span>
                        )}
                      </div>
                      {opt.desc && (
                        <p className="text-[10.5px] text-neutral-300 leading-snug line-clamp-2 mt-0.5">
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
        triggerRef.current?.closest("dialog.campaign-sheet") || document.body
      )}
    </div>
  );
}

export { DropUpSelect };
export default DropUpSelect;
