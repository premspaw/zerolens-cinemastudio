"use client";

import React from "react";
import { Brain, Palette, Sparkles } from "lucide-react";
import Pip from "@zeroedits/components/Pip";
import { STUDIO_COLOR_PALETTES, type StudioColorPaletteId } from "../types";

interface ScriptHeaderProps {
  zIsWorking: boolean;
  trainingCount?: number;
  onOpenTrainPanel?: () => void;
  activePaletteId?: StudioColorPaletteId;
  onSelectPalette?: (id: StudioColorPaletteId) => void;
}

export function ScriptHeader({
  zIsWorking,
  trainingCount = 0,
  onOpenTrainPanel,
  activePaletteId = "prism",
  onSelectPalette,
}: ScriptHeaderProps) {
  const palette =
    STUDIO_COLOR_PALETTES.find((p) => p.id === activePaletteId) || STUDIO_COLOR_PALETTES[0]!;

  return (
    <header className="relative mb-2.5 flex min-h-[60px] shrink-0 flex-wrap items-center justify-between gap-3 overflow-hidden rounded-lg border border-[#282D3D] bg-[#12141C] px-4 py-2.5 shadow-[0_0_16px_rgba(213,255,64,0.06)]">
      {/* Top Obsidian Kinetic Studio multi-signal phosphor strip */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[2px]"
        style={{ background: palette.heroGradient }}
      />
      {/* Controlled ambient phosphor glow */}
      <div
        className="pointer-events-none absolute -left-10 -top-10 h-28 w-52 rounded-full blur-2xl"
        style={{ background: palette.ambientLeft }}
      />
      <div
        className="pointer-events-none absolute right-1/3 -top-12 h-28 w-48 rounded-full blur-2xl"
        style={{ background: palette.ambientRight }}
      />

      {/* Left: Command Deck Telemetry + Highlighted Hero Headline */}
      <div className="relative z-10 flex flex-col gap-1">
        <div className="inline-flex flex-wrap items-center gap-2 font-mono text-[10px] font-medium uppercase tracking-[0.08em]">
          {/* Status Indicator per Obsidian Kinetic Studio spec: 6px glowing #00FF87 dot */}
          <span className="inline-flex items-center gap-1.5 rounded bg-[#1A1D28] border border-[#282D3D] px-2 py-0.5 text-[#FFFFFF]">
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{
                backgroundColor: zIsWorking ? "#D5FF40" : "#00FF87",
                boxShadow: zIsWorking ? "0 0 8px #D5FF40" : "0 0 8px #00FF87",
              }}
            />
            <span>SCRIPT ROOM</span>
          </span>
          <span className="text-[#565E73]">/</span>
          <span className="rounded bg-[#c9f232] px-2 py-0.5 font-bold text-[#171e00]">
            OBSIDIAN KINETIC STUDIO
          </span>
          <span className="rounded border border-[#00FF87]/40 bg-[#00FF87]/10 px-2 py-0.5 text-[#00FF87]">
            Z CREATIVE ENGINE
          </span>
        </div>

        <h1 className="flex flex-wrap items-center gap-2.5 font-['Space_Grotesk',sans-serif] text-[20px] font-bold tracking-tight text-[#FFFFFF] sm:text-[24px]">
          <span className="text-[#FFFFFF]">Your life, in your voice.</span>
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-0.5 text-[16px] font-bold tracking-tight transition sm:text-[19px]"
            style={{
              background: palette.heroPillBg,
              color: palette.heroPillText,
              boxShadow: "0 0 16px rgba(213, 255, 64, 0.22)",
            }}
          >
            <Sparkles size={15} className="shrink-0" />
            <span>Tell your story.</span>
          </span>
          <span className="hidden rounded bg-[#ffdada] px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#68001a] xl:inline-flex">
            VOICE + MEMORY SYNC
          </span>
        </h1>
      </div>

      {/* Right: Obsidian Kinetic Palette Switcher + Train My Agent + Z Partner Pill */}
      <div className="relative z-10 flex flex-wrap items-center gap-2">
        {/* Studio Signal Palette Switcher */}
        {onSelectPalette && (
          <div
            className="flex items-center gap-1 rounded-full border border-[#282D3D] bg-[#0A0B0E] p-1"
            role="group"
            aria-label="Obsidian Kinetic Studio color palette"
          >
            <span className="flex items-center gap-1 pl-2 pr-1 font-mono text-[9.5px] font-medium uppercase tracking-wider text-[#c5c9ae]">
              <Palette size={11} className="text-[#00FF87]" />
              <span className="hidden xl:inline">Signals</span>
            </span>
            {STUDIO_COLOR_PALETTES.map((p) => {
              const active = p.id === activePaletteId;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSelectPalette(p.id)}
                  title={`${p.label} — ${p.theory}`}
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold transition cursor-pointer ${
                    active
                      ? "bg-[#FFFFFF] text-[#11131b] shadow-xs font-black"
                      : "text-[#949EBA] hover:bg-[#232734] hover:text-[#FFFFFF]"
                  }`}
                >
                  <span className="flex items-center -space-x-1">
                    {p.swatches.map((hex, idx) => (
                      <span
                        key={idx}
                        className="h-2.5 w-2.5 rounded-full ring-1 ring-[#0A0B0E]"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </span>
                  <span className="hidden md:inline">{p.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Train My Agent — Primary Hero Button / Secondary Action */}
        <button
          type="button"
          onClick={onOpenTrainPanel}
          className="inline-flex items-center gap-2 rounded-full border border-[#2E3446] bg-[#1A1D28] px-3.5 py-1.5 text-xs font-bold text-[#FFFFFF] transition hover:border-[#D5FF40] hover:text-[#D5FF40] active:scale-95 cursor-pointer"
        >
          <Brain size={14} className="text-[#00FF87]" />
          <span className="hidden sm:inline">Train My Agent</span>
          <span className="sm:hidden">Train Z</span>
          <span className="rounded-full bg-[#D5FF40] px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none text-[#0A0B0E]">
            {trainingCount}
          </span>
        </button>

        {/* Z Partner Telemetry Pill */}
        <div className="flex items-center gap-2 rounded-full border border-[#282D3D] bg-[#1A1D28] py-1 pl-1 pr-3">
          <div className="grid h-8 w-8 place-items-center rounded-full border border-[#282D3D] bg-[#12141C]">
            <Pip mood={zIsWorking ? "thinking" : "happy"} size={30} interactive={false} className="!m-0" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{
                  backgroundColor: zIsWorking ? "#D5FF40" : "#00FF87",
                  boxShadow: zIsWorking ? "0 0 8px #D5FF40" : "0 0 8px #00FF87",
                }}
              />
              <p className="text-[11px] font-bold text-[#FFFFFF]">
                {zIsWorking ? "Z IS WRITING..." : "Z READY"}
              </p>
            </div>
            <p className="font-mono text-[9px] font-medium text-[#c5c9ae]">
              STORY PARTNER
            </p>
          </div>
        </div>
      </div>
    </header>
  );
}
