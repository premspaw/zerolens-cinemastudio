"use client";

import React from "react";
import { motion } from "framer-motion";
import { Brain, Sparkles } from "lucide-react";
import { type MemoryBankItem } from "@zeroedits/lib/zee-brain";
import { getCardColorTheme } from "../types";

interface ScriptTopPicksProps {
  topPicks: MemoryBankItem[];
  activeMemoryId?: string;
  onSelectMemory: (memory: MemoryBankItem) => void;
  memoryRailOpen: boolean;
  inspirationRailOpen: boolean;
  onOpenMemoryRail: () => void;
  onOpenInspirationRail: () => void;
  trainingCount?: number;
  onOpenTrainPanel?: () => void;
}

export function ScriptTopPicks({
  topPicks,
  activeMemoryId,
  onSelectMemory,
  memoryRailOpen,
  inspirationRailOpen,
  onOpenMemoryRail,
  onOpenInspirationRail,
  trainingCount = 0,
  onOpenTrainPanel,
}: ScriptTopPicksProps) {
  return (
    <section
      aria-label="Choose a moment"
      className="relative shrink-0 overflow-hidden rounded-lg border border-[#232734] bg-[#12141C] px-3.5 py-2.5"
    >
      {/* Top Phosphor Ribbon */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#D5FF40] via-[#00FF87] to-[#FF3B5C]" />

      {/* Header Row: "Your life, in your voice. Tell your story." + Train My Agent */}
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className="h-2 w-2 shrink-0 rounded-full bg-[#00FF87]"
            style={{ boxShadow: "0 0 8px #00FF87" }}
          />
          <h1 className="flex flex-wrap items-center gap-2 font-['Space_Grotesk',sans-serif] text-[15px] font-bold tracking-tight text-[#FFFFFF] sm:text-[17px]">
            <span>Your life, in your voice.</span>
            <span
              className="inline-flex items-center gap-1 rounded-full bg-[#D5FF40] px-2.5 py-0.5 text-[12px] font-bold text-[#0A0B0E] sm:text-[13px]"
              style={{ boxShadow: "0 0 12px rgba(213, 255, 64, 0.22)" }}
            >
              <Sparkles size={12} className="shrink-0" />
              <span>Tell your story.</span>
            </span>
          </h1>
        </div>

        <div className="flex items-center gap-1.5">
          {!memoryRailOpen && (
            <button
              type="button"
              onClick={onOpenMemoryRail}
              className="rounded-full border border-[#2E3446] bg-[#1A1D28] px-2.5 py-1 font-mono text-[8.5px] font-bold uppercase text-[#FFFFFF] hover:border-[#D5FF40] hover:text-[#D5FF40] transition cursor-pointer"
            >
              + Memories
            </button>
          )}
          {!inspirationRailOpen && (
            <button
              type="button"
              onClick={onOpenInspirationRail}
              className="rounded-full border border-[#2E3446] bg-[#1A1D28] px-2.5 py-1 font-mono text-[8.5px] font-bold uppercase text-[#FFFFFF] hover:border-[#00FF87] hover:text-[#00FF87] transition cursor-pointer"
            >
              + Formats
            </button>
          )}
          {onOpenTrainPanel && (
            <button
              type="button"
              onClick={onOpenTrainPanel}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#2E3446] bg-[#1A1D28] px-3 py-1 text-[11px] font-bold text-[#FFFFFF] transition hover:border-[#D5FF40] hover:text-[#D5FF40] active:scale-95 cursor-pointer"
            >
              <Brain size={13} className="text-[#00FF87]" />
              <span>Train My Agent</span>
              <span className="rounded-full bg-[#D5FF40] px-1.5 py-0.5 font-mono text-[9.5px] font-bold leading-none text-[#0A0B0E]">
                {trainingCount}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* 3 Story Pick Cards */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {topPicks.map((memory, index) => {
          const isSelected = activeMemoryId === memory.id;
          const theme = getCardColorTheme(memory.category, index);
          return (
            <motion.button
              key={memory.id}
              onClick={() => onSelectMemory(memory)}
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.985 }}
              aria-pressed={isSelected}
              style={{
                background: isSelected ? "#161924" : theme.surfaceTint,
                borderColor: isSelected ? "#D5FF40" : theme.border,
                borderWidth: isSelected ? "1.5px" : "1px",
                boxShadow: isSelected ? "0 0 16px rgba(213, 255, 64, 0.12)" : "none",
              }}
              className="group relative grid h-[66px] min-w-0 grid-cols-[minmax(0,1fr)_36px] items-center gap-2 overflow-hidden rounded-lg border px-3 py-2 text-left transition cursor-pointer"
            >
              {/* Top Phosphor Signal Header Line */}
              <span
                className="pointer-events-none absolute inset-x-0 top-0 h-[2px]"
                style={{
                  background: isSelected
                    ? "linear-gradient(90deg, #D5FF40, #00FF87)"
                    : `linear-gradient(90deg, ${theme.primary}, ${theme.secondary})`,
                }}
              />
              <span className="relative z-10 flex min-w-0 flex-col gap-1">
                <span className="flex items-center gap-1.5 font-mono text-[8px] font-bold uppercase tracking-wider">
                  <span
                    className="rounded-full px-1.5 py-0.5"
                    style={{
                      backgroundColor: theme.badgeBg,
                      color: theme.badgeText,
                    }}
                  >
                    {memory.category}
                  </span>
                  <span className="truncate font-mono font-medium tracking-normal text-[#949EBA]">
                    {memory.date}
                  </span>
                </span>
                <span className="truncate font-['Space_Grotesk',sans-serif] text-[12px] font-bold leading-tight text-[#FFFFFF]">
                  {memory.title}
                </span>
              </span>

              <span
                className="relative grid h-8 w-8 place-items-center rounded-lg border font-mono text-[9.5px] font-bold transition"
                style={{
                  borderColor: isSelected ? "#D5FF40" : "#2E3446",
                  backgroundColor: isSelected ? "#c9f232" : "#1A1D28",
                  color: isSelected ? "#0A0B0E" : "#949EBA",
                }}
              >
                #{String(index + 1).padStart(2, "0")}
              </span>
            </motion.button>
          );
        })}
        {!topPicks.length && (
          <p className="col-span-3 py-2 text-center text-[10px] text-[#949EBA]">
            Save a story in Memory Gallery to get your first script pick.
          </p>
        )}
      </div>
    </section>
  );
}
