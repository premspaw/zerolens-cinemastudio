import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { GalleryItemCard } from './GalleryItemCard';
import { SUGGESTIONS } from '../cinemaConstants';

const CINEMA_HERO_PHRASES = [
  'Seedance 2.5 cinema.',
  'Magi-2 films.',
  'Omni Flash local languages.',
  'voice-consistent scenes.',
  'instant video edits.',
];

export function CinematicGallery({
  galleryContainerRef,
  showSidePanel,
  filteredGallery = [],
  displayGalleryItems = [],
  isBusy,
  activeTab,
  pollMsg,
  upscalingItems = {},
  errorMsg,
  onClearError,
  onSelectSuggestion,
  onOpenLightbox,
  onDeleteItem,
  onUpscale,
  onSetFirstFrame,
  onSetLastFrame,
  onExtendVideo,
  onDownload
}) {
  const [heroPhraseIdx, setHeroPhraseIdx] = useState(0);
  const isEmpty = filteredGallery.length === 0 && !isBusy;

  useEffect(() => {
    if (!isEmpty) return undefined;
    const timer = window.setInterval(() => {
      setHeroPhraseIdx((prev) => (prev + 1) % CINEMA_HERO_PHRASES.length);
    }, 2800);
    return () => window.clearInterval(timer);
  }, [isEmpty]);

  return (
    <>
      {/* ERROR BANNER */}
      {errorMsg && (
        <div className="absolute top-0 left-0 right-0 z-40 px-6 py-2 bg-red-950/80 backdrop-blur-xl border-b border-red-500/20 text-red-400 text-[10px] font-black uppercase tracking-wider text-center flex items-center justify-center gap-2">
          <span>⚠ {errorMsg}</span>
          <button onClick={onClearError} className="p-0.5 rounded-full hover:bg-red-500/25">
            <X size={10} />
          </button>
        </div>
      )}

      {/* GALLERY BACKGROUND */}
      <div
        ref={galleryContainerRef}
        className={cn(
          "absolute inset-0 overflow-y-auto custom-scrollbar pb-52 transition-all duration-300 ease-in-out bg-[#0B0C0E]",
          showSidePanel ? "p-4 lg:pl-[390px]" : "p-4"
        )}
      >
        {isEmpty ? (
          /* AI VIDEO-STYLE CLEAN HERO H1 EMPTY STATE */
          <div className="flex flex-col items-center justify-center min-h-[58vh] text-center px-3 sm:px-6 py-10 w-full col-span-full">
            <div className="flex w-full max-w-2xl flex-col items-center">
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                className="mb-4 sm:mb-5 inline-flex items-center gap-2 rounded-full border border-white/[0.1] bg-white/[0.04] px-3.5 py-1"
              >
                <span className="size-1.5 rounded-full bg-[#D5FF40]" />
                <span className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-neutral-300">
                  ZeroLens Cinema Studio
                </span>
              </motion.div>

              <motion.h1
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
                className="text-[2rem] leading-[1.08] sm:text-5xl md:text-[3.35rem] font-black tracking-[-0.035em] text-balance"
              >
                <span className="block bg-gradient-to-b from-white via-white to-neutral-400 bg-clip-text text-transparent">
                  Direct every frame.
                </span>
                <span className="mt-1 sm:mt-1.5 flex min-h-[1.25em] flex-wrap items-center justify-center gap-x-2 sm:gap-x-3">
                  <span className="text-neutral-300">Generate</span>
                  <span className="relative inline-flex overflow-hidden align-bottom pb-0.5">
                    <AnimatePresence mode="wait">
                      <motion.span
                        key={CINEMA_HERO_PHRASES[heroPhraseIdx]}
                        initial={{ opacity: 0, y: 22 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -22 }}
                        transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
                        className="inline-block text-[#D5FF40]"
                      >
                        {CINEMA_HERO_PHRASES[heroPhraseIdx]}
                      </motion.span>
                    </AnimatePresence>
                  </span>
                </span>
              </motion.h1>

              <p className="mt-4 max-w-md text-xs sm:text-sm text-neutral-400 leading-relaxed">
                Describe your shot below or attach reference frames to generate cinema-grade video and stills.
              </p>

              <div className="mt-6 flex flex-wrap justify-center gap-2 max-w-lg">
                {SUGGESTIONS.slice(0, 3).map((s, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => onSelectSuggestion(s.prompt)}
                    className="px-3 py-1.5 rounded-xl bg-white/[0.03] border border-white/[0.08] hover:border-[#D5FF40]/40 hover:bg-[#D5FF40]/5 text-[10px] font-medium text-neutral-300 hover:text-white transition-all text-left max-w-[210px] truncate cursor-pointer"
                    title={s.prompt}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 auto-rows-[20px] sm:auto-rows-[26px] lg:auto-rows-[28px] grid-flow-row-dense gap-1.5 sm:gap-2">
            {displayGalleryItems.map((item) => {
              const rawRatio = String(item.aspect || item.aspectRatio || '16:9').trim();
              const spanClass =
                rawRatio === '9:16'
                  ? 'col-span-1 row-span-8 sm:row-span-9'
                  : rawRatio === '1:1'
                  ? 'col-span-1 row-span-4 sm:row-span-5'
                  : rawRatio === '4:3'
                  ? 'col-span-2 row-span-6 sm:row-span-8'
                  : 'col-span-2 row-span-5 sm:row-span-6';
              return (
                <div key={item.id} className={cn("min-w-0 h-full", spanClass)}>
                  <GalleryItemCard
                    item={item}
                    fillCell={true}
                    activeTab={activeTab}
                    pollMsg={pollMsg}
                    isUpscaling={!!upscalingItems[item.id]}
                    onOpenLightbox={onOpenLightbox}
                    onDeleteItem={onDeleteItem}
                    onUpscale={onUpscale}
                    onSetFirstFrame={onSetFirstFrame}
                    onSetLastFrame={onSetLastFrame}
                    onExtendVideo={onExtendVideo}
                    onDownload={onDownload}
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}

