import React from 'react';
import CoinIcon from '../../common/CoinIcon';
import {
  Coins,
  SlidersHorizontal,
  FilmStrip,
} from '@phosphor-icons/react';
import { cn } from '../../../lib/utils';

export function RemixHeader({ studio }) {
  const {
    shorts,
    isGenerating,
    historyList,
    mobileTab,
    setMobileTab,
  } = studio;

  return (
    <div className="hidden lg:flex h-12 border-b border-white/10 px-3 sm:px-5 items-center justify-between gap-2.5 bg-[#08080c]/90 backdrop-blur-xl z-20 shrink-0">
      {/* Left: Remix Controls & Gallery Switcher at the very top */}
      <div className="flex lg:hidden items-center gap-1 bg-black/60 p-1 rounded-xl border border-white/10 flex-1 max-w-md">
        <button
          type="button"
          onClick={() => setMobileTab('controls')}
          className={cn(
            "flex-1 py-1.5 px-2.5 rounded-lg text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer",
            mobileTab === 'controls'
              ? "bg-[#D4FF00] text-black shadow-md shadow-[#D4FF00]/25"
              : "text-zinc-400 hover:text-white"
          )}
        >
          <SlidersHorizontal size={13} weight="bold" className="shrink-0" />
          <span className="truncate">Remix Controls</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('gallery')}
          className={cn(
            "flex-1 py-1.5 px-2.5 rounded-lg text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer relative",
            mobileTab === 'gallery'
              ? "bg-[#D4FF00] text-black shadow-md shadow-[#D4FF00]/25"
              : "text-zinc-400 hover:text-white"
          )}
        >
          <FilmStrip size={13} weight="bold" className="shrink-0" />
          <span className="truncate">Gallery</span>
          {historyList.length > 0 && (
            <span
              className={cn(
                "text-[9px] font-mono px-1.5 py-0.2 rounded-full",
                mobileTab === 'gallery'
                  ? "bg-black/25 text-black font-extrabold"
                  : "bg-white/10 text-white/70"
              )}
            >
              {historyList.length}
            </span>
          )}
          {isGenerating && (
            <span className="w-2 h-2 rounded-full bg-[#D4FF00] animate-ping" />
          )}
        </button>
      </div>

      {/* Right Corner: Only Total Coins Pill */}
      <div className="ml-auto flex items-center shrink-0">
        <div
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/[0.04] border border-amber-400/20 text-xs text-zinc-300 tabular-nums"
          title="Total Coins Balance"
        >
          <CoinIcon size={15} />
          <span className="hidden sm:inline text-zinc-400">Coins:</span>
          <span className="font-bold text-amber-200">{shorts ?? 0}</span>
        </div>
      </div>
    </div>
  );
}
