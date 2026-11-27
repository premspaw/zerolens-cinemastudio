import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowUpRight, ChevronDown, ChevronUp } from 'lucide-react';
import { cn } from '../../lib/utils';

/**
 * ZeroLensFocusDial — Frameless, infinite 360° 3D rotating cinema lens barrel.
 * - Desktop (lg+): Vertical 3D cylindrical drum beside the showcase wall (wheel, click, arrows).
 * - Mobile (< lg): Touch-draggable horizontal 360° optical focus ring with live 1-to-1
 *   finger tracking, dense moving vernier ticks, center pointer lock, and snap physics.
 */
const TICKS_PER_STOP = 12;
const TICK_PITCH = 7; // Desktop: 12 × 7px = 84px exact pitch per focal stop
const STOP_PITCH = TICKS_PER_STOP * TICK_PITCH; // 84px
const VISIBLE_OFFSETS = [-3, -2, -1, 0, 1, 2, 3];
const TICK_HALF_SPAN = 18;

// Mobile horizontal optical barrel geometry
const MOBILE_TICKS_PER_STOP = 12;
const MOBILE_TICK_PITCH = 11; // 12 × 11px = 132px exact horizontal pitch per focal stop
const MOBILE_STOP_PITCH = MOBILE_TICKS_PER_STOP * MOBILE_TICK_PITCH; // 132px
const MOBILE_VISIBLE_OFFSETS = [-2, -1, 0, 1, 2];
const MOBILE_TICK_HALF_SPAN = 14;

function mod(n, m) {
  return ((n % m) + m) % m;
}

export default function ZeroLensFocusDial({
  categories = [],
  activeIndex = 0,
  onChangeIndex,
  onOpenFeature,
  onInteract,
}) {
  const wheelLockRef = useRef(0);
  const desktopBarrelRef = useRef(null);
  const count = categories.length;

  const [rotationStep, setRotationStep] = useState(activeIndex);

  // Mobile live touch-drag state (horizontal 1-to-1 lens ring glide)
  const [mobileDragPx, setMobileDragPx] = useState(0);
  const [isMobileDragging, setIsMobileDragging] = useState(false);
  const mobileGestureRef = useRef({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    lockedAxis: null, // 'x' | 'y' | null
    moved: false,
    dragPx: 0,
  });
  const suppressMobileTapRef = useRef(false);

  useEffect(() => {
    if (!count) return;
    setRotationStep((prev) => {
      const currentIdx = mod(prev, count);
      if (currentIdx === activeIndex) return prev;
      let delta = mod(activeIndex - currentIdx, count);
      if (delta > count / 2) delta -= count;
      return prev + delta;
    });
  }, [activeIndex, count]);

  const rotateBy = useCallback(
    (delta) => {
      if (!count || delta === 0) return;
      onInteract?.();
      setRotationStep((prev) => {
        const nextStep = prev + delta;
        const nextIdx = mod(nextStep, count);
        onChangeIndex?.(nextIdx);
        return nextStep;
      });
    },
    [count, onChangeIndex, onInteract]
  );

  // Desktop mouse-wheel rotation
  useEffect(() => {
    const el = desktopBarrelRef.current;
    if (!el) return undefined;

    const handleWheel = (event) => {
      if (Math.abs(event.deltaY) < 4) return;
      event.preventDefault();
      event.stopPropagation();
      const now = Date.now();
      if (now - wheelLockRef.current < 190) return;
      wheelLockRef.current = now;
      rotateBy(event.deltaY > 0 ? 1 : -1);
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [rotateBy]);

  // Mobile touch/pointer horizontal drag handlers (mimics turning a real camera lens ring)
  const handleMobilePointerDown = (e) => {
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
    onInteract?.();
    mobileGestureRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lockedAxis: null,
      moved: false,
      dragPx: 0,
    };
  };

  const handleMobilePointerMove = (e) => {
    const g = mobileGestureRef.current;
    if (!g.active || g.pointerId !== e.pointerId) return;

    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;

    if (!g.lockedAxis) {
      if (Math.hypot(dx, dy) < 6) return;
      if (Math.abs(dx) >= Math.abs(dy)) {
        g.lockedAxis = 'x';
        g.moved = true;
        setIsMobileDragging(true);
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore capture errors on synthetic pointer events
        }
      } else {
        // Vertical page scroll — yield immediately so page scroll feels 100% native
        g.lockedAxis = 'y';
        g.active = false;
        return;
      }
    }

    if (g.lockedAxis === 'x') {
      // Live continuous step crossing while dragging (infinite circular rotation under thumb)
      let residual = dx;
      const stepDelta = Math.trunc(-residual / MOBILE_STOP_PITCH);
      if (stepDelta !== 0) {
        g.startX -= stepDelta * MOBILE_STOP_PITCH;
        residual = e.clientX - g.startX;
        rotateBy(stepDelta);
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          try {
            navigator.vibrate(8);
          } catch {
            // Haptics optional
          }
        }
      }
      g.dragPx = residual;
      setMobileDragPx(residual);
    }
  };

  const finishMobilePointer = (e) => {
    const g = mobileGestureRef.current;
    if (!g.active || g.pointerId !== e.pointerId) return;
    g.active = false;
    try {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }

    if (g.moved) {
      // Snap to nearest stop if dragged past 28% of a focal stop
      const snapThreshold = MOBILE_STOP_PITCH * 0.28;
      if (g.dragPx <= -snapThreshold) {
        rotateBy(1);
      } else if (g.dragPx >= snapThreshold) {
        rotateBy(-1);
      }
      suppressMobileTapRef.current = true;
      window.setTimeout(() => {
        suppressMobileTapRef.current = false;
      }, 140);
    }

    g.dragPx = 0;
    setIsMobileDragging(false);
    setMobileDragPx(0);
  };

  if (!count) return null;

  const activeCategory = categories[mod(rotationStep, count)] || categories[0];

  // Desktop vertical ticks
  const centerTick = rotationStep * TICKS_PER_STOP;
  const visibleTicks = Array.from(
    { length: TICK_HALF_SPAN * 2 + 1 },
    (_, i) => centerTick - TICK_HALF_SPAN + i
  );

  // Mobile horizontal ticks
  const mobileCenterTick = rotationStep * MOBILE_TICKS_PER_STOP;
  const mobileVisibleTicks = Array.from(
    { length: MOBILE_TICK_HALF_SPAN * 2 + 1 },
    (_, i) => mobileCenterTick - MOBILE_TICK_HALF_SPAN + i
  );

  const mobileSpring = isMobileDragging
    ? { duration: 0 }
    : { type: 'spring', stiffness: 280, damping: 28, mass: 0.68 };

  return (
    <>
      {/* ── MOBILE & SMALL TABLET (< lg): Clean Slim Vernier Ruler + Touch-Draggable Focus Stops ── */}
      <div
        onPointerDown={handleMobilePointerDown}
        onPointerMove={handleMobilePointerMove}
        onPointerUp={finishMobilePointer}
        onPointerCancel={finishMobilePointer}
        role="listbox"
        aria-label="ZeroLens touch rotary focus dial. Swipe left or right to rotate studio modes."
        className="mb-3 touch-pan-y select-none cursor-grab active:cursor-grabbing lg:hidden"
      >
        {/* Slim 4-Tier Moving Vernier Tick Ruler + Center Pointer */}
        <div
          aria-hidden="true"
          className="relative mb-2 flex h-5 items-end overflow-hidden"
          style={{
            maskImage: 'linear-gradient(to right, transparent 0%, black 10%, black 90%, transparent 100%)',
            WebkitMaskImage: 'linear-gradient(to right, transparent 0%, black 10%, black 90%, transparent 100%)',
          }}
        >
          <span className="pointer-events-none absolute top-0 left-1/2 z-30 -translate-x-1/2 border-x-[4.5px] border-t-[6px] border-x-transparent border-t-[#D5FF40] drop-shadow-[0_0_6px_rgba(213,255,64,0.9)]" />
          {mobileVisibleTicks.map((tickId) => {
            const tickOffset = tickId - mobileCenterTick;
            const xPos = tickOffset * MOBILE_TICK_PITCH + mobileDragPx;
            const phase = mod(tickId, MOBILE_TICKS_PER_STOP);
            const isMajor = phase === 0;
            const isHalf = phase === 6;
            const isSub = phase % 2 === 0 && !isMajor && !isHalf;

            return (
              <motion.span
                key={tickId}
                initial={false}
                animate={{ x: xPos }}
                transition={mobileSpring}
                style={{ position: 'absolute', left: '50%', bottom: 0 }}
                className={cn(
                  'block w-px -ml-[0.5px] rounded-full',
                  isMajor
                    ? 'h-3.5 bg-[#D5FF40]/85'
                    : isHalf
                      ? 'h-2.5 bg-white/40'
                      : isSub
                        ? 'h-1.5 bg-white/22'
                        : 'h-1 bg-white/12'
                )}
              />
            );
          })}
        </div>

        {/* Clean Slim Sliding Focal Labels (Exact previous clean typography + active underline, now touch-rotatable) */}
        <div
          className="relative h-[38px] overflow-hidden"
          style={{
            maskImage: 'linear-gradient(to right, transparent 0%, black 10%, black 90%, transparent 100%)',
            WebkitMaskImage: 'linear-gradient(to right, transparent 0%, black 10%, black 90%, transparent 100%)',
          }}
        >
          {MOBILE_VISIBLE_OFFSETS.map((offset) => {
            const slotStep = rotationStep + offset;
            const cat = categories[mod(slotStep, count)];
            const xPos = offset * MOBILE_STOP_PITCH + mobileDragPx;
            const isActive = Math.abs(xPos) < MOBILE_STOP_PITCH * 0.4;

            return (
              <motion.button
                key={slotStep}
                type="button"
                role="option"
                aria-selected={offset === 0}
                initial={false}
                animate={{
                  x: xPos,
                  opacity: isActive ? 1 : 0.78,
                }}
                transition={mobileSpring}
                onClick={() => {
                  if (suppressMobileTapRef.current) return;
                  if (offset !== 0) {
                    rotateBy(offset);
                  }
                }}
                style={{
                  position: 'absolute',
                  left: '50%',
                  top: 0,
                  width: '128px',
                  marginLeft: '-64px',
                }}
                className="group pb-1.5 text-center cursor-pointer focus-visible:outline-none"
              >
                <span className="block font-mono text-[11px] font-bold leading-none tracking-[0.14em] text-[#D5FF40] tabular-nums">
                  {cat.focal}
                </span>
                <span
                  className={cn(
                    'mt-1 block truncate whitespace-nowrap text-[12.5px] font-semibold tracking-tight transition-colors',
                    isActive ? 'text-white' : 'text-white/75 group-hover:text-white'
                  )}
                  style={{ fontFamily: "'Outfit', 'Inter', sans-serif" }}
                >
                  {cat.label}
                </span>
                {offset === 0 && (
                  <span className="mx-auto mt-1 block h-[2px] w-14 rounded-full bg-[#D5FF40] shadow-[0_0_8px_rgba(213,255,64,0.85)]" />
                )}
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* ── DESKTOP (lg+): Frameless Infinite 360° 3D Rotating Cinema Lens Barrel ── */}
      <div
        ref={desktopBarrelRef}
        tabIndex={0}
        role="region"
        aria-label="ZeroLens optical category dial. Scroll or use arrow keys to rotate studio lens."
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            rotateBy(1);
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            rotateBy(-1);
          }
        }}
        className="hidden lg:flex relative z-20 h-[calc(100dvh-205px)] min-h-[540px] max-h-[760px] w-[212px] xl:w-[232px] shrink-0 flex-col justify-between select-none focus-visible:outline-none"
      >
        {/* Minimal bare top optical readout + rotate-up chevron */}
        <div className="relative z-20 flex items-center justify-between pr-2 pt-1">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-white/75 tabular-nums">
            ZeroLens · <span className="text-[#D5FF40]">{activeCategory.focal}</span>
          </span>
          <button
            type="button"
            onClick={() => rotateBy(-1)}
            aria-label="Rotate lens up"
            className="grid size-8 place-items-center rounded-md text-white/70 transition hover:text-[#D5FF40] cursor-pointer"
          >
            <ChevronUp className="size-4" />
          </button>
        </div>

        {/* Center 360° Rotating Optical Drum — Soft Top/Bottom Fade Mask */}
        <div
          className="relative z-10 flex min-h-0 flex-1 items-center overflow-hidden"
          style={{
            maskImage: 'linear-gradient(to bottom, transparent 0%, black 15%, black 85%, transparent 100%)',
            WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, black 15%, black 85%, transparent 100%)',
          }}
        >
          {/* Soft glowing focus-lock band aligned dead-center at top: 50% */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-[34px] right-0 top-1/2 -translate-y-1/2 h-[78px]"
            style={{
              background:
                'radial-gradient(ellipse 92% 100% at 12% 50%, rgba(213,255,64,0.12) 0%, rgba(213,255,64,0.03) 55%, transparent 100%)',
            }}
          />

          {/* LEFT RAIL: Real Cinema Lens 4-Tier Dense Vernier Engraving + Fixed Center Index Pointer */}
          <div className="relative h-full w-[48px] shrink-0 overflow-hidden">
            {/* Ultra-fine optical spine hairline */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-[13px] inset-y-2 w-px bg-gradient-to-b from-transparent via-white/16 to-transparent"
            />

            {/* Infinite dense 4-tier vernier calibration lines rotating smoothly with the drum */}
            {visibleTicks.map((tickId) => {
              const tickOffset = tickId - centerTick;
              const yPos = tickOffset * TICK_PITCH;
              const phase = mod(tickId, TICKS_PER_STOP);
              const isMajor = phase === 0;
              const isCenterLocked = tickOffset === 0;
              const isHalf = phase === 6;
              const isSub = phase % 2 === 0 && !isMajor && !isHalf;
              const distNorm = Math.min(1, Math.abs(tickOffset) / TICK_HALF_SPAN);
              const curveScale = 1 - distNorm * 0.22;

              return (
                <motion.span
                  key={tickId}
                  aria-hidden="true"
                  initial={false}
                  animate={{
                    y: yPos,
                    scaleX: curveScale,
                    opacity: isCenterLocked ? 1 : Math.max(0.08, 1 - distNorm * 0.86),
                  }}
                  transition={{ type: 'spring', stiffness: 260, damping: 28, mass: 0.7 }}
                  style={{
                    position: 'absolute',
                    top: '50%',
                    right: '14px',
                    transformOrigin: 'right center',
                  }}
                  className={cn(
                    'block rounded-full',
                    isCenterLocked
                      ? 'h-[2px] -mt-[1px] w-[28px] bg-[#D5FF40] shadow-[0_0_10px_rgba(213,255,64,0.9)]'
                      : isMajor
                        ? 'h-[1.5px] -mt-[0.75px] w-[22px] bg-[#D5FF40]/75 shadow-[0_0_6px_rgba(213,255,64,0.35)]'
                        : isHalf
                          ? 'h-[1.25px] -mt-[0.625px] w-[15px] bg-white/45'
                          : isSub
                            ? 'h-px -mt-[0.5px] w-[10px] bg-white/26'
                            : 'h-px -mt-[0.5px] w-[5.5px] bg-white/14'
                  )}
                />
              );
            })}

            {/* Fixed Glowing Neon-Lime Center Index Pointer — Pixel-Matched to top: 50% (Major Tick + Active Title Center) */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-0 top-1/2 z-30 -translate-y-1/2 flex items-center"
            >
              <span className="size-0 border-y-[5.5px] border-l-[8px] border-y-transparent border-l-[#D5FF40] drop-shadow-[0_0_10px_rgba(213,255,64,0.95)]" />
            </div>
          </div>

          {/* RIGHT DRUM: Infinite 3D Curved Rotating Category Stops (Main Title Locked Pixel-Exact to Pointer Arrow) */}
          <div
            role="listbox"
            aria-label="ZeroLens studio categories"
            className="relative h-full flex-1 overflow-hidden pl-2.5 pr-2"
            style={{ perspective: '540px' }}
          >
            {VISIBLE_OFFSETS.map((offset) => {
              const slotStep = rotationStep + offset;
              const cat = categories[mod(slotStep, count)];
              const isActive = offset === 0;
              const absOff = Math.abs(offset);
              const isPeripheral = absOff >= 2;

              const yPos =
                offset === 0
                  ? 0
                  : Math.sign(offset) * (absOff === 1 ? STOP_PITCH : absOff === 2 ? 168 : 244);
              const rotateX = -offset * 16;
              const scale = isActive ? 1 : absOff === 1 ? 0.93 : absOff === 2 ? 0.85 : 0.76;
              const opacity = isActive ? 1 : absOff === 1 ? 0.82 : absOff === 2 ? 0.25 : 0.07;
              const xShift = isActive ? 3 : absOff === 1 ? 0 : -4;

              return (
                <motion.button
                  key={slotStep}
                  type="button"
                  role={isPeripheral ? undefined : 'option'}
                  aria-selected={isPeripheral ? undefined : isActive}
                  aria-hidden={isPeripheral ? true : undefined}
                  tabIndex={isPeripheral ? -1 : 0}
                  initial={false}
                  animate={{
                    y: yPos,
                    x: xShift,
                    scale,
                    opacity,
                    rotateX,
                  }}
                  transition={{ type: 'spring', stiffness: 250, damping: 27, mass: 0.72 }}
                  onClick={() => {
                    if (offset === 0) {
                      onOpenFeature?.(cat.featureId);
                    } else {
                      rotateBy(offset);
                    }
                  }}
                  style={{
                    position: 'absolute',
                    left: '8px',
                    right: '6px',
                    top: '50%',
                    height: '72px',
                    marginTop: '-36px',
                    transformOrigin: 'left center',
                    transformStyle: 'preserve-3d',
                  }}
                  className={cn(
                    'group grid grid-rows-[22px_26px_22px] items-center text-left focus-visible:outline-none',
                    isPeripheral ? 'pointer-events-none' : 'cursor-pointer'
                  )}
                >
                  {/* Top Row (22px): Tall, Bold Engraved Cinema Focal Length (18mm · f/1.4) */}
                  <div className="flex items-baseline gap-2 self-end pb-0.5">
                    <span
                      className={cn(
                        'font-mono font-bold leading-none tracking-[0.1em] tabular-nums transition-all',
                        isActive
                          ? 'text-[14px] text-[#D5FF40] drop-shadow-[0_0_10px_rgba(213,255,64,0.35)]'
                          : 'text-[11.5px] text-white/80 group-hover:text-white'
                      )}
                    >
                      {cat.focal}
                    </span>
                    <span
                      className={cn(
                        'font-mono text-[9.5px] leading-none tabular-nums',
                        isActive ? 'text-white/80' : 'text-white/70'
                      )}
                    >
                      {cat.aperture}
                    </span>
                  </div>

                  {/* Middle Row (26px — DEAD CENTER at top: 50%, matching pointer arrow & major tick to the pixel) */}
                  <div
                    className={cn(
                      'flex items-center gap-1.5 text-[15px] font-bold leading-none tracking-[-0.02em] transition-colors',
                      isActive ? 'text-white' : 'text-white/90 group-hover:text-white'
                    )}
                    style={{ fontFamily: "'Outfit', 'Inter', sans-serif" }}
                  >
                    <span className="truncate">{cat.label}</span>
                    {isActive && (
                      <span
                        title={`Open ${cat.label}`}
                        className="inline-flex size-4 shrink-0 items-center justify-center text-[#D5FF40] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                      >
                        <ArrowUpRight className="size-3.5" strokeWidth={2.5} />
                      </span>
                    )}
                  </div>

                  {/* Bottom Row (22px): Crisp 1-Line Subtitle */}
                  <span
                    className={cn(
                      'self-start truncate pt-0.5 text-[10.5px] leading-tight',
                      isActive ? 'text-white/80' : 'text-white/75'
                    )}
                  >
                    {cat.shortDesc}
                  </span>
                </motion.button>
              );
            })}
          </div>
        </div>

        {/* Minimal bare bottom scroll cue + rotate-down chevron */}
        <div className="relative z-20 flex items-center justify-between pr-2 pb-1">
          <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-white/70 tabular-nums">
            Scroll · {String(mod(rotationStep, count) + 1).padStart(2, '0')}/{String(count).padStart(2, '0')}
          </span>
          <button
            type="button"
            onClick={() => rotateBy(1)}
            aria-label="Rotate lens down"
            className="grid size-8 place-items-center rounded-md text-white/70 transition hover:text-[#D5FF40] cursor-pointer"
          >
            <ChevronDown className="size-4" />
          </button>
        </div>
      </div>
    </>
  );
}
