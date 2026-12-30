import React, { useState, useRef, useEffect } from 'react';
import { Search, X, Plus, Film, Image as ImageIcon, Flame } from 'lucide-react';
import { cn } from '../../../lib/utils';
import {
  COMIC_TITLE_STYLE,
  DiscountSticker,
  SunburstHeaderBackdrop,
} from '../../pricing/StickerPricingCard';

const VIRAL_STICKER_THEME = {
  rayA: 'rgba(213, 255, 64, 0.42)',
  rayB: 'rgba(56, 189, 248, 0.28)',
  headerGlow: 'rgba(213, 255, 64, 0.24)',
};

function ViralHalftoneBackdrop() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 420 110"
      preserveAspectRatio="xMaxYMid slice"
      className="pointer-events-none absolute inset-0 h-full w-full opacity-90"
    >
      <defs>
        <pattern id="templates-viral-halftone" width="8" height="8" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.05" fill="#D5FF40" fillOpacity="0.14" />
        </pattern>
        <radialGradient id="templates-viral-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#D5FF40" stopOpacity="0.34" />
          <stop offset="65%" stopColor="#38BDF8" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#0B0B10" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="420" height="110" fill="url(#templates-viral-halftone)" />
      <circle cx="360" cy="52" r="64" fill="url(#templates-viral-glow)" />
      <path
        d="M358 22 L363 40 L381 45 L363 50 L358 68 L353 50 L335 45 L353 40 Z"
        fill="#FFE135"
        fillOpacity="0.88"
        stroke="#0B0B10"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <circle cx="322" cy="30" r="3.5" fill="#38BDF8" stroke="#0B0B10" strokeWidth="1.3" />
      <circle cx="394" cy="72" r="3.5" fill="#D5FF40" stroke="#0B0B10" strokeWidth="1.3" />
    </svg>
  );
}

export function TemplatesHeader({
  isAdmin,
  isLoading = false,
  activeMediaTab,
  setActiveMediaTab,
  videoCount = 0,
  imageCount = 0,
  searchQuery,
  setSearchQuery,
  onOpenAdminUpload,
}) {
  const isImageTab = activeMediaTab === 'image';
  const showLoadingCounts = isLoading && videoCount === 0 && imageCount === 0;
  const [searchOpen, setSearchOpen] = useState(Boolean(searchQuery));
  const searchInputRef = useRef(null);

  useEffect(() => {
    if (searchOpen) {
      requestAnimationFrame(() => searchInputRef.current?.focus());
    }
  }, [searchOpen]);

  const handleCloseSearch = () => {
    setSearchQuery('');
    setSearchOpen(false);
  };

  return (
    <>
      {/* 1. Sticker-Format Viral Hero Banner (scrolls up naturally out of view) */}
      <div
        style={{
          background: 'linear-gradient(135deg, #10241A 0%, #0D1624 52%, #090B12 100%)',
        }}
        className="relative overflow-hidden rounded-2xl border-2 border-[#0B0B10] px-3.5 py-3 sm:px-4 sm:py-3.5 shadow-[0_0_0_1px_rgba(213,255,64,0.45),0_5px_0_#08090C,0_12px_28px_rgba(0,0,0,0.65)]"
      >
        <SunburstHeaderBackdrop theme={VIRAL_STICKER_THEME} heightClass="h-28" />
        <ViralHalftoneBackdrop />

        <div className="relative z-10 flex items-center gap-3">
          {/* Tilted Comic Flame Sticker Badge */}
          <span className="grid size-10 sm:size-11 shrink-0 -rotate-6 place-items-center rounded-xl border-2 border-[#0B0B10] bg-[#D5FF40] text-[#0B0B10] shadow-[2px_3px_0_#0B0B10]">
            <Flame className="size-5 sm:size-6 fill-[#0B0B10]/15 stroke-[2.5]" aria-hidden="true" />
          </span>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h1
                style={COMIC_TITLE_STYLE}
                className="text-sm sm:text-lg font-black italic uppercase tracking-tight text-white leading-none"
              >
                {isImageTab ? (
                  <>
                    Create <span className="text-[#D5FF40]">Viral Shots</span>
                  </>
                ) : (
                  <>
                    Make Your Reel <span className="text-[#D5FF40]">Go Viral</span>
                  </>
                )}
              </h1>
              <DiscountSticker
                label={isImageTab ? 'TRENDING' : 'VIRAL REELS'}
                shape="burst"
                className="px-2 py-0.5 text-[9px]"
              />
            </div>
            <p className="mt-1 text-[11px] sm:text-xs font-semibold leading-snug text-white/90 drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">
              {isImageTab
                ? 'Pick a viral template, drop your photo & remix scroll-stopping shots in seconds.'
                : 'Use a trending template, drop your photo & create a reel ready to go viral.'}
            </p>
          </div>
        </div>
      </div>

      {/* 2. Sticky Header Bar: Video/Image Tabs fill up to the Corner Search Icon; tapping Search opens full bar */}
      <div className="sticky top-0 z-40 -mx-2.5 sm:-mx-6 lg:-mx-8 px-2.5 sm:px-6 lg:px-8 py-2 bg-[#0C0C0E]/92 backdrop-blur-xl border-b border-white/[0.08]">
        <div className="flex items-center gap-1.5">
          {searchOpen ? (
            <div className="relative flex-1 min-w-0">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#D5FF40]/90 pointer-events-none"
              />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') handleCloseSearch();
                }}
                placeholder={isImageTab ? 'Search image templates...' : 'Search video templates...'}
                className="w-full h-[34px] pl-9 pr-8 py-1 rounded-xl bg-black/80 border border-[#D5FF40]/55 text-white placeholder-[#C0C2B8]/55 text-xs font-medium focus:outline-none focus:border-[#D5FF40] transition-colors"
              />
              <button
                type="button"
                onClick={handleCloseSearch}
                aria-label="Close search"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 text-[#C0C2B8] hover:text-white cursor-pointer touch-manipulation"
              >
                <X size={14} />
              </button>
            </div>
          ) : (
            <>
              {/* Video / Image Switcher fills full width right up to the corner search icon */}
              <div className="flex-1 min-w-0 grid grid-cols-2 gap-1 p-0.5 rounded-xl bg-black/70 border border-[#2A2E3D]">
                <button
                  type="button"
                  onClick={() => setActiveMediaTab('video')}
                  className={cn(
                    'min-h-[30px] flex items-center justify-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-black uppercase tracking-wider transition-all cursor-pointer active:scale-[0.98] touch-manipulation',
                    !isImageTab
                      ? 'bg-[#D5FF40] text-[#0C0C0E] shadow-[0_0_12px_rgba(213,255,64,0.28)]'
                      : 'text-[#C0C2B8] hover:text-white hover:bg-white/5'
                  )}
                >
                  <Film size={12} className={!isImageTab ? 'text-[#0C0C0E]' : 'text-[#D5FF40]'} />
                  <span>Video</span>
                  <span
                    className={cn(
                      'text-[9.5px] font-mono font-extrabold px-1 py-0.5 rounded',
                      !isImageTab ? 'bg-black/20 text-[#0C0C0E]' : 'bg-white/10 text-[#C0C2B8]'
                    )}
                  >
                    {showLoadingCounts ? '…' : videoCount}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveMediaTab('image')}
                  className={cn(
                    'min-h-[30px] flex items-center justify-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-black uppercase tracking-wider transition-all cursor-pointer active:scale-[0.98] touch-manipulation',
                    isImageTab
                      ? 'bg-[#D5FF40] text-[#0C0C0E] shadow-[0_0_12px_rgba(213,255,64,0.28)]'
                      : 'text-[#C0C2B8] hover:text-white hover:bg-white/5'
                  )}
                >
                  <ImageIcon size={12} className={isImageTab ? 'text-[#0C0C0E]' : 'text-[#D5FF40]'} />
                  <span>Image</span>
                  <span
                    className={cn(
                      'text-[9.5px] font-mono font-extrabold px-1 py-0.5 rounded',
                      isImageTab ? 'bg-black/20 text-[#0C0C0E]' : 'bg-white/10 text-[#C0C2B8]'
                    )}
                  >
                    {showLoadingCounts ? '…' : imageCount}
                  </span>
                </button>
              </div>

              {/* Corner Search Icon Button */}
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                aria-label="Search templates"
                title="Search templates"
                className="size-[34px] rounded-xl bg-black/70 hover:bg-white/[0.08] border border-[#2A2E3D] hover:border-[#D5FF40]/50 text-[#C0C2B8] hover:text-[#D5FF40] flex items-center justify-center transition-colors cursor-pointer touch-manipulation shrink-0"
              >
                <Search size={14} />
              </button>
            </>
          )}

          {isAdmin && (
            <button
              type="button"
              onClick={onOpenAdminUpload}
              className="h-[34px] px-2.5 rounded-xl bg-[#D5FF40] hover:bg-[#BEE830] text-[#0C0C0E] font-black text-[11px] uppercase tracking-wider transition-all shadow-[0_0_14px_rgba(213,255,64,0.28)] active:scale-95 cursor-pointer flex items-center justify-center gap-1 shrink-0 touch-manipulation"
              title={isImageTab ? 'Upload New Image Template' : 'Upload New 9:16 Video Template'}
            >
              <Plus size={13} className="stroke-[3]" />
              <span>Add</span>
            </button>
          )}
        </div>
      </div>
    </>
  );
}
