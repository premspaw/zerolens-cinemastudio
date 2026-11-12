"use client";

import React from "react";
import {
  Menu,
  Sparkles,
  TrendingUp,
  QrCode,
  X,
} from "lucide-react";
import { type StoryBankStudio } from "../hooks/useStoryBankStudio";

export function StoryBankHeader({ studio }: { studio: StoryBankStudio }) {
  const {
    hideHeader,
    leftDrawerOpen,
    setLeftDrawerOpen,
    rightDrawerOpen,
    setRightDrawerOpen,
    userName,
    filteredMemories,
    activeLifeCategory,
    setActiveLifeCategory,
    searchQuery,
    setSearchQuery,
    isFilterDrawerOpen,
    setIsFilterDrawerOpen,
    handleOpenRecordStage,
    memoryBankList,
  } = studio as any;

  if (hideHeader) return null;

  return (
        <header className="sticky top-0 z-30 backdrop-blur-xl bg-[#14161D]/80 border-b border-[#EDE8E3]">
          <div className="mx-auto max-w-[1600px] px-3 md:px-5 h-[56px] flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setLeftDrawerOpen(!leftDrawerOpen)}
                className="lg:hidden p-1.5 rounded-full border border-[#EDE8E3] bg-[#14161D] cursor-pointer"
              >
                {leftDrawerOpen ? <X size={15} /> : <Menu size={15} />}
              </button>
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-full bg-[#111111] text-[#FFFEFB] grid place-items-center font-bold text-[11px]">
                  P
                </div>
                <span className="font-semibold tracking-tight lowercase text-sm">
                  {userName}&apos;s studio
                </span>
                <span className="hidden md:inline-flex ml-1.5 px-2 py-0.5 rounded-full bg-[#111111] text-[#FFFEFB] text-[9px] mono">
                  AI DIRECTOR v2
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="hidden md:flex items-center gap-2 text-[11px] mono px-2.5 py-1 rounded-full bg-[#14161D] border border-[#EDE8E3] shadow-xs">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span>analyzing {memoryBankList.length} memories • live</span>
              </div>

              <button
                type="button"
                onClick={handleOpenRecordStage}
                className="hidden sm:inline-flex items-center gap-1.5 text-[10px] mono font-semibold px-2.5 py-1 rounded-full bg-[#111111] text-white hover:bg-[#FF6B35] transition cursor-pointer"
              >
                <QrCode size={12} />
                <span>Teleprompter + QR</span>
              </button>

              <button
                type="button"
                onClick={() => setRightDrawerOpen(!rightDrawerOpen)}
                className="lg:hidden p-1.5 rounded-full border border-[#EDE8E3] bg-[#14161D] cursor-pointer"
              >
                <TrendingUp size={15} />
              </button>
            </div>
          </div>
        </header>
  );
}
