import React from 'react';
import {
  ArrowsClockwise,
  Sparkle,
  VideoCamera,
  Coins,
  SlidersHorizontal,
  FilmStrip,
  Lightning,
} from '@phosphor-icons/react';
import { cn } from '../../../lib/utils';

export function RemixHeader({ studio }) {
  const {
    shorts,
    handleStartGeneration,
    isGenerating,
    generationProgress,
    isInfluencerMode,
    costAmount,
    historyList,
    isMobile,
    mobileTab,
    setMobileTab,
  } = studio;

  return (
    <>
      {/* Top Header Bar */}
      <div className="h-14 border-b border-white/10 px-3 sm:px-6 flex items-center justify-between bg-black/40 backdrop-blur-xl z-20 shrink-0">
        <div className="flex items-center gap-2 sm:gap-6">
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-white tracking-wide">Remix Studio</span>
          </div>
        </div>

        {/* Header Actions */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Credit Pill */}
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/[0.04] border border-white/10 text-xs text-zinc-300">
            <Coins size={14} className="text-[#D4FF00]" />
            <span className="hidden sm:inline">Shorts Balance:</span>
            <span className="font-bold text-white">{shorts ?? 0}</span>
          </div>

          {/* Quick Header Generate Button */}
          <button
            onClick={handleStartGeneration}
            disabled={isGenerating}
            className={`px-3 sm:px-4 py-2 rounded-xl font-black uppercase tracking-wider text-[11px] sm:text-xs flex items-center gap-1.5 sm:gap-2 transition-all ${
              isGenerating
                ? 'bg-zinc-800 text-zinc-400 cursor-not-allowed border border-white/10'
                : 'bg-[#D4FF00] hover:bg-[#bce400] text-black shadow-[0_0_20px_rgba(212,255,0,0.3)] active:scale-95'
            }`}
          >
            {isGenerating ? (
              <>
                <ArrowsClockwise size={14} className="animate-spin text-black" />
                <span>{generationProgress}%</span>
              </>
            ) : (
              <>
                <Lightning size={14} weight="fill" />
                <span className="hidden sm:inline">Generate • {isInfluencerMode ? '6 Shorts' : `${costAmount} Shorts`}</span>
                <span className="sm:hidden">{isInfluencerMode ? '6⚡' : `${costAmount}⚡`}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* ── MOBILE VIEW TAB SWITCHER (MATCHING UGC & GENERATOR STUDIO) ── */}
      {isMobile && (
        <div className="flex lg:hidden items-center justify-between px-3 py-2 bg-[#08080c] border-b border-white/[0.08] shrink-0 z-30">
          <div className="flex items-center gap-1 bg-black/60 p-1 rounded-xl border border-white/10 w-full">
            <button
              type="button"
              onClick={() => setMobileTab('controls')}
              className={cn(
                "flex-1 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer",
                mobileTab === 'controls'
                  ? "bg-[#D4FF00] text-black shadow-md shadow-[#D4FF00]/25 font-black"
                  : "text-zinc-400 hover:text-white"
              )}
            >
              <SlidersHorizontal size={14} weight="bold" />
              <span>Remix Controls</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileTab('gallery')}
              className={cn(
                "flex-1 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer relative",
                mobileTab === 'gallery'
                  ? "bg-[#D4FF00] text-black shadow-md shadow-[#D4FF00]/25 font-black"
                  : "text-zinc-400 hover:text-white"
              )}
            >
              <FilmStrip size={14} weight="bold" />
              <span>Gallery</span>
              {historyList.length > 0 && (
                <span className={cn(
                  "text-[9px] font-mono px-1.5 py-0.2 rounded-full ml-1",
                  mobileTab === 'gallery' ? "bg-black/25 text-black font-extrabold" : "bg-white/10 text-white/70"
                )}>
                  {historyList.length}
                </span>
              )}
              {isGenerating && (
                <span className="w-2 h-2 rounded-full bg-[#D4FF00] animate-ping ml-1" />
              )}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
