"use client";

import React from "react";
import {
  Search,
  Sparkles,
  ChevronRight,
  TrendingUp,
  Layers,
  Flame,
  Clock3,
  Mic,
  Play,
} from "lucide-react";
import { CATEGORY_META } from "@zeroedits/lib/zee-brain";
import { type StoryBankStudio } from "../hooks/useStoryBankStudio";

export function StoryBankSidebar({ studio }: { studio: StoryBankStudio }) {
  const {
    leftDrawerOpen,
    setLeftDrawerOpen,
    memoryBankList,
    selectedMemoryId,
    setSelectedMemoryId,
    activeLifeCategory,
    setActiveLifeCategory,
    searchQuery,
    setSearchQuery,
    filteredMemories,
    activeMemory,
    handleSelectMemory,
  } = studio as any;

  return (
        <aside
          className={`lg:sticky lg:top-[60px] lg:h-[calc(100vh-80px)] bg-[#14161D] lg:rounded-[20px] border-y lg:border border-[#EDE8E3] shadow-[0_8px_30px_rgba(0,0,0,0.03)] flex flex-col fixed inset-y-0 left-0 z-40 w-[280px] lg:w-auto transition-transform duration-300 ${
            leftDrawerOpen
              ? "translate-x-0"
              : "-translate-x-full lg:translate-x-0"
          }`}
        >
          <div className="p-3.5 border-b border-[#EDE8E3]">
            <div className="flex items-center justify-between">
              <h3 className="serif text-[18px] tracking-tight font-normal">
                Memory Bank
              </h3>
              <span className="text-[10px] mono px-2 py-0.5 rounded-full bg-[#111] text-white">
                {memoryBankList.length} compact
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-[#8A8784]">
              Voice logs compressed for reel scripts
            </p>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-2">
            {memoryBankList.map((mem: any, idx: number) => {
              const isSelected = mem.id === activeMemory.id;
              return (
                <div
                  key={`${mem.id}-${idx}`}
                  onClick={() => handleSelectMemory(mem)}
                  className={`group relative rounded-[16px] border p-3 hover:shadow-[0_8px_24px_rgba(0,0,0,0.06)] hover:-translate-y-[1px] transition-all cursor-pointer ${
                    isSelected
                      ? "border-[#111111] bg-[#FFFEFB] shadow-[0_8px_24px_rgba(0,0,0,0.06)]"
                      : "border-[#EDE8E3] bg-[#14161D]"
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex gap-2.5 min-w-0">
                      <div
                        className="w-9 h-9 rounded-[10px] grid place-items-center shrink-0"
                        style={{ background: mem.color }}
                      >
                        <Mic size={14} className="text-[#111111]" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[13px] font-semibold leading-tight truncate">
                          {mem.title}
                        </p>
                        <div className="flex items-center gap-1.5 mt-1">
                          <span className="text-[10px] mono px-1.5 py-0.5 rounded-full bg-[#EDE8E3]">
                            {mem.emotion}
                          </span>
                          <span className="text-[10px] mono text-[#8A8784] flex items-center gap-1">
                            <Clock3 size={10} />
                            {mem.time}
                          </span>
                        </div>
                      </div>
                    </div>
                    <span
                      className={`w-5 h-5 rounded-full grid place-items-center shrink-0 ${
                        isSelected
                          ? "bg-[#FF6B35] text-white"
                          : "bg-[#111111] text-[#FFFEFB]"
                      }`}
                    >
                      <Play size={10} fill="currentColor" />
                    </span>
                  </div>

                  {/* 22-bar Waveform */}
                  <div className="mt-3 flex items-end gap-[2px] h-[18px]">
                    {Array.from({ length: 22 }).map((_, d) => {
                      const barHeight =
                        30 +
                        Math.abs(Math.sin(d * 1.2 + (idx + 1)) * 50) +
                        ((d * 7) % 18);
                      return (
                        <div
                          key={d}
                          className={`flex-1 rounded-full transition-colors ${
                            isSelected
                              ? "bg-[#111111]"
                              : "bg-[#EDE8E3] group-hover:bg-[#111111]"
                          }`}
                          style={{ height: `${Math.min(100, barHeight)}%` }}
                        />
                      );
                    })}
                  </div>

                  <p className="mt-2 text-[11px] text-[#8A8784] mono">
                    {mem.note}
                  </p>
                </div>
              );
            })}

            {/* Bottom Dark Personalization Signal Box */}
            <div className="rounded-[16px] bg-[#111] text-white p-4 mt-2">
              <p className="text-[12px] mono opacity-60">
                PERSONALIZATION SIGNAL
              </p>
              <p className="mt-2 text-[13px] leading-snug">
                Analyzed @premspawar — your followers love AI tutorials (78%
                saves), you post 8pm best. Voice = fast + vulnerable.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <span className="text-[11px] px-2 py-1 rounded-full bg-[#14161D]/10">
                  Business: AI automation
                </span>
                <span className="text-[11px] px-2 py-1 rounded-full bg-[#14161D]/10">
                  Niche: AI UGC ADS
                </span>
              </div>
            </div>
          </div>

          <div className="p-3 border-t border-[#EDE8E3] lg:hidden">
            <button
              type="button"
              onClick={() => setLeftDrawerOpen(false)}
              className="w-full h-10 rounded-full bg-[#111111] text-[#FFFEFB] text-sm cursor-pointer"
            >
              Close
            </button>
          </div>
        </aside>
  );
}
