"use client";

import React from "react";
import {
  TrendingUp,
  Flame,
  ArrowUpRight,
  Sparkles,
  QrCode,
  Smartphone,
  Music2,
  Video,
  ChevronRight,
  Hash,
  Layers,
  Lightbulb,
} from "lucide-react";
import {
  HASHTAGS,
  NICHE_PILLS,
  POPPING_IG_FORMATS,
  TRENDING_AUDIOS,
} from "../storyBankConstants";
import { type StoryBankStudio } from "../hooks/useStoryBankStudio";

export function StoryBankRightPanel({ studio }: { studio: StoryBankStudio }) {
  const {
    rightDrawerOpen,
    setRightDrawerOpen,
    trendingTopics,
    handleApplyTrendingTopic,
    activeMemory,
    userName,
    activeAngle,
    handleOpenQrModal,
    isQrModalOpen,
    setIsQrModalOpen,
    handleApplyPoppingFormat,
    handleApplySuggestionEngine,
    selectedAudioName,
    selectedNichePill,
    setSelectedAudioName,
    setSelectedNichePill,
    setToastMessage,
    suggestionApplied,
  } = studio as any;

  return (
        <aside
          className={`lg:sticky lg:top-[60px] lg:h-[calc(100vh-80px)] lg:overflow-y-auto bg-[#14161D] lg:rounded-[20px] border-t lg:border border-[#EDE8E3] shadow-[0_8px_30px_rgba(0,0,0,0.03)] fixed inset-x-0 bottom-0 z-40 lg:z-0 rounded-t-[24px] transition-transform duration-300 ${
            rightDrawerOpen
              ? "translate-y-0"
              : "translate-y-[calc(100%-48px)] lg:translate-y-0"
          }`}
        >
          <div
            className="lg:hidden flex justify-center pt-2.5 pb-1 cursor-pointer"
            onClick={() => setRightDrawerOpen(!rightDrawerOpen)}
          >
            <div className="w-10 h-1 rounded-full bg-[#EDE8E3]" />
          </div>

          <div className="p-3.5 border-b border-[#EDE8E3] flex items-center justify-between">
            <div>
              <h3 className="serif text-[17px] flex items-center gap-1.5 font-normal">
                <span className="w-5 h-5 rounded-full bg-[#0066FF] text-white grid place-items-center">
                  <TrendingUp size={11} />
                </span>{" "}
                What&apos;s popping on IG
              </h3>
              <p className="text-[11px] text-[#8A8784]">
                High-attention formats today
              </p>
            </div>
            <span className="text-[9px] mono px-2 py-0.5 rounded-full bg-[#EFF5FF] text-[#0066FF]">
              live 2h ago
            </span>
          </div>

          <div className="p-3 space-y-3.5">
            {/* 1. Top Formats Today */}
            <div>
              <p className="text-[11px] mono uppercase tracking-widest text-[#8A8784] flex items-center gap-1">
                <Layers size={12} /> Top Formats Today
              </p>
              <div className="mt-3 space-y-2">
                {POPPING_IG_FORMATS.map((fmt: any) => (
                  <div
                    key={fmt.title}
                    onClick={() => handleApplyPoppingFormat(fmt)}
                    className="group rounded-[16px] border border-[#EDE8E3] bg-[#14161D] p-3 hover:border-[#0066FF]/40 hover:shadow-[0_8px_20px_rgba(0,102,255,0.08)] transition cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[13px] font-medium leading-tight">
                        &ldquo;{fmt.title}&rdquo;
                      </p>
                      <ChevronRight
                        size={14}
                        className="opacity-40 group-hover:opacity-100 transition shrink-0"
                      />
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <span className="text-[11px] mono px-1.5 py-0.5 rounded bg-[#EDE8E3]">
                        {fmt.views}
                      </span>
                      <span className="text-[11px] mono text-emerald-600">
                        {fmt.growth}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 2. Trending Audio */}
            <div>
              <p className="text-[11px] mono uppercase tracking-widest text-[#8A8784] flex items-center gap-1">
                <Music2 size={12} /> Trending Audio
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {TRENDING_AUDIOS.map((aud: any) => {
                  const isPicked = selectedAudioName === aud.name;
                  return (
                    <div
                      key={aud.name}
                      onClick={() => {
                        setSelectedAudioName(aud.name);
                        setToastMessage(`Audio locked: ${aud.name} (${aud.use})`);
                      }}
                      className={`rounded-[14px] bg-[#111] text-white p-3 cursor-pointer transition border ${
                        isPicked ? "border-[#FF6B35]" : "border-transparent"
                      }`}
                    >
                      <div className="flex gap-[2px] h-6 items-end">
                        {aud.bars.map((h: number, d: number) => (
                          <div
                            key={d}
                            className="w-[3px] bg-[#14161D]/80 rounded-full"
                            style={{ height: `${h}%` }}
                          />
                        ))}
                      </div>
                      <p className="mt-2 text-[11px] font-medium leading-tight">
                        {aud.name}
                      </p>
                      <p className="text-[10px] mono opacity-60">{aud.use}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 3. Your Niche • AI UGC */}
            <div>
              <p className="text-[11px] mono uppercase tracking-widest text-[#8A8784]">
                Your Niche • AI UGC
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {NICHE_PILLS.map((pill: string) => {
                  const isSel = selectedNichePill === pill;
                  return (
                    <span
                      key={pill}
                      onClick={() => {
                        setSelectedNichePill(pill);
                        setToastMessage(`Niche focus updated: ${pill}`);
                      }}
                      className={`px-2.5 py-1 rounded-full border text-[12px] cursor-pointer transition ${
                        isSel
                          ? "bg-[#EFF5FF] border-[#0066FF] text-[#0066FF] font-medium"
                          : "border-[#EDE8E3] bg-[#14161D] hover:bg-[#EFF5FF]"
                      }`}
                    >
                      {pill}
                    </span>
                  );
                })}
              </div>
            </div>

            {/* 4. Blue Suggestion Engine Card */}
            <div className="rounded-[20px] bg-[#0066FF] text-white p-4 relative overflow-hidden">
              <div className="absolute -right-10 -top-10 w-32 h-32 rounded-full bg-[#14161D]/10 blur-xl pointer-events-none" />
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-full bg-[#14161D] text-[#0066FF] grid place-items-center">
                  <Lightbulb size={14} />
                </div>
                <p className="text-[11px] mono uppercase tracking-widest opacity-80">
                  Suggestion Engine
                </p>
              </div>

              <p className="mt-3 text-[14px] leading-snug font-medium">
                Based on your memory{" "}
                <span className="px-1.5 py-0.5 rounded bg-[#14161D] text-[#0066FF] text-[11px]">
                  &apos;{activeMemory.title}&apos;
                </span>{" "}
                + trending{" "}
                <span className="px-1.5 py-0.5 rounded bg-[#14161D]/15 border border-white/20 text-[11px]">
                  &apos;POV&apos; format
                </span>{" "}
                →
              </p>

              <div className="mt-3 rounded-[12px] bg-[#14161D] text-[#111111] p-3">
                <p className="text-[13px] font-semibold">
                  {suggestionApplied
                    ? "✓ Angle applied to script — check HOOK beat"
                    : activeMemory.suggestionTitle}
                </p>
                <p className="mt-1 text-[11px] text-[#8A8784]">
                  {activeMemory.suggestionSub}
                </p>
              </div>

              <button
                type="button"
                onClick={handleApplySuggestionEngine}
                className="mt-3 w-full h-9 rounded-full bg-[#14161D] text-[#0066FF] text-[12px] font-semibold hover:bg-[#F5F8FF] transition cursor-pointer"
              >
                {suggestionApplied ? "Angle in use" : "Use this angle"}
              </button>
            </div>

            {/* 5. Hashtags for this reel */}
            <div>
              <p className="text-[11px] mono uppercase tracking-widest text-[#8A8784] flex items-center gap-1">
                <Hash size={12} /> Hashtags for this reel
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {HASHTAGS.map((tag: string) => (
                  <span
                    key={tag}
                    onClick={() => {
                      navigator.clipboard?.writeText(tag);
                      setToastMessage(`Copied ${tag}`);
                    }}
                    className="px-2.5 py-1 rounded-full bg-[#F3F0EB] text-[11px] mono cursor-pointer hover:bg-[#111] hover:text-white transition"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </aside>
  );
}
