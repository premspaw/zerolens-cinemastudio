import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown, Film } from 'lucide-react';
import { VIVIX_AUTO_MODEL_ID } from '../../../config/vivixVideo';
import {
  HAPPYWAN_DURATIONS,
  HAPPYWAN_RESOLUTIONS,
  MUSE_DURATIONS,
  isHappyWanVideoModel,
  isMuseVideoModel,
} from '../../../config/cinemaVideoEngines';
import { cn } from '../../../lib/utils';
import { useAppStore } from '../../../store';
import {
  CinemaLens3DIcon,
  MultiRefStack3DIcon,
  SeedanceSlate3DIcon,
  TransitionMorph3DIcon,
  VideoEdit3DIcon,
} from './Studio3DIcons';

const MENU_MOTION = {
  initial: { opacity: 0, y: -6, scale: 0.98 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, y: -6, scale: 0.98 },
  transition: { duration: 0.16, ease: [0.22, 1, 0.36, 1] },
};

const DISPLAY_FONT_STYLE = { fontFamily: "'Outfit', Inter, system-ui, sans-serif" };

export function SidePanelTabs({
  onClose,
  hideOverlayGalleryButton = false,
  panelTab,
  setPanelTab,
  setActiveTab,
  setActiveEngine,
  cinemaEngine = 'magi-2',
  multiRefEngine,
  resolution,
  setResolution,
  duration,
  setDuration,
  transitionSubTab,
  remixEngine = 'omni',
  setRemixEngine,
  galleryCount = 0,
  isBusy = false,
  overlay = false,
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
      label: 'Cinema',
      eyebrow: 'Muse 2 · HappyWan · Magic · MAYA',
      subtext: 'Flagship cinema engines — up to 45s & 20 references.',
      Icon3D: CinemaLens3DIcon,
      accentText: 'text-[#d9ff52]',
      // One Cinema tab owns every cinema engine; the engine toggle below the prompt
      // decides whether Magic, MAYA or HappyWan renders the shot.
      isActive: () => panelTab === 'magi-2',
      onSelect: () => {
        setPanelTab('magi-2');
        setActiveTab('video');
        setActiveEngine(cinemaEngine || 'magi-2');
        if (isMuseVideoModel(cinemaEngine)) {
          if (resolution !== '720p') setResolution('720p');
          if (!MUSE_DURATIONS.includes(Number(duration))) setDuration(10);
        } else if (isHappyWanVideoModel(cinemaEngine)) {
          if (!HAPPYWAN_RESOLUTIONS.includes(resolution)) setResolution('720p');
          if (!HAPPYWAN_DURATIONS.includes(Number(duration))) setDuration(5);
        } else if (cinemaEngine === VIVIX_AUTO_MODEL_ID) {
          if (!['720p', '1080p', '1440p'].includes(resolution)) setResolution('720p');
          if (![5, 10, 15].includes(Number(duration))) setDuration(5);
        } else {
          const nextRes = resolution === '720p' ? '720p' : '1080p';
          if (resolution !== nextRes) setResolution(nextRes);
          const maxDur = nextRes === '720p' ? 15 : 30;
          if (duration < 4 || duration > maxDur) setDuration(5);
        }
      },
    },
    {
      id: 'omni-multi',
      label: 'Drama',
      eyebrow: 'Local Regional Languages',
      subtext: 'Best for local regional language drama — scenes & dialogue in your own language.',
      Icon3D: MultiRefStack3DIcon,
      accentText: 'text-cyan-300',
      onSelect: () => {
        setPanelTab('omni-multi');
        setActiveTab('video');
        setActiveEngine('gemini-omni-1.2-flash');
        if (Number(duration) > 15) setDuration(15);
        if (resolution === '1440p' || resolution === '4k') setResolution('720p');
      },
    },
    {
      id: 'seedance-2.5',
      label: 'Seedance 2.5',
      eyebrow: 'Seedance · Audio',
      subtext: 'Fast @tag-directed cinema with synced sound effects',
      Icon3D: SeedanceSlate3DIcon,
      accentText: 'text-amber-300',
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
      eyebrow: 'Keyframes · Morph',
      subtext: 'Seamless cinematic bridge between start & end frames',
      Icon3D: TransitionMorph3DIcon,
      accentText: 'text-violet-300',
      onSelect: () => {
        setPanelTab('transition');
        setActiveTab('video');
        setActiveEngine(VIVIX_AUTO_MODEL_ID);
        setDuration(5);
        setResolution('720p');
      },
    },
    {
      id: 'remix',
      label: 'Edit',
      eyebrow: 'Omni Flash · Video Edit',
      subtext: 'Transform scenes, swap subjects & restyle any clip',
      Icon3D: VideoEdit3DIcon,
      accentText: 'text-emerald-300',
      onSelect: () => {
        setPanelTab('remix');
        setActiveTab('video');
        setRemixEngine?.('omni');
        setActiveEngine('gemini-omni-1.2-flash');
        if (resolution === '4k' || resolution === '1440p') setResolution('720p');
      },
    },
  ];

  // Cinema and Cinema 2 share the same `magi-2` panel tab, so an entry may pin its own
  // `isActive()` predicate; everything else falls back to matching the tab id.
  const activeMode = modeOptions.find((m) => (m.isActive ? m.isActive() : m.id === panelTab)) || modeOptions[0];
  const ActiveIcon3D = activeMode.Icon3D;

  const dropdownList = (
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
            const OptionIcon3D = option.Icon3D;
            const isSelected = option === activeMode;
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
                  'w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left transition-colors cursor-pointer border',
                  isSelected
                    ? 'bg-gradient-to-r from-[#232B14] to-[#161B0D] border-[#c8f135]/45'
                    : 'bg-transparent border-transparent hover:bg-white/[0.06] hover:border-white/[0.08]'
                )}
              >
                <OptionIcon3D className="size-8 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span
                      style={DISPLAY_FONT_STYLE}
                      className={cn(
                        'text-[13px] font-bold tracking-tight',
                        isSelected ? 'text-[#e6ff70]' : 'text-neutral-100'
                      )}
                    >
                      {option.label}
                    </span>
                    <span className="text-[9.5px] font-medium text-neutral-500 truncate">
                      {option.eyebrow}
                    </span>
                  </div>
                  <p className="text-[10.5px] text-neutral-400 leading-snug mt-0.5 truncate">
                    {option.subtext}
                  </p>
                </div>
                {isSelected && (
                  <Check className="size-3.5 text-[#d9ff52] shrink-0" />
                )}
              </button>
            );
          })}
        </motion.div>
      )}
    </AnimatePresence>
  );

  const mobileGalleryButton = typeof onClose === 'function' && (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
      aria-label="Open Studio Gallery"
      className={cn(
        'md:hidden shrink-0 inline-flex items-center gap-1.5 rounded-xl border border-[#EAFF8A]/70 bg-gradient-to-b from-[#DDFB58] via-[#C8F135] to-[#94BC12] text-[#08090C] font-extrabold tracking-tight shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_3px_0_#5C7A06,0_6px_16px_rgba(200,241,53,0.28)] active:translate-y-[2px] active:shadow-[0_1px_0_#5C7A06] transition-all cursor-pointer',
        overlay ? 'h-8 px-2.5 text-[11px]' : 'h-[44px] px-3 text-[11.5px]'
      )}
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
  );

  if (overlay) {
    return (
      <div
        ref={dropdownRef}
        className={cn(
          'absolute inset-0 z-30',
          isMobileKeyboardOpen && 'hidden md:block'
        )}
      >
        <button
          type="button"
          aria-haspopup="listbox"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((prev) => !prev)}
          className={cn(
            'w-full h-full flex flex-col justify-between p-2.5 rounded-xl text-left transition-all cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135]',
            menuOpen
              ? 'ring-1 ring-[#c8f135]/70 bg-black/25'
              : 'hover:bg-black/15'
          )}
        >
          {/* Bottom row inside banner: 3D Icon + Bold Display Mode Title + Tagline + Chevron */}
          <div className="mt-auto flex items-end justify-between gap-2.5 min-w-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <ActiveIcon3D className="size-11 shrink-0" />
              <div className="min-w-0">
                <h2
                  style={DISPLAY_FONT_STYLE}
                  className="text-[22px] font-extrabold tracking-[-0.02em] leading-none text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)] truncate"
                >
                  {activeMode.label}
                </h2>
                <p className="text-[11px] font-medium text-white/80 leading-snug mt-1 truncate drop-shadow-[0_1px_6px_rgba(0,0,0,0.95)]">
                  {activeMode.subtext}
                </p>
              </div>
            </div>

            <span
              className={cn(
                'size-8 rounded-full border flex items-center justify-center shrink-0 backdrop-blur-md transition-all',
                menuOpen
                  ? 'bg-[#c8f135] border-[#c8f135] text-black'
                  : 'bg-black/55 border-white/20 text-white/90'
              )}
            >
              <ChevronDown
                className={cn(
                  'size-4 transition-transform duration-200',
                  menuOpen && 'rotate-180'
                )}
              />
            </span>
          </div>
        </button>

        {/* Mobile Gallery shortcut cleanly pinned at top-right of banner */}
        {!hideOverlayGalleryButton && typeof onClose === 'function' && (
          <div className="absolute top-2.5 right-2.5 z-40 md:hidden">
            {mobileGalleryButton}
          </div>
        )}

        {dropdownList}
      </div>
    );
  }

  return (
    <div
      className={cn(
        'px-2.5 pt-3 pb-2.5 border-b border-white/[0.08] bg-neutral-950/95 shrink-0 relative z-40',
        isMobileKeyboardOpen && 'hidden md:block'
      )}
    >
      <div className="flex items-center gap-1.5">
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
              <ActiveIcon3D className="size-8 shrink-0" />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span
                    style={DISPLAY_FONT_STYLE}
                    className="text-[13px] font-extrabold tracking-tight text-white truncate"
                  >
                    {activeMode.label}
                  </span>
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

          {dropdownList}
        </div>

        {mobileGalleryButton}
      </div>
    </div>
  );
}
