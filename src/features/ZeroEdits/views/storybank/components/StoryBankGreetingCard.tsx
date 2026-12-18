import React from "react";
import { Sparkles, Eye, Flame, RefreshCw, Edit3, Smartphone } from "lucide-react";

interface StoryBankGreetingCardProps {
  activeMemory: any;
  handleRegenerateAngle: () => void;
  setIsEditingFullScript: (val: boolean) => void;
  setIsRecordStageOpen: (val: boolean) => void;
  handleLockAndProceed: () => void;
  memoryBankList: any[];
  handleSelectMemory: (mem: any) => void;
}

export default function StoryBankGreetingCard({
  activeMemory,
  handleRegenerateAngle,
  setIsEditingFullScript,
  setIsRecordStageOpen,
  handleLockAndProceed,
  memoryBankList,
  handleSelectMemory,
}: StoryBankGreetingCardProps) {
  return (
    <div className="relative overflow-hidden rounded-[24px] sm:rounded-[28px] border border-[#2A2E3D] bg-[#14161D] p-4 sm:p-6 shadow-[0_4px_24px_rgba(0,0,0,0.5)] font-['Poppins',sans-serif]">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-1.5">
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#0C0C0E] border border-[#2A2E3D] text-[#D5FF40] text-[10px] mono font-bold tracking-wide">
            <Sparkles size={11} className="text-[#D5FF40]" /> ZEROEDITS SCRIPT LAB
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-950/40 text-emerald-300 border border-emerald-500/30 text-[10.5px] mono font-semibold">
            <Eye size={11} /> High Save Potential
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#D5FF40]/10 text-[#D5FF40] border border-[#D5FF40]/30 text-[10.5px] mono font-semibold">
            <Flame size={11} /> Ready to Shoot
          </span>
        </div>

        <div className="flex items-center gap-1.5 text-[11px] mono text-[#C0C2B8]">
          <span className="w-2 h-2 rounded-full bg-[#D5FF40] animate-pulse" />
          <span>
            active memory: <strong className="text-white font-bold">{activeMemory?.title}</strong>
          </span>
        </div>
      </div>

      {/* Headline with Design Selection Box */}
      <div className="text-center py-2 sm:py-3">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 mb-2 rounded-full bg-[#0C0C0E] border border-[#2A2E3D] text-[10.5px] mono font-bold text-[#D5FF40] shadow-2xs">
          <span className="w-1.5 h-1.5 rounded-full bg-[#D5FF40] animate-ping" />
          <span>ZAI (Z) • Autonomous Director for ZeroLensAI</span>
        </div>
        <h1 className="text-[24px] sm:text-[34px] font-black text-white tracking-tight leading-[1.2]">
          Transform{" "}
          <span className="relative inline-block px-3 py-0.5 mx-1.5 rounded-md bg-[#D5FF40]/15 text-[#D5FF40] font-mono font-bold text-[0.88em] border border-[#D5FF40]/50 shadow-2xs">
            {/* 4 corner handles */}
            <span className="absolute -top-1 -left-1 w-2 h-2 rounded-xs bg-[#D5FF40] border border-[#0A0B0E] shadow-xs" />
            <span className="absolute -top-1 -right-1 w-2 h-2 rounded-xs bg-[#D5FF40] border border-[#0A0B0E] shadow-xs" />
            <span className="absolute -bottom-1 -left-1 w-2 h-2 rounded-xs bg-[#D5FF40] border border-[#0A0B0E] shadow-xs" />
            <span className="absolute -bottom-1 -right-1 w-2 h-2 rounded-xs bg-[#D5FF40] border border-[#0A0B0E] shadow-xs" />
            {activeMemory?.title?.toLowerCase()}
          </span>{" "}
          into viral scripts.
        </h1>
        <p className="mt-1.5 text-[12px] sm:text-[13px] text-[#C0C2B8] max-w-[65ch] mx-auto">
          Z mined your Memory Gathering vault to synthesize 3 authentic 9:16 Reel scripts anchored to your spoken A-Roll, cleanest Gallery B-Roll slices, and seamless infinite loop payoffs.
        </p>

        {/* Action Pills Row */}
        <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2">
          <button data-zl-action="generate"
            type="button"
            onClick={handleRegenerateAngle}
            className="px-3 py-1.5 rounded-full bg-[#0C0C0E] hover:bg-[#14161D] border border-[#2A2E3D] hover:border-[#D5FF40]/60 text-white text-[11px] mono font-semibold flex items-center gap-1.5 transition active:scale-95 shadow-2xs cursor-pointer"
          >
            <RefreshCw size={11} className="text-[#D5FF40]" />
            <span>Regenerate Hooks</span>
          </button>
          <button
            type="button"
            onClick={() => setIsEditingFullScript(true)}
            className="px-3 py-1.5 rounded-full bg-[#0C0C0E] hover:bg-[#14161D] border border-[#2A2E3D] hover:border-[#D5FF40]/60 text-white text-[11px] mono font-semibold flex items-center gap-1.5 transition active:scale-95 shadow-2xs cursor-pointer"
          >
            <Edit3 size={11} className="text-[#D5FF40]" />
            <span>Custom Script</span>
          </button>
          <button
            type="button"
            onClick={() => setIsRecordStageOpen(true)}
            className="px-3 py-1.5 rounded-full bg-[#0C0C0E] hover:bg-[#14161D] border border-[#2A2E3D] hover:border-[#D5FF40]/60 text-white text-[11px] mono font-semibold flex items-center gap-1.5 transition active:scale-95 shadow-2xs cursor-pointer"
          >
            <Smartphone size={11} className="text-[#D5FF40]" />
            <span>Teleprompter</span>
          </button>
          <button
            type="button"
            onClick={handleLockAndProceed}
            className="px-4 py-1.5 rounded-full bg-[#D5FF40] hover:bg-[#C0EC2B] border border-[#2A2E3D] text-[#0A0B0E] text-[11px] mono font-bold flex items-center gap-1.5 shadow-[0_4px_16px_rgba(213,255,64,0.4)] transition active:scale-95 cursor-pointer"
          >
            <Sparkles size={11} />
            <span>Load into Studio</span>
          </button>
        </div>
      </div>

      {/* Horizontal Story Quick-Switcher Chips */}
      <div className="mt-2.5 pt-2 border-t border-[#2A2E3D] flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-0.5">
        <span className="text-[10px] mono uppercase font-bold text-[#C0C2B8] shrink-0 mr-1">Switch Story:</span>
        {memoryBankList.slice(0, 6).map((mem, idx) => {
          const isSelected = mem.id === activeMemory?.id;
          return (
            <button
              key={`${mem.id}-${idx}`}
              type="button"
              onClick={() => handleSelectMemory(mem)}
              className={`h-6 px-3 rounded-full text-[11px] mono font-bold shrink-0 transition flex items-center gap-1.5 cursor-pointer border ${
                isSelected
                  ? "bg-[#D5FF40] text-[#0A0B0E] border-[#D5FF40] shadow-xs"
                  : "bg-[#0C0C0E] text-[#C0C2B8] border-[#2A2E3D] hover:border-[#D5FF40]/60 hover:text-white"
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full" style={{ background: mem.color || "#D5FF40" }} />
              <span>{mem.title}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

