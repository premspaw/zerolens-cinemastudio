import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { KLING_45_PREVIEW_MODEL } from '../../../config/cinemaVideoEngines';
import { CinemaEngineIcon } from '../components/CinemaEngineIcon';

const ANIME_ENGINE_OPTIONS = [
  {
    id: KLING_45_PREVIEW_MODEL,
    label: 'Kling 4.5',
    badge: '480p · 3–45s',
    result: 'Best for anime movies · Native SFX always on',
    accentText: 'text-rose-300',
    activeBorder: 'border-rose-400/45 bg-rose-500/14',
  },
];

export function AnimeEngineRow({
  animeEngine = KLING_45_PREVIEW_MODEL,
  setAnimeEngine,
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
    ANIME_ENGINE_OPTIONS.find((opt) => opt.id === animeEngine) || ANIME_ENGINE_OPTIONS[0];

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
          aria-label="Select Anime Engine"
          className={cn(
            'group w-full px-2.5 py-2 rounded-t-2xl flex items-center justify-between gap-2 transition-colors cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400',
            reserveMobileGallerySpace && 'pr-[116px] md:pr-2.5',
            open ? 'bg-neutral-900/95' : 'bg-neutral-900/75 hover:bg-neutral-900/90'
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
                ? 'bg-rose-400 border-rose-400 text-black shadow-[0_0_14px_rgba(251,113,133,0.42)]'
                : 'bg-white/[0.08] border-white/[0.16] text-white/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.18)] group-hover:bg-rose-400/15 group-hover:border-rose-400/45 group-hover:text-rose-200'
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
            aria-label="Anime Engine Options"
            className="absolute left-0 right-0 top-full mt-1 z-[250] rounded-2xl bg-[#0d0f16] border border-white/[0.14] shadow-[0_24px_64px_rgba(0,0,0,0.92)] p-1.5 space-y-1"
          >
            <div className="px-2.5 pt-1 pb-1.5 flex items-center justify-between border-b border-white/[0.06]">
              <span
                style={{ fontFamily: "'Space Grotesk', sans-serif" }}
                className="text-[10.5px] font-bold uppercase tracking-wider text-neutral-400"
              >
                Anime Model
              </span>
              <span
                style={{ fontFamily: "'DM Mono', monospace" }}
                className="text-[9.5px] text-rose-300/80"
              >
                Default
              </span>
            </div>

            {ANIME_ENGINE_OPTIONS.map((opt) => {
              const isSelected = opt.id === selectedOption.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    setAnimeEngine?.(opt.id);
                    setOpen(false);
                  }}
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
                          style={{ fontFamily: "'Space Grotesk', 'Outfit', sans-serif" }}
                          className="text-[12.5px] font-bold tracking-[-0.02em] text-white truncate"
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
