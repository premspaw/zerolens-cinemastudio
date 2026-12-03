import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  ArrowRightLeft,
  Check,
  ChevronDown,
  Clapperboard,
  Film,
  Layers,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import { useAppStore } from '../../../store';

const MENU_MOTION = {
  initial: { opacity: 0, y: -6, scale: 0.98 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, y: -6, scale: 0.98 },
  transition: { duration: 0.16, ease: [0.22, 1, 0.36, 1] },
};

export function SidePanelTabs({
  onClose,
  panelTab,
  setPanelTab,
  setActiveTab,
  setActiveEngine,
  multiRefEngine,
  resolution,
  setResolution,
  duration,
  setDuration,
  transitionSubTab,
  remixEngine = 'omni',
  setRemixEngine,
  motionEngine,
  galleryCount = 0,
  isBusy = false,
}) {
  const isMobileKeyboardOpen = useAppStore((state) => state.isMobileKeyboardOpen);
  const [menuOpen, setMenuOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handlePointerDown = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const modeOptions = [
    {
      id: 'magi-2',
      label: 'Magic 2',
      badge: 'Default',
      subtext: 'Text, image & multi-ref cinema video with native audio',
      Icon: Sparkles,
      accent: 'text-[#d9ff52]',
      onSelect: () => {
        setPanelTab('magi-2');
        setActiveTab('video');
        setActiveEngine('magi-2');
        const nextRes = resolution === '1080p' ? '1080p' : '720p';
        if (resolution !== nextRes) setResolution(nextRes);
        const maxDur = nextRes === '720p' ? 15 : 30;
        if (duration < 4 || duration > maxDur) setDuration(5);
      },
    },
    {
      id: 'omni-multi',
      label: 'Multi-Ref',
      subtext: 'Blend multiple reference images & video clips into one shot',
      Icon: Layers,
      accent: 'text-cyan-400',
      onSelect: () => {
        setPanelTab('omni-multi');
        setActiveTab('video');
        setActiveEngine(multiRefEngine || 'gemini-omni-1.2-flash');
      },
    },
    {
      id: 'seedance-2.5',
      label: 'Seedance 2.5',
      subtext: 'Fast @tag-guided cinema video with synced sound effects',
      Icon: Clapperboard,
      accent: 'text-amber-400',
      onSelect: () => {
        setPanelTab('seedance-2.5');
        setActiveTab('video');
        setActiveEngine('seedance-2.5');
        if (duration < 5) setDuration(10);
        if (resolution === '4k') setResolution('1080p');
      },
    },
    {
      id: 'transition',
      label: 'Transition',
      subtext: 'Seamless cinematic morph between start & end keyframes',
      Icon: ArrowRightLeft,
      accent: 'text-violet-400',
      onSelect: () => {
        setPanelTab('transition');
        setActiveTab('video');
        if (transitionSubTab === 'omni-keyframe') {
          setActiveEngine('gemini-omni-1.2-flash');
        } else {
          setActiveEngine('seedance-2.5');
          setDuration(5);
          if (resolution === '4k') setResolution('1080p');
        }
      },
    },
    {
      id: 'remix',
      label: 'Edit',
      subtext: 'Restyle, transform, or remix an existing video clip',
      Icon: Wand2,
      accent: 'text-emerald-400',
      onSelect: () => {
        setPanelTab('remix');
        setActiveTab('video');
        if (remixEngine === 'seedance-2.5') {
          setActiveEngine('seedance-2.5');
        } else {
          setRemixEngine('omni');
          setActiveEngine('gemini-omni-1.2-flash');
        }
        if (resolution === '4k') setResolution('1080p');
      },
    },
    {
      id: 'motion',
      label: 'Motion Control',
      subtext: 'Transfer real camera & subject motion onto any character',
      Icon: Activity,
      accent: 'text-rose-400',
      onSelect: () => {
        setPanelTab('motion');
        setActiveTab('video');
        if (motionEngine === 'kling') {
          setActiveEngine('kling-motion');
        } else {
          setActiveEngine('omni-motion');
          setDuration(10);
        }
      },
    },
  ];

  const activeMode = modeOptions.find((m) => m.id === panelTab) || modeOptions[0];
  const ActiveIcon = activeMode.Icon;

  return (
    <div
      className={cn(
        'px-2.5 pt-3 pb-2.5 border-b border-white/[0.08] bg-neutral-950/95 shrink-0 relative z-40',
        isMobileKeyboardOpen && 'hidden md:block'
      )}
    >
      <div className="flex items-center gap-1.5">
        {/* Single Mode Dropdown Selector */}
        <div ref={dropdownRef} className="relative min-w-0 flex-1">
          <button
            type="button"
            aria-haspopup="listbox"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((prev) => !prev)}
            className={cn(
              'w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-2xl border text-left transition-all cursor-pointer select-none',
              'bg-gradient-to-b from-[#171B12] via-[#11140E] to-[#0B0D09]',
              menuOpen
                ? 'border-[#c8f135]/65 shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_6px_18px_rgba(200,241,53,0.16)]'
                : 'border-white/[0.12] hover:border-[#c8f135]/45 shadow-[inset_0_1px_0_rgba(255,255,255,0.09),0_2px_8px_rgba(0,0,0,0.5)]'
            )}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="size-8 rounded-xl bg-white/[0.06] border border-white/[0.1] flex items-center justify-center shrink-0">
                <ActiveIcon className={cn('size-4', activeMode.accent)} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-[12.5px] font-extrabold tracking-tight text-white truncate">
                    {activeMode.label}
                  </span>
                  {activeMode.badge && (
                    <span className="px-1.5 py-0.5 rounded-md bg-[#c8f135]/15 border border-[#c8f135]/35 text-[9px] font-bold uppercase tracking-wider text-[#d9ff52] leading-none shrink-0">
                      {activeMode.badge}
                    </span>
                  )}
                </div>
                <p className="text-[10.5px] text-neutral-400 truncate leading-snug mt-0.5">
                  {activeMode.subtext}
                </p>
              </div>
            </div>

            <ChevronDown
              className={cn(
                'size-4 text-neutral-400 shrink-0 transition-transform duration-200',
                menuOpen && 'rotate-180 text-[#d9ff52]'
              )}
            />
          </button>

          <AnimatePresence>
            {menuOpen && (
              <motion.div
                {...MENU_MOTION}
                role="listbox"
                aria-label="Cinema Studio Modes"
                style={{ backgroundColor: '#0D0F14' }}
                className="absolute left-0 right-0 top-full mt-2 z-[300] rounded-2xl bg-[#0D0F14] border border-white/[0.15] p-1.5 shadow-[0_24px_60px_rgba(0,0,0,0.95)] space-y-1"
              >
                {modeOptions.map((option) => {
                  const OptionIcon = option.Icon;
                  const isSelected = option.id === activeMode.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        option.onSelect();
                        setMenuOpen(false);
                      }}
                      className={cn(
                        'w-full flex items-start gap-2.5 px-2.5 py-2 rounded-xl text-left transition-colors cursor-pointer border',
                        isSelected
                          ? 'bg-gradient-to-r from-[#232B14] to-[#161B0D] border-[#c8f135]/45'
                          : 'bg-transparent border-transparent hover:bg-white/[0.06] hover:border-white/[0.08]'
                      )}
                    >
                      <div
                        className={cn(
                          'size-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 border',
                          isSelected
                            ? 'bg-[#c8f135]/15 border-[#c8f135]/35'
                            : 'bg-white/[0.04] border-white/[0.08]'
                        )}
                      >
                        <OptionIcon className={cn('size-3.5', option.accent)} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={cn(
                              'text-[12px] font-bold tracking-tight',
                              isSelected ? 'text-[#e6ff70]' : 'text-neutral-100'
                            )}
                          >
                            {option.label}
                          </span>
                          {option.badge && (
                            <span className="px-1.5 py-0.5 rounded bg-[#c8f135]/15 text-[9px] font-bold uppercase tracking-wider text-[#d9ff52] leading-none">
                              {option.badge}
                            </span>
                          )}
                        </div>
                        <p className="text-[10.5px] text-neutral-400 leading-snug mt-0.5">
                          {option.subtext}
                        </p>
                      </div>
                      {isSelected && (
                        <Check className="size-3.5 text-[#d9ff52] shrink-0 mt-1" />
                      )}
                    </button>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Compact Sturdy Mobile Gallery Trigger */}
        {typeof onClose === 'function' && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Open Studio Gallery"
            className="md:hidden shrink-0 inline-flex items-center gap-1.5 h-[44px] px-3 rounded-xl border border-[#EAFF8A]/70 bg-gradient-to-b from-[#DDFB58] via-[#C8F135] to-[#94BC12] text-[#08090C] text-[11.5px] font-extrabold tracking-tight shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_3px_0_#5C7A06,0_6px_16px_rgba(200,241,53,0.28)] active:translate-y-[2px] active:shadow-[0_1px_0_#5C7A06] transition-all cursor-pointer"
          >
            <Film className="size-3.5 stroke-[2.4]" />
            <span>Gallery</span>
            {isBusy && <span className="size-2 rounded-full bg-emerald-600 animate-ping" />}
            {galleryCount > 0 && (
              <span className="rounded-md bg-[#08090C] px-1.5 py-0.5 font-mono text-[9.5px] font-extrabold text-[#D5FF40] tabular-nums leading-none">
                {galleryCount}
              </span>
            )}
          </button>
        )}
      </div>
    </div>
  );
}
