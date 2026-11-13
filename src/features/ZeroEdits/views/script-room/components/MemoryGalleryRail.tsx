"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Briefcase,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  Film,
  Heart,
  Mic,
  QrCode,
  Sparkles,
  User,
  Wallet,
} from "lucide-react";
import { type MemoryBankItem } from "@zeroedits/lib/zee-brain";
import { getCardColorTheme, memoryBrainNodes } from "../types";

const STACK_CARD_PALETTE = [
  { bg: "#1D5CE5", text: "#FFFFFF", subText: "rgba(255,255,255,0.88)", bar: "rgba(255,255,255,0.34)" },
  { bg: "#FF2414", text: "#FFFFFF", subText: "rgba(255,255,255,0.88)", bar: "rgba(255,255,255,0.32)" },
  { bg: "#555C5E", text: "#FFFFFF", subText: "rgba(255,255,255,0.86)", bar: "rgba(255,255,255,0.28)" },
  { bg: "#FF1E70", text: "#FFFFFF", subText: "rgba(255,255,255,0.90)", bar: "rgba(255,255,255,0.34)" },
  { bg: "#A89CA5", text: "#141418", subText: "rgba(20,20,24,0.82)", bar: "rgba(255,255,255,0.45)" },
];

function getMemoryBadgeIcon(memory: MemoryBankItem, slotIndex: number) {
  const cat = String(memory.category || "").toLowerCase();
  if (cat === "work") return Briefcase;
  if (cat === "travel") return Compass;
  if (cat === "family" || cat === "relationships") return Heart;
  if (cat === "insight") return Sparkles;
  if (memory.source === "voice_mic" || memory.source === "whatsapp_voice") return Mic;
  const fallbackIcons = [Film, QrCode, Mic, Sparkles, User];
  return fallbackIcons[slotIndex % fallbackIcons.length]!;
}

interface MemoryGalleryRailProps {
  isOpen: boolean;
  onToggle: (open: boolean) => void;
  memories: MemoryBankItem[];
  topPicks?: MemoryBankItem[];
  activeMemoryId?: string;
  onSelectMemory: (memory: MemoryBankItem) => void;
  hydrated: boolean;
  brainFeedCount: number;
}

export function MemoryGalleryRail({
  isOpen,
  onToggle,
  memories,
  topPicks = [],
  activeMemoryId,
  onSelectMemory,
  hydrated,
  brainFeedCount,
}: MemoryGalleryRailProps) {
  const [activeTab, setActiveTab] = useState<"memories" | "tell">("memories");
  const [walletExpanded, setWalletExpanded] = useState<boolean>(false);

  const displayedCards =
    activeTab === "tell"
      ? topPicks.length > 0
        ? topPicks
        : memories.slice(0, 3)
      : memories;

  if (!isOpen) {
    return (
      <aside
        aria-label="Memory gallery collapsed"
        className="oks-zone-memory hidden min-h-0 flex-col items-center gap-3 overflow-hidden rounded-lg border border-[#232734] bg-[#12141C] p-2.5 md:flex"
      >
        <button
          onClick={() => onToggle(true)}
          aria-label="Show memory gallery"
          className="mt-1 grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-[#2E3446] bg-[#1A1D28] font-mono text-xs font-bold text-[#D5FF40] transition hover:border-[#D5FF40] cursor-pointer"
        >
          M
        </button>
      </aside>
    );
  }

  return (
    <aside
      aria-label="Memory gallery and Tell your story"
      className="oks-zone-memory hidden min-h-0 flex-col overflow-hidden rounded-lg border border-[#232734] bg-[#12141C] p-3 md:flex"
    >
      {/* 2-Tab Header: "Memories" & "Tell Story" + Hide */}
      <div className="mb-2.5 flex shrink-0 items-center justify-between gap-1.5">
        <div
          className="grid flex-1 grid-cols-2 gap-1 rounded-full border border-[#282D3D] bg-[#0A0B0E] p-1"
          role="tablist"
          aria-label="Story card tabs"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "memories"}
            onClick={() => setActiveTab("memories")}
            className={`inline-flex items-center justify-center gap-1.5 rounded-full px-2.5 py-1 text-[10.5px] font-bold transition cursor-pointer ${
              activeTab === "memories"
                ? "bg-[#D5FF40] text-[#0A0B0E] shadow-xs"
                : "text-[#949EBA] hover:text-[#FFFFFF]"
            }`}
          >
            <span>Memories</span>
            <span
              className={`rounded-full px-1.5 py-0.2 font-mono text-[8.5px] font-bold ${
                activeTab === "memories"
                  ? "bg-[#0A0B0E]/15 text-[#0A0B0E]"
                  : "bg-[#1A1D28] text-[#D5FF40]"
              }`}
            >
              {memories.length}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "tell"}
            onClick={() => setActiveTab("tell")}
            className={`inline-flex items-center justify-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-bold transition cursor-pointer ${
              activeTab === "tell"
                ? "bg-[#00FF87] text-[#00210c] shadow-xs"
                : "text-[#949EBA] hover:text-[#FFFFFF]"
            }`}
          >
            <Sparkles size={10} className="shrink-0" />
            <span>Tell Story</span>
          </button>
        </div>

        <button
          onClick={() => onToggle(false)}
          className="shrink-0 rounded-full border border-[#282D3D] bg-[#1A1D28] px-2 py-1 font-mono text-[8.5px] text-[#949EBA] hover:border-[#D5FF40] hover:text-[#FFFFFF] transition cursor-pointer"
        >
          Hide
        </button>
      </div>

      {/* Highlight Banner when on "Tell Story" tab */}
      {activeTab === "tell" && (
        <div className="mb-2.5 shrink-0 overflow-hidden !rounded-[14px] border border-[#00FF87]/40 bg-gradient-to-r from-[#00FF87]/15 via-[#D5FF40]/10 to-[#1A1D28] px-3 py-2">
          <p className="font-['Space_Grotesk',sans-serif] text-[12px] font-bold text-[#FFFFFF]">
            Your life, in your voice.{" "}
            <span className="text-[#D5FF40]">Tell your story.</span>
          </p>
        </div>
      )}

      {/* Cascading Solid-Color Memory Card Stack + Deck List */}
      <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto overflow-x-hidden px-0.5 py-1">
        {displayedCards.length > 0 ? (() => {
          const activeIdx = Math.max(
            0,
            displayedCards.findIndex((m) => m.id === activeMemoryId)
          );
          const stackSize = Math.min(5, displayedCards.length);
          const stackEntries = Array.from({ length: stackSize }, (_, depth) => {
            const origIndex = (activeIdx + depth) % displayedCards.length;
            return {
              memory: displayedCards[origIndex]!,
              origIndex,
              depth,
            };
          });
          const stepX = 7;
          const stepY = 11;
          const cardHeight = 148;
          const stackHeight = cardHeight + (stackSize - 1) * stepY;

          const selectByIndex = (nextIdx: number) => {
            const normalized =
              ((nextIdx % displayedCards.length) + displayedCards.length) %
              displayedCards.length;
            const target = displayedCards[normalized];
            if (target) onSelectMemory(target);
          };

          return (
            <>
              {/* Diagonal Cascading Card Stack */}
              <div
                className="relative w-full shrink-0 select-none"
                style={{ height: `${stackHeight}px` }}
              >
                {[...stackEntries].reverse().map(({ memory, origIndex, depth }) => {
                  const palette = STACK_CARD_PALETTE[origIndex % STACK_CARD_PALETTE.length]!;
                  const BadgeIcon = getMemoryBadgeIcon(memory, origIndex);
                  const isFront = depth === 0;
                  const topOffset = (stackSize - 1 - depth) * stepY;
                  const leftOffset = 8 + depth * stepX;
                  const widthReserve = 10 + (stackSize - 1) * stepX;
                  const slugRaw = (
                    memory.tags?.[0] ||
                    memory.variableKey ||
                    memory.category ||
                    "memory"
                  )
                    .replace(/^[@/#]+/, "")
                    .trim()
                    .toLowerCase()
                    .replace(/\s+/g, "");
                  const pillLabel = `/${slugRaw || "memory"}`;

                  return (
                    <motion.button
                      key={memory.id}
                      type="button"
                      onClick={() => onSelectMemory(memory)}
                      aria-pressed={activeMemoryId === memory.id}
                      aria-label={`Select memory ${memory.title}`}
                      initial={false}
                      animate={{
                        top: topOffset,
                        left: leftOffset,
                        scale: 1 - depth * 0.012,
                      }}
                      whileHover={isFront ? { y: -2 } : { y: -4 }}
                      whileTap={{ scale: 0.985 }}
                      transition={{ type: "spring", stiffness: 320, damping: 28 }}
                      style={{
                        position: "absolute",
                        width: `calc(100% - ${widthReserve}px)`,
                        height: `${cardHeight}px`,
                        zIndex: 40 - depth * 5,
                        backgroundColor: palette.bg,
                        color: palette.text,
                        borderRadius: "18px",
                        boxShadow: isFront
                          ? "0 14px 28px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.25)"
                          : "0 8px 18px rgba(0, 0, 0, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.18)",
                      }}
                      className="flex flex-col justify-between p-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40] cursor-pointer"
                    >
                      {/* Top Row: Lime Circle Avatar + Two Skeleton Bars + Crisp Corner Icon */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#D5FF40] text-[#0A0B0E] shadow-xs">
                            <BadgeIcon size={15} strokeWidth={2.3} />
                          </span>
                          <div className="flex flex-col gap-1.5 pt-0.5">
                            <span
                              className="h-2 w-14 rounded-full"
                              style={{ backgroundColor: palette.bar }}
                            />
                            <span
                              className="h-2 w-9 rounded-full"
                              style={{ backgroundColor: palette.bar }}
                            />
                          </div>
                        </div>

                        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/15 text-white">
                          <BadgeIcon size={13} strokeWidth={2.4} />
                        </span>
                      </div>

                      {/* Card Body: Title + Snippet (cleanly framed above bottom edge) */}
                      <div className={`mt-auto ${isFront ? "pb-6" : "pb-1"}`}>
                        <p
                          className="line-clamp-1 font-['Space_Grotesk',sans-serif] text-[12.5px] font-bold leading-snug"
                          style={{ color: palette.text }}
                        >
                          {memory.title}
                        </p>
                        {isFront && (
                          <p
                            className="mt-0.5 line-clamp-2 text-[10px] leading-snug"
                            style={{ color: palette.subText }}
                          >
                            {memory.story || "A real moment, saved in your own words."}
                          </p>
                        )}
                      </div>

                      {/* Floating White Overlapping Left Pill on Front Card */}
                      {isFront && (
                        <div
                          className="pointer-events-none absolute -left-2 bottom-2.5 z-20 inline-flex max-w-[152px] items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[#111111] shadow-[0_6px_16px_rgba(0,0,0,0.38)]"
                          style={{ borderRadius: "9999px" }}
                        >
                          <Sparkles size={11} className="shrink-0 text-[#111111]" />
                          <span className="truncate font-['Space_Grotesk',sans-serif] text-[10.5px] font-bold tracking-tight">
                            {pillLabel}
                          </span>
                        </div>
                      )}
                    </motion.button>
                  );
                })}
              </div>

              {/* Deck Navigation Row */}
              {displayedCards.length > 1 && (
                <div className="flex shrink-0 items-center justify-between gap-1 rounded-full border border-[#282D3D] bg-[#0A0B0E]/85 px-2 py-1">
                  <button
                    type="button"
                    onClick={() => selectByIndex(activeIdx - 1)}
                    aria-label="Previous memory card"
                    className="grid h-5 w-5 place-items-center rounded-full bg-[#1A1D28] text-white hover:bg-[#D5FF40] hover:text-[#0A0B0E] transition cursor-pointer"
                  >
                    <ChevronLeft size={12} />
                  </button>
                  <span className="font-mono text-[9.5px] font-bold tracking-wider text-[#C5C9AE]">
                    {String(activeIdx + 1).padStart(2, "0")} / {String(displayedCards.length).padStart(2, "0")}
                  </span>
                  <button
                    type="button"
                    onClick={() => selectByIndex(activeIdx + 1)}
                    aria-label="Next memory card"
                    className="grid h-5 w-5 place-items-center rounded-full bg-[#1A1D28] text-white hover:bg-[#D5FF40] hover:text-[#0A0B0E] transition cursor-pointer"
                  >
                    <ChevronRight size={12} />
                  </button>
                </div>
              )}

              {/* Compact Quick-Pick List for Direct Jump */}
              <div className="flex flex-col gap-1.5 pt-0.5">
                {displayedCards.map((memory, index) => {
                  const isSelected = activeMemoryId === memory.id || (!activeMemoryId && index === 0);
                  const palette = STACK_CARD_PALETTE[index % STACK_CARD_PALETTE.length]!;
                  return (
                    <button
                      key={`quick-${memory.id}`}
                      type="button"
                      onClick={() => onSelectMemory(memory)}
                      aria-pressed={isSelected}
                      className={`flex w-full items-center gap-2 rounded-lg border px-2 py-1.5 text-left transition cursor-pointer ${
                        isSelected
                          ? "border-[#D5FF40] bg-[#1D2212] text-white"
                          : "border-[#232734] bg-[#0A0B0E]/75 text-[#C5C9AE] hover:border-[#3A4158] hover:text-white"
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: palette.bg }}
                      />
                      <span className="min-w-0 flex-1 truncate font-['Space_Grotesk',sans-serif] text-[10.5px] font-semibold">
                        {memory.title}
                      </span>
                      <span className="shrink-0 font-mono text-[8.5px] opacity-75">
                        #{String(index + 1).padStart(2, "0")}
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          );
        })() : (
          hydrated && (
            <div className="shrink-0 !rounded-[16px] border border-dashed border-[#282D3D] bg-[#0A0B0E] p-4 text-center text-xs leading-relaxed text-[#949EBA]">
              No memories yet.
            </div>
          )
        )}
      </div>

      {/* ── Minimalist "Story Brain" Wallet / Pocket (No Pulse Button) ───── */}
      <div className="relative mt-2.5 shrink-0 pt-3">
        {/* Stacked Color Cards Peeking Out of the Wallet Top */}
        <div className="pointer-events-none relative mx-auto h-4 w-[88%]" aria-hidden="true">
          {["#c9f232", "#34ff8c", "#ffdada", "#FFFFFF"].map((hex, idx) => (
            <motion.div
              key={hex}
              animate={{
                y: walletExpanded ? idx * -3 - 2 : idx * 1.5,
                rotate: (idx - 1.5) * 1.2,
              }}
              transition={{ type: "spring", stiffness: 260, damping: 20 }}
              style={{
                backgroundColor: hex,
                zIndex: 10 - idx,
                left: `${idx * 7 + 5}%`,
                right: `${(3 - idx) * 7 + 5}%`,
              }}
              className="absolute top-0 h-4 rounded-t-md border border-[#0A0B0E]/40 shadow-sm"
            />
          ))}
        </div>

        {/* Wallet Sleeve Container */}
        <div className="relative z-20 overflow-hidden !rounded-[16px] border border-[#2E3446] bg-[#1A1D28] p-2.5 shadow-[0_-6px_18px_rgba(0,0,0,0.55)]">
          {/* Stitched Wallet Seam */}
          <div className="pointer-events-none absolute inset-x-3 top-1.5 border-t border-dashed border-[#3E455B]" />
          {/* Pocket Notch */}
          <div className="pointer-events-none absolute left-1/2 top-0 h-2 w-12 -translate-x-1/2 rounded-b-full border-x border-b border-[#282D3D] bg-[#0A0B0E]" />

          {/* Minimal Header: Just "Story Brain" + Toggle Arrow */}
          <div className="mt-0.5 flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5">
              <span className="grid h-5 w-5 place-items-center rounded bg-[#D5FF40] text-[#0A0B0E]">
                <Wallet size={11} />
              </span>
              <span className="font-['Space_Grotesk',sans-serif] text-[11.5px] font-bold text-[#FFFFFF]">
                Story Brain
              </span>
            </div>

            {memories.length > 0 && (
              <button
                type="button"
                onClick={() => setWalletExpanded((v) => !v)}
                aria-label="Toggle pocket cards"
                className="grid h-5 w-5 place-items-center rounded-full border border-[#2E3446] bg-[#12141C] text-[#FFFFFF] hover:border-[#D5FF40] transition cursor-pointer"
              >
                <ChevronUp
                  size={10}
                  className={`transition-transform ${walletExpanded ? "rotate-180" : ""}`}
                />
              </button>
            )}
          </div>

          {/* Expandable Pocket Drawer */}
          <AnimatePresence>
            {walletExpanded && memories.length > 0 && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="mt-2 overflow-hidden"
              >
                <div className="grid grid-cols-2 gap-1 rounded-lg border border-[#282D3D] bg-[#0A0B0E] p-1.5">
                  {memories.slice(0, 4).map((m, idx) => {
                    const t = getCardColorTheme(m.category, idx);
                    const active = activeMemoryId === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onSelectMemory(m)}
                        style={{
                          borderColor: active ? "#D5FF40" : t.border,
                          background: t.surfaceTint,
                        }}
                        className="truncate rounded border px-2 py-1 text-left text-[9px] font-bold text-[#FFFFFF] transition hover:border-[#D5FF40] cursor-pointer"
                      >
                        {m.title}
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Animated Neural Brain Canvas */}
          <div className="relative mt-2 overflow-hidden rounded-lg border border-[#282D3D] bg-[#0A0B0E] px-2 py-1.5">
            <svg
              viewBox="0 0 248 76"
              className="h-[54px] w-full"
              role="img"
              aria-label="Story Brain animation"
            >
              <defs>
                <linearGradient id="oksBrainStream" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#D5FF40" />
                  <stop offset="50%" stopColor="#00FF87" />
                  <stop offset="100%" stopColor="#FFFFFF" />
                </linearGradient>
                <radialGradient id="oksBrainGlow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#D5FF40" stopOpacity="0.32" />
                  <stop offset="55%" stopColor="#00FF87" stopOpacity="0.14" />
                  <stop offset="100%" stopColor="#0A0B0E" stopOpacity="0" />
                </radialGradient>
              </defs>

              {/* Left Mini Wallet Stack */}
              <g transform="translate(6, 15)">
                <rect x="0" y="9" width="32" height="28" rx="5" fill="#12141C" stroke="#2E3446" strokeWidth="1.2" />
                <rect x="3" y="4" width="26" height="7" rx="2" fill="#ffdada" />
                <rect x="5" y="1" width="22" height="6" rx="2" fill="#34ff8c" />
                <rect x="7" y="-2" width="18" height="5" rx="1.5" fill="#c9f232" />
                <rect x="3" y="14" width="26" height="19" rx="3" fill="#1A1D28" stroke="#D5FF40" strokeWidth="0.7" strokeDasharray="2 2" />
              </g>

              {/* 3 Synaptic Signal Streams */}
              <path
                d="M42 26 C 85 14, 120 48, 160 28"
                fill="none"
                stroke="url(#oksBrainStream)"
                strokeWidth="1.8"
                strokeDasharray="4 6"
                className="memory-brain-wire"
              />
              <path
                d="M42 35 C 90 35, 125 35, 162 37"
                fill="none"
                stroke="#00FF87"
                strokeWidth="1.5"
                strokeDasharray="3 7"
                opacity="0.8"
              />
              <path
                d="M42 44 C 85 56, 120 22, 160 44"
                fill="none"
                stroke="#FF3B5C"
                strokeWidth="1.4"
                strokeDasharray="4 8"
                opacity="0.75"
              />

              {/* Traveling Signal Orbs */}
              {[
                { color: "#D5FF40", yOffset: -6, delay: 0 },
                { color: "#00FF87", yOffset: 0, delay: 0.55 },
                { color: "#FF3B5C", yOffset: 6, delay: 1.1 },
                { color: "#FFFFFF", yOffset: -3, delay: 1.65 },
              ].map((orb, idx) => (
                <motion.circle
                  key={`orb-${idx}-${brainFeedCount}`}
                  cx={44}
                  cy={35 + orb.yOffset}
                  r={3}
                  fill={orb.color}
                  initial={{ x: 0, opacity: 0 }}
                  animate={{
                    x: [0, 118],
                    y: [0, idx % 2 === 0 ? -4 : 4, 0],
                    opacity: [0, 1, 1, 0],
                    scale: [0.7, 1.35, 0.85],
                  }}
                  transition={{
                    duration: 2.0,
                    repeat: Infinity,
                    delay: orb.delay,
                    ease: "easeInOut",
                  }}
                />
              ))}

              {/* Pulsing Phosphor Halo */}
              <motion.circle
                cx="198"
                cy="37"
                r="32"
                fill="url(#oksBrainGlow)"
                animate={{ scale: [0.92, 1.12, 0.92], opacity: [0.55, 0.95, 0.55] }}
                transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
                style={{ transformBox: "fill-box", transformOrigin: "center" }}
              />

              {/* Outer Orbit Ring */}
              <motion.ellipse
                cx="198"
                cy="37"
                rx="29"
                ry="25"
                fill="none"
                stroke="url(#oksBrainStream)"
                strokeWidth="1"
                strokeDasharray="5 5"
                animate={{ rotate: [0, 360] }}
                transition={{ duration: 22, repeat: Infinity, ease: "linear" }}
                style={{ transformBox: "fill-box", transformOrigin: "center" }}
              />

              {/* Animated Brain Silhouette */}
              <motion.path
                d="M192 11c-6-5-14-2-15 5-8 1-11 10-6 16-6 7-2 16 6 16 3 8 12 9 18 3 6 5 15 1 15-7 8-3 9-13 3-18 2-8-5-14-13-11-2-7-9-9-15-4z"
                fill="#12141C"
                stroke="url(#oksBrainStream)"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                animate={{ scale: [0.98, 1.03, 0.98] }}
                transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
                style={{ transformBox: "fill-box", transformOrigin: "center" }}
              />

              {/* Brain Synaptic Folds */}
              <path
                d="M194 13c-3 5-2 10 1 14-4 4-4 9 0 12-3 5-2 8 1 11M180 18c4 2 5 6 3 10M173 33c5 0 8 2 10 5M179 47c5-1 8-3 10-7M213 18c-4 2-5 6-3 10M221 33c-5 0-8 2-10 5M216 47c-5-1-8-3-10-7"
                fill="none"
                stroke="#c5c9ae"
                strokeWidth="1.15"
                strokeLinecap="round"
                strokeDasharray="2.5 2.5"
                opacity="0.6"
              />

              {/* Firing Multi-Signal Neurons */}
              {memoryBrainNodes.map(([x, y], index) => {
                const paletteColors = ["#D5FF40", "#00FF87", "#FFFFFF", "#FF3B5C", "#c9f232", "#ffdada"];
                const nodeColor = paletteColors[index % paletteColors.length]!;
                const isActiveNode = index < Math.max(3, memories.length);
                return (
                  <motion.circle
                    key={`${x}-${y}`}
                    cx={(x ?? 180) + 2}
                    cy={y ?? 30}
                    r={isActiveNode ? 3 : 1.8}
                    fill={isActiveNode ? nodeColor : "#282D3D"}
                    stroke="#0A0B0E"
                    strokeWidth="0.9"
                    animate={{
                      opacity: isActiveNode ? [0.55, 1, 0.55] : [0.25, 0.5, 0.25],
                      scale: isActiveNode ? [0.85, 1.35, 0.85] : [0.9, 1, 0.9],
                    }}
                    transition={{
                      duration: 1.4 + (index % 4) * 0.25,
                      repeat: Infinity,
                      delay: index * 0.1,
                      ease: "easeInOut",
                    }}
                    style={{ transformBox: "fill-box", transformOrigin: "center" }}
                  />
                );
              })}
            </svg>
          </div>
        </div>
      </div>
    </aside>
  );
}
