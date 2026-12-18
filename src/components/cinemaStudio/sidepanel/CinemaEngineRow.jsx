import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { VIVIX_AUTO_MODEL_ID } from '../../../config/vivixVideo';
import {
  FILM_DURATIONS,
  HAPPYWAN_DURATIONS,
  HAPPYWAN_RESOLUTIONS,
  HAPPYWAN_STANDARD_VIDEO_MODEL,
  HAPPYWAN_VIDEO_MODEL,
  MAGIC_VIDEO_MODEL,
  MUSE_DURATIONS,
  MUSE_VIDEO_MODEL,
  isHappyWanVideoModel,
  isMuseVideoModel,
} from '../../../config/cinemaVideoEngines';
import { CinemaEngineIcon } from '../components/CinemaEngineIcon';

const CINEMA_ENGINE_OPTIONS = [
  {
    id: MUSE_VIDEO_MODEL,
    label: 'Muse',
    tier: 'Best Quality',
    badge: '720p only · 4–30s',
    result: 'Best quality cinematic realism, lip-sync & up to 20 refs',
    qualityScore: 5,
    qualityLabel: 'Best Quality',
    barFill: 'bg-gradient-to-r from-violet-400 to-fuchsia-400',
    accentText: 'text-violet-300',
    activeBorder: 'border-violet-400/45 bg-violet-500/14',
  },
  {
    id: HAPPYWAN_VIDEO_MODEL,
    label: 'HappyWan Prime',
    tier: 'Pro Cinema',
    badge: 'Up to 45s · 1080p',
    result: 'Longest fluid shots, rich motion & synced audio',
    qualityScore: 4.5,
    qualityLabel: 'Cinema Pro',
    barFill: 'bg-gradient-to-r from-amber-400 to-yellow-300',
    accentText: 'text-amber-300',
    activeBorder: 'border-amber-300/45 bg-amber-400/14',
  },
  {
    id: HAPPYWAN_STANDARD_VIDEO_MODEL,
    label: 'HappyWan Standard',
    tier: 'Value',
    badge: 'Up to 45s · 720p',
    result: 'Smooth long scenes at lower Coins cost',
    qualityScore: 4,
    qualityLabel: 'High',
    barFill: 'bg-gradient-to-r from-emerald-400 to-teal-300',
    accentText: 'text-emerald-300',
    activeBorder: 'border-emerald-300/45 bg-emerald-400/14',
  },
  {
    id: MAGIC_VIDEO_MODEL,
    label: 'Magic',
    tier: 'Drama',
    badge: '4–30s · 1080p',
    result: 'Expressive character acting & multi-ref consistency',
    qualityScore: 3.5,
    qualityLabel: 'Sharp HD',
    barFill: 'bg-gradient-to-r from-[#c8f135] to-lime-300',
    accentText: 'text-[#d9ff52]',
    activeBorder: 'border-[#c8f135]/45 bg-[#c8f135]/14',
  },
  {
    id: VIVIX_AUTO_MODEL_ID,
    label: 'MAYA',
    tier: '2K Crisp',
    badge: '5–15s · Up to 2K',
    result: 'Crisp 2K short bursts & clean keyframe transitions',
    qualityScore: 3,
    qualityLabel: '2K Detail',
    barFill: 'bg-gradient-to-r from-cyan-400 to-sky-300',
    accentText: 'text-cyan-300',
    activeBorder: 'border-cyan-300/45 bg-cyan-400/14',
  },
];

function QualityMeter({ score, barFill, accentText, label }) {
  const segments = [1, 2, 3, 4, 5];
  return (
    <div className="flex items-center gap-1.5 mt-1.5">
      <span
        style={{ fontFamily: "'DM Mono', monospace" }}
        className="text-[9px] uppercase tracking-wider text-neutral-500 shrink-0"
      >
        Quality
      </span>
      <div
        className="flex items-center gap-0.5 flex-1 max-w-[110px]"
        aria-label={`Quality ${score} out of 5`}
      >
        {segments.map((step) => {
          const full = score >= step;
          const half = !full && score >= step - 0.5;
          return (
            <span
              key={step}
              className="relative h-1.5 flex-1 rounded-full bg-white/[0.08] overflow-hidden"
            >
              {(full || half) && (
                <span
                  className={cn('absolute inset-y-0 left-0 rounded-full', barFill)}
                  style={{ width: full ? '100%' : '55%' }}
                />
              )}
            </span>
          );
        })}
      </div>
      <span
        style={{ fontFamily: "'DM Mono', monospace" }}
        className={cn('text-[9.5px] font-medium shrink-0', accentText)}
      >
        {label}
      </span>
    </div>
  );
}

export function CinemaEngineRow({
  cinemaEngine = MAGIC_VIDEO_MODEL,
  setCinemaEngine,
  duration,
  setDuration,
  resolution,
  setResolution,
  aspectRatio,
  setAspectRatio,
  reserveMobileGallerySpace = false,
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const selectedOption =
    CINEMA_ENGINE_OPTIONS.find(
      (opt) => opt.id === cinemaEngine || (opt.id === MUSE_VIDEO_MODEL && isMuseVideoModel(cinemaEngine))
    ) || CINEMA_ENGINE_OPTIONS[0];

  const handleSelectEngine = (val) => {
    setCinemaEngine?.(val);
    setOpen(false);
    if (isMuseVideoModel(val)) {
      setResolution?.('720p');
      if (!MUSE_DURATIONS.includes(Number(duration))) setDuration?.(10);
    } else if (isHappyWanVideoModel(val)) {
      if (!HAPPYWAN_DURATIONS.includes(Number(duration))) setDuration?.(5);
      if (!HAPPYWAN_RESOLUTIONS.includes(resolution)) setResolution?.('720p');
      if (aspectRatio === '21:9') setAspectRatio?.('16:9');
    } else if (val === VIVIX_AUTO_MODEL_ID) {
      if (!FILM_DURATIONS.includes(Number(duration))) setDuration?.(5);
      if (!['720p', '1080p', '1440p'].includes(resolution)) setResolution?.('720p');
    } else {
      const nextRes = resolution === '720p' ? '720p' : '1080p';
      if (nextRes !== resolution) setResolution?.(nextRes);
      const maxDur = nextRes === '720p' ? 15 : 30;
      if (Number(duration) < 4 || Number(duration) > maxDur) setDuration?.(5);
    }
  };

  return (
    <div
      ref={containerRef}
      className="sticky top-0 z-30 shrink-0 bg-[#07070b]/90 backdrop-blur-md px-2 pt-1.5"
    >
      <div className="relative">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-label="Select Cinema Engine"
          className={cn(
            'group w-full px-2.5 py-2 rounded-t-2xl flex items-center justify-between gap-2 transition-colors cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135]',
            reserveMobileGallerySpace && 'pr-[116px] md:pr-2.5',
            open
              ? 'bg-neutral-900/95'
              : 'bg-neutral-900/75 hover:bg-neutral-900/90'
          )}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <CinemaEngineIcon engine={selectedOption.id} className="size-8 rounded-xl" />
            <div className="flex flex-col items-start min-w-0 leading-tight">
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  style={{ fontFamily: "'Space Grotesk', 'Outfit', sans-serif" }}
                  className="text-[13px] font-bold tracking-[-0.02em] text-white truncate"
                >
                  {selectedOption.label}
                </span>
                <span
                  style={{ fontFamily: "'DM Mono', monospace" }}
                  className={cn(
                    'text-[9px] font-medium px-1.5 py-0.5 rounded-md bg-white/[0.06] shrink-0 tabular-nums',
                    selectedOption.accentText
                  )}
                >
                  {selectedOption.badge}
                </span>
              </div>
              <span className="text-[10.5px] text-neutral-400 truncate max-w-[235px]">
                {selectedOption.result}
              </span>
            </div>
          </div>

          <span
            className={cn(
              'size-7 rounded-full border flex items-center justify-center shrink-0 transition-all duration-200',
              open
                ? 'bg-[#c8f135] border-[#c8f135] text-black shadow-[0_0_14px_rgba(200,241,53,0.42)]'
                : 'bg-white/[0.08] border-white/[0.16] text-white/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.18)] group-hover:bg-[#c8f135]/15 group-hover:border-[#c8f135]/45 group-hover:text-[#d9ff52]'
            )}
          >
            <ChevronDown
              className={cn(
                'size-4 stroke-[2.5] transition-transform duration-200',
                open && 'rotate-180'
              )}
            />
          </span>
        </button>

        {open && (
          <div
            role="listbox"
            aria-label="Cinema Engine Options"
            className="absolute left-0 right-0 top-full mt-1 z-[250] rounded-2xl bg-[#0d0f16] border border-white/[0.14] shadow-[0_24px_64px_rgba(0,0,0,0.92)] p-1.5 space-y-1 max-h-[68vh] overflow-y-auto custom-scrollbar"
          >
            <div className="px-2.5 pt-1 pb-1.5 flex items-center justify-between border-b border-white/[0.06]">
              <span
                style={{ fontFamily: "'Space Grotesk', sans-serif" }}
                className="text-[10.5px] font-bold uppercase tracking-wider text-neutral-400"
              >
                Models · Ranked by Quality
              </span>
              <span
                style={{ fontFamily: "'DM Mono', monospace" }}
                className="text-[9.5px] text-neutral-500"
              >
                Highest first
              </span>
            </div>

            {CINEMA_ENGINE_OPTIONS.map((opt, idx) => {
              const isSelected = opt.id === selectedOption.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => handleSelectEngine(opt.id)}
                  className={cn(
                    'w-full px-2.5 py-2.5 rounded-xl border text-left flex items-start justify-between gap-2 transition-all cursor-pointer select-none',
                    isSelected
                      ? opt.activeBorder
                      : 'border-transparent hover:bg-white/[0.05] hover:border-white/[0.08]'
                  )}
                >
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    <CinemaEngineIcon engine={opt.id} className="size-9 rounded-xl mt-0.5" />
                    <div className="flex flex-col min-w-0 flex-1 leading-tight">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          style={{ fontFamily: "'DM Mono', monospace" }}
                          className="text-[9.5px] font-medium text-neutral-500 tabular-nums"
                        >
                          #{idx + 1}
                        </span>
                        <span
                          style={{ fontFamily: "'Space Grotesk', 'Outfit', sans-serif" }}
                          className={cn('text-[12.5px] font-bold tracking-[-0.02em] truncate', isSelected ? 'text-white' : 'text-neutral-200')}
                        >
                          {opt.label}
                        </span>
                        <span
                          style={{ fontFamily: "'DM Mono', monospace" }}
                          className={cn(
                            'text-[9px] font-medium px-1.5 py-0.5 rounded-md bg-black/40 shrink-0 tabular-nums',
                            opt.accentText
                          )}
                        >
                          {opt.badge}
                        </span>
                      </div>
                      <span className="text-[10.5px] text-neutral-300/90 mt-1 leading-snug">
                        {opt.result}
                      </span>
                      <QualityMeter
                        score={opt.qualityScore}
                        barFill={opt.barFill}
                        accentText={opt.accentText}
                        label={opt.qualityLabel}
                      />
                    </div>
                  </div>
                  {isSelected && <Check className={cn('size-4 shrink-0 mt-1', opt.accentText)} />}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
