import React, { useState, useRef, useEffect, useId } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronUp, Clock, Minus, Plus, Check } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { Pill3DIcon } from './Pill3DIcon';

const SPRING_POP = { type: 'spring', stiffness: 480, damping: 30, mass: 0.75 };
const SPRING_NUM = { type: 'spring', stiffness: 520, damping: 28, mass: 0.6 };

/**
 * DurationPickerPill — opens UPWARD directly above the timing pill (top-wise).
 * Features:
 * - True +1s / -1s stepping from whatever value is currently selected (e.g. 10 -> 11 -> 12)
 *   on continuous-range engines, or discrete option stepping on fixed-step engines (like MAYA).
 * - Smooth directional odometer roll animation on the number readout.
 * - Tactile 1s-resolution range slider + quick-pick preset chips with spring tap physics.
 */
export function DurationPickerPill({
  value,
  onChange,
  options = [],
  min,
  max,
  stepByOne = true,
  menuTitle = 'Clip Duration',
  disabled = false,
  className = '',
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [direction, setDirection] = useState(1);
  const [pos, setPos] = useState({ bottom: '80px', left: '12px', width: '296px' });
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const menuId = useId();

  const normalized = options
    .map((opt) => {
      if (typeof opt === 'object' && opt !== null) {
        const numVal = Number(opt.value ?? opt.id);
        return {
          value: Number.isFinite(numVal) ? numVal : opt.value,
          shortLabel: opt.shortLabel || `${opt.value}s`,
          label: opt.label || `${opt.value} seconds`,
        };
      }
      const numVal = Number(opt);
      return {
        value: Number.isFinite(numVal) ? numVal : opt,
        shortLabel: `${opt}s`,
        label: `${opt} seconds`,
      };
    })
    .filter((o) => Number.isFinite(Number(o.value)));

  const optionValues = normalized.map((o) => Number(o.value));
  const minVal =
    typeof min === 'number' && Number.isFinite(min)
      ? min
      : optionValues.length
        ? Math.min(...optionValues)
        : 4;
  const maxVal =
    typeof max === 'number' && Number.isFinite(max)
      ? max
      : optionValues.length
        ? Math.max(...optionValues)
        : 15;

  const rawNum = Math.round(Number(value));
  const currentVal = Number.isFinite(rawNum)
    ? Math.max(minVal, Math.min(maxVal, rawNum))
    : minVal;

  const currentOptIdx = Math.max(
    0,
    optionValues.findIndex((v) => v === currentVal)
  );

  const hapticTick = () => {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(8);
      }
    } catch {
      /* ignore unsupported haptic */
    }
  };

  const commitValue = (nextVal) => {
    const clamped = Math.max(minVal, Math.min(maxVal, Math.round(Number(nextVal))));
    if (!Number.isFinite(clamped) || clamped === currentVal) return;
    setDirection(clamped > currentVal ? 1 : -1);
    hapticTick();
    onChange(clamped);
  };

  const handleStep = (delta) => {
    if (stepByOne) {
      commitValue(currentVal + delta);
      return;
    }
    if (!optionValues.length) return;
    const nextIdx = Math.max(0, Math.min(optionValues.length - 1, currentOptIdx + delta));
    commitValue(optionValues[nextIdx]);
  };

  const canDecrement = stepByOne ? currentVal > minVal : currentOptIdx > 0;
  const canIncrement = stepByOne ? currentVal < maxVal : currentOptIdx < optionValues.length - 1;

  const sliderMin = stepByOne ? minVal : 0;
  const sliderMax = stepByOne ? maxVal : Math.max(0, optionValues.length - 1);
  const sliderVal = stepByOne ? currentVal : currentOptIdx;
  const progressPct =
    sliderMax > sliderMin
      ? Math.max(0, Math.min(100, ((sliderVal - sliderMin) / (sliderMax - sliderMin)) * 100))
      : 100;

  const updatePosition = () => {
    if (!triggerRef.current || typeof window === 'undefined') return;
    const rect = triggerRef.current.getBoundingClientRect();
    const desiredWidth = 300;
    const finalWidth = Math.min(desiredWidth, window.innerWidth - 20);
    let left = rect.left + rect.width / 2 - finalWidth / 2;
    if (left + finalWidth > window.innerWidth - 10) {
      left = Math.max(10, window.innerWidth - finalWidth - 10);
    }
    if (left < 10) left = 10;

    setPos({
      bottom: `${Math.max(12, window.innerHeight - rect.top + 8)}px`,
      left: `${left}px`,
      width: `${finalWidth}px`,
    });
  };

  const handleToggle = (e) => {
    e.stopPropagation();
    if (disabled) return;
    if (!isOpen) updatePosition();
    setIsOpen((prev) => !prev);
  };

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
        triggerRef.current?.focus({ preventScroll: true });
      }
    };
    const handleResize = () => setIsOpen(false);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleResize, { passive: true });
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleResize);
    };
  }, [isOpen]);

  return (
    <div className={cn('relative w-auto shrink-0', className)}>
      <motion.button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        whileTap={{ scale: 0.94 }}
        onClick={handleToggle}
        aria-label={menuTitle}
        aria-expanded={isOpen}
        aria-controls={isOpen ? menuId : undefined}
        className={cn(
          'min-h-[34px] sm:min-h-[30px] h-[34px] sm:h-[30px] px-2 rounded-full bg-neutral-900/95 border text-[10.5px] font-semibold transition-colors flex items-center justify-between gap-1 cursor-pointer text-left select-none whitespace-nowrap touch-manipulation focus-visible:ring-2 focus-visible:ring-cyan-400/70 focus-visible:outline-none',
          isOpen
            ? 'border-cyan-400/65 bg-cyan-400/15 text-white shadow-lg'
            : 'border-white/[0.12] hover:border-white/25 text-neutral-100',
          'disabled:cursor-not-allowed disabled:opacity-50'
        )}
      >
        <span className="shrink-0 flex items-center">
          <Pill3DIcon tone="cyan" icon={Clock} />
        </span>
        <span className="text-[10.5px] font-semibold tabular-nums">
          {currentVal}s
        </span>
        <ChevronUp
          size={10}
          className={cn(
            'text-neutral-400 transition-transform duration-150 shrink-0 -mr-0.5',
            isOpen ? 'rotate-180 text-cyan-300' : ''
          )}
        />
      </motion.button>

      {createPortal(
        <AnimatePresence>
          {isOpen && !disabled && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.14 }}
                className="fixed inset-0 z-[9998] bg-black/45 touch-manipulation"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsOpen(false);
                }}
              />
              <motion.div
                ref={menuRef}
                id={menuId}
                role="dialog"
                aria-label={menuTitle}
                initial={{ opacity: 0, y: 12, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.96 }}
                transition={SPRING_POP}
                onClick={(e) => e.stopPropagation()}
                style={{
                  position: 'fixed',
                  bottom: pos.bottom,
                  left: pos.left,
                  width: pos.width,
                  transformOrigin: 'bottom center',
                }}
                className="z-[9999] bg-[#121621] border border-white/20 rounded-2xl p-3.5 shadow-[0_24px_64px_rgba(0,0,0,0.95)] ring-1 ring-cyan-400/20 select-none space-y-3"
              >
                {/* Header */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Pill3DIcon tone="cyan" icon={Clock} />
                    <span className="text-[10.5px] font-bold uppercase tracking-wider text-neutral-300 truncate">
                      {menuTitle}
                    </span>
                  </div>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.92 }}
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsOpen(false);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#c8f135]/15 hover:bg-[#c8f135]/25 border border-[#c8f135]/40 text-[#d9ff52] text-[10px] font-bold cursor-pointer touch-manipulation"
                  >
                    <Check size={10} strokeWidth={3} />
                    <span>Done</span>
                  </motion.button>
                </div>

                {/* Tactile Center Stepper with Animated Rolling Number */}
                <div className="flex items-center justify-between gap-3 px-2 py-2 rounded-xl bg-black/40 border border-white/[0.08]">
                  <motion.button
                    type="button"
                    disabled={!canDecrement}
                    whileTap={canDecrement ? { scale: 0.84 } : undefined}
                    transition={SPRING_NUM}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleStep(-1);
                    }}
                    aria-label="Decrease duration by 1 second"
                    className="size-10 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] active:bg-cyan-400/25 disabled:opacity-30 border border-white/15 flex items-center justify-center text-white transition-colors cursor-pointer touch-manipulation"
                  >
                    <Minus size={16} strokeWidth={2.75} />
                  </motion.button>

                  <div className="relative h-9 flex-1 flex items-center justify-center overflow-hidden">
                    <AnimatePresence mode="popLayout" initial={false} custom={direction}>
                      <motion.div
                        key={currentVal}
                        custom={direction}
                        initial={{ opacity: 0, y: direction > 0 ? 16 : -16, scale: 0.88 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: direction > 0 ? -16 : 16, scale: 0.88 }}
                        transition={SPRING_NUM}
                        className="flex items-baseline gap-0.5 font-mono tabular-nums"
                      >
                        <span className="text-2xl font-black tracking-tight text-white">
                          {currentVal}
                        </span>
                        <span className="text-xs font-bold text-cyan-300">sec</span>
                      </motion.div>
                    </AnimatePresence>
                  </div>

                  <motion.button
                    type="button"
                    disabled={!canIncrement}
                    whileTap={canIncrement ? { scale: 0.84 } : undefined}
                    transition={SPRING_NUM}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleStep(1);
                    }}
                    aria-label="Increase duration by 1 second"
                    className="size-10 rounded-xl bg-cyan-400/15 hover:bg-cyan-400/25 active:bg-cyan-400/35 disabled:opacity-30 border border-cyan-400/40 flex items-center justify-center text-cyan-200 transition-colors cursor-pointer touch-manipulation"
                  >
                    <Plus size={16} strokeWidth={2.75} />
                  </motion.button>
                </div>

                {/* Smooth Interactive Range Slider */}
                {sliderMax > sliderMin && (
                  <div className="space-y-1.5 px-0.5">
                    <div className="relative flex items-center h-7">
                      <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden pointer-events-none">
                        <motion.div
                          className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-[#a8f542] to-[#c8f135]"
                          animate={{ width: `${progressPct}%` }}
                          transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                        />
                      </div>
                      <input
                        type="range"
                        min={sliderMin}
                        max={sliderMax}
                        step={1}
                        value={sliderVal}
                        onChange={(e) => {
                          const raw = Number(e.target.value);
                          commitValue(stepByOne ? raw : optionValues[raw]);
                        }}
                        aria-label="Clip duration slider"
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer touch-manipulation"
                      />
                      <motion.span
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 size-5 rounded-full bg-white border-2 border-cyan-400 shadow-[0_0_12px_rgba(34,211,238,0.7)]"
                        animate={{ left: `${progressPct}%` }}
                        transition={{ type: 'spring', stiffness: 500, damping: 32 }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[9.5px] font-mono text-neutral-500 tabular-nums">
                      <span>{minVal}s</span>
                      <span className="text-neutral-400">
                        {stepByOne ? 'Tap + / − for 1s steps' : 'Preset steps'}
                      </span>
                      <span>{maxVal}s</span>
                    </div>
                  </div>
                )}

                {/* Quick-pick Presets (tap to jump, then fine-tune with +1 / -1) */}
                {normalized.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-2 border-t border-white/[0.08]">
                    {normalized.map((opt) => {
                      const isSelected = Number(opt.value) === currentVal;
                      return (
                        <motion.button
                          key={String(opt.value)}
                          type="button"
                          whileTap={{ scale: 0.9 }}
                          transition={SPRING_NUM}
                          aria-pressed={isSelected}
                          onClick={(e) => {
                            e.stopPropagation();
                            commitValue(Number(opt.value));
                          }}
                          className={cn(
                            'min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold tabular-nums border transition-colors cursor-pointer touch-manipulation',
                            isSelected
                              ? 'bg-cyan-400/20 border-cyan-400/75 text-cyan-200 shadow-[0_0_12px_rgba(34,211,238,0.22)]'
                              : 'bg-white/[0.05] border-white/[0.1] text-neutral-300 hover:bg-white/[0.12] hover:text-white'
                          )}
                        >
                          {opt.shortLabel}
                        </motion.button>
                      );
                    })}
                  </div>
                )}
              </motion.div>
            </>
          )}
        </AnimatePresence>,
        triggerRef.current?.closest('dialog.campaign-sheet') || document.body
      )}
    </div>
  );
}

export default DurationPickerPill;
