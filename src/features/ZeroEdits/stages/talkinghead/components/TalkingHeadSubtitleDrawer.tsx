"use client";

import React from "react";
import { createPortal } from "react-dom";
import {
  MessageSquare,
  X,
  Check,
  Eye,
  EyeOff,
  MoveVertical,
  Minus,
  Plus,
  Palette,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import { CAPTION_STYLES, CAPTION_STYLE_LIST } from "@zeroedits/lib/captions/styles";
import { type TalkingHeadStudio } from "../hooks/useTalkingHeadStudio";
import { STYLE_VISUAL_PREVIEWS, parseCustomTranscriptInput } from "../talkingHeadConstants";

export function TalkingHeadSubtitleDrawer({ studio }: { studio: TalkingHeadStudio }) {
  const {
    showCCStudio,
    setShowCCStudio,
    captionStyleId,
    setCaptionStyleId,
    palette,
    setPaletteChoice,
    hideCaptions,
    setHideCaptions,
    captionPosition,
    setCaptionPosition,
    captionYPercent,
    setCaptionYPercent,
    setCaptionYOffset,
    captionSizeScale,
    setCaptionSizeScale,
    showTranscriptPasteBox,
    setShowTranscriptPasteBox,
    customTranscriptInput,
    setCustomTranscriptInput,
    customWords,
    setCustomWords,
    duration,
  } = studio;

  if (!showCCStudio) return null;

  const applyAndCloseDrawer = () => {
    if (customTranscriptInput.trim()) {
      const parsed = parseCustomTranscriptInput(customTranscriptInput, duration);
      if (parsed.length > 0) {
        setCustomWords(parsed);
        setShowTranscriptPasteBox(false);
      }
    }
    setShowCCStudio(false);
  };

  const drawerContent = (
    <>
      {/* Backdrop on mobile/tablet — tap outside to apply & close */}
      <div
        className="fixed inset-0 z-[10040] bg-black/60 backdrop-blur-[2px] lg:hidden"
        onClick={applyAndCloseDrawer}
      />

      <div
        role="dialog"
        aria-label="CC Subtitle Studio"
        className="fixed z-[10050] flex flex-col text-white select-none overflow-hidden bg-[#0B0D13]/98 backdrop-blur-2xl border border-white/[0.12] shadow-[0_24px_80px_rgba(0,0,0,0.95)] animate-fade-in
          inset-x-0 bottom-0 max-h-[74dvh] rounded-t-[24px] p-3.5 pb-[max(0.85rem,env(safe-area-inset-bottom))]
          lg:inset-x-auto lg:top-6 lg:bottom-6 lg:right-[min(412px,calc(100vw-400px))] lg:w-[376px] lg:max-h-[calc(100dvh-48px)] lg:rounded-[24px] lg:p-4"
      >
        {/* Mobile grab handle */}
        <div className="w-10 h-1 rounded-full bg-white/20 mx-auto mb-2.5 shrink-0 lg:hidden" />

        {/* Header (pinned) */}
        <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] pb-2.5 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-[#D5FF40] text-[#0A0B0E] grid place-items-center font-black text-xs shadow-[0_0_16px_rgba(213,255,64,0.3)] shrink-0">
              CC
            </div>
            <div className="min-w-0">
              <div className="text-xs sm:text-[13px] font-black uppercase tracking-wide text-white flex items-center gap-1.5 flex-wrap">
                <span>CC Studio</span>
                <span className="text-[9.5px] px-2 py-0.5 rounded-full bg-[#D5FF40]/15 text-[#D5FF40] border border-[#D5FF40]/30 font-mono font-bold normal-case">
                  {CAPTION_STYLES[captionStyleId]?.label}
                </span>
                {customWords && customWords.length > 0 && (
                  <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-mono font-bold normal-case">
                    Custom ({customWords.length}w)
                  </span>
                )}
              </div>
              <div className="text-[10px] text-white/45 truncate">
                Style presets · color · position &amp; size
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setHideCaptions(!hideCaptions)}
              className={`h-8 px-2.5 rounded-xl text-[10px] font-bold flex items-center gap-1 border transition cursor-pointer touch-manipulation active:scale-95 ${
                hideCaptions
                  ? "bg-rose-500/20 border-rose-400/40 text-rose-200"
                  : "bg-emerald-500/15 border-emerald-400/35 text-emerald-300"
              }`}
              title={hideCaptions ? "Show captions" : "Hide captions"}
            >
              {hideCaptions ? <EyeOff size={12} /> : <Eye size={12} />}
              <span>{hideCaptions ? "Off" : "On"}</span>
            </button>
            <button
              type="button"
              onClick={applyAndCloseDrawer}
              className="w-8 h-8 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-white/80 hover:text-white grid place-items-center cursor-pointer transition active:scale-95 touch-manipulation"
              title="Close CC Studio"
              aria-label="Close CC Studio"
            >
              <X size={14} />
            </button>
          </div>
        </div>

        {/* Single smooth scroll body (no nested scroll traps on mobile) */}
        <div className="flex flex-col gap-3 py-3 flex-1 min-h-0 overflow-y-auto overscroll-contain pr-0.5 custom-scrollbar">
          {/* Accent Color Row */}
          <div className="bg-[#131621] border border-white/[0.07] rounded-2xl p-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Palette size={13} className="text-[#D5FF40] shrink-0" />
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-white/75">
                Accent
              </span>
            </div>
            <div className="flex items-center gap-2">
              {(
                [
                  ["editorial_warm", "#D5FF40", "Warm Studio"],
                  ["emerald_gold", "#FFD700", "Emerald Gold"],
                  ["cyber_blue", "#38BDF8", "Cyber Sapphire"],
                  ["titanium_minimal", "#F8FAFC", "Titanium Minimal"],
                  ["emerald_growth", "#10B981", "Emerald Growth"],
                  ["royal_violet", "#A855F7", "Royal Violet"],
                ] as const
              ).map(([id, hex, label]) => {
                const isSel = palette.id === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setPaletteChoice(id)}
                    className={`w-6 h-6 rounded-full transition-all cursor-pointer flex items-center justify-center touch-manipulation ${
                      isSel
                        ? "scale-110 ring-2 ring-white shadow-[0_0_12px_rgba(255,255,255,0.4)]"
                        : "opacity-75 hover:opacity-100 hover:scale-105"
                    }`}
                    style={{ backgroundColor: hex }}
                    title={label}
                    aria-label={label}
                  >
                    {isSel && (
                      <Check size={11} className="text-black stroke-[3]" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Position & Size — side-by-side on mobile/desktop */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
            {/* Position Card */}
            <div className="bg-[#131621] border border-white/[0.07] rounded-2xl p-2.5 flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono font-bold uppercase text-sky-300 tracking-wider">
                  Position · {captionYPercent.toFixed(0)}%
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setCaptionYPercent((prev) => Math.max(12, +(prev - 3).toFixed(1)))}
                    className="h-6 px-2 rounded-lg bg-[#1C2132] hover:bg-[#262D42] border border-white/10 text-white text-[9.5px] font-mono flex items-center gap-0.5 cursor-pointer active:scale-95 transition touch-manipulation"
                    title="Nudge Up"
                  >
                    <ArrowUp size={10} /> Up
                  </button>
                  <button
                    type="button"
                    onClick={() => setCaptionYPercent((prev) => Math.min(88, +(prev + 3).toFixed(1)))}
                    className="h-6 px-2 rounded-lg bg-[#1C2132] hover:bg-[#262D42] border border-white/10 text-white text-[9.5px] font-mono flex items-center gap-0.5 cursor-pointer active:scale-95 transition touch-manipulation"
                    title="Nudge Down"
                  >
                    <ArrowDown size={10} /> Down
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    ["top", "Top", 14.5],
                    ["center", "Center", 50.0],
                    ["bottom", "Bottom", 84.6],
                  ] as const
                ).map(([pos, label, yPct]) => {
                  const isSel = captionPosition === pos;
                  return (
                    <button
                      key={pos}
                      type="button"
                      onClick={() => {
                        setCaptionPosition(pos);
                        setCaptionYPercent(yPct);
                        setCaptionYOffset(0);
                      }}
                      className={`py-1.5 rounded-xl text-[10.5px] font-bold transition cursor-pointer border touch-manipulation active:scale-95 ${
                        isSel
                          ? "bg-sky-400 text-[#0A0B0E] border-sky-300 font-black shadow-sm"
                          : "bg-[#1C2132] text-white/85 hover:bg-[#262D42] border-white/[0.08]"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Size Card */}
            <div className="bg-[#131621] border border-white/[0.07] rounded-2xl p-2.5 flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono font-bold uppercase text-[#D5FF40] tracking-wider">
                  Font Size
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCaptionSizeScale((s) => Math.max(0.7, +(s - 0.1).toFixed(1)))}
                    className="w-6 h-6 rounded-lg bg-[#1C2132] hover:bg-[#262D42] border border-white/10 text-white grid place-items-center cursor-pointer active:scale-95 transition touch-manipulation"
                    title="Smaller"
                  >
                    <Minus size={11} />
                  </button>
                  <span className="font-mono text-[11px] font-bold text-[#D5FF40] min-w-[40px] text-center tabular-nums">
                    {Math.round(captionSizeScale * 100)}%
                  </span>
                  <button
                    type="button"
                    onClick={() => setCaptionSizeScale((s) => Math.min(1.8, +(s + 0.1).toFixed(1)))}
                    className="w-6 h-6 rounded-lg bg-[#1C2132] hover:bg-[#262D42] border border-white/10 text-white grid place-items-center cursor-pointer active:scale-95 transition touch-manipulation"
                    title="Bigger"
                  >
                    <Plus size={11} />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {[
                  { label: "S", sub: "80%", scale: 0.8 },
                  { label: "M", sub: "100%", scale: 1.0 },
                  { label: "L", sub: "125%", scale: 1.25 },
                  { label: "XL", sub: "150%", scale: 1.5 },
                ].map((preset) => {
                  const isSel = Math.abs(captionSizeScale - preset.scale) < 0.05;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setCaptionSizeScale(preset.scale)}
                      className={`py-1.5 rounded-xl text-[10px] font-bold transition cursor-pointer border touch-manipulation active:scale-95 ${
                        isSel
                          ? "bg-[#D5FF40] text-[#0A0B0E] border-[#D5FF40] font-black shadow-sm"
                          : "bg-[#1C2132] text-white/85 hover:bg-[#262D42] border-white/[0.08]"
                      }`}
                    >
                      {preset.label} <span className="opacity-75 text-[9px]">{preset.sub}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Subtitle Style Picker (10 Presets) */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between px-0.5">
              <span className="text-[10px] font-mono font-bold uppercase text-white/75 tracking-wider">
                Caption Style ({CAPTION_STYLE_LIST.length} Presets)
              </span>
              <span className="text-[9px] text-white/40">Tap to preview live</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {CAPTION_STYLE_LIST.map((style) => {
                const isSel = captionStyleId === style.id;
                const visual = STYLE_VISUAL_PREVIEWS[style.id];
                return (
                  <button
                    type="button"
                    key={style.id}
                    onClick={() => setCaptionStyleId(style.id)}
                    className={`p-2.5 rounded-2xl border transition cursor-pointer text-left flex flex-col justify-between gap-1.5 touch-manipulation active:scale-[0.98] ${
                      isSel
                        ? "bg-[#192030] border-[#D5FF40] ring-1 ring-[#D5FF40]/60 shadow-[0_0_16px_rgba(213,255,64,0.14)]"
                        : "bg-[#131621] border-white/[0.07] hover:bg-[#181C2A] hover:border-white/20"
                    }`}
                  >
                    <div className="flex items-center justify-between w-full gap-1">
                      <span className={`text-[11px] font-bold truncate ${isSel ? "text-[#D5FF40] font-black" : "text-white"}`}>
                        {style.label}
                      </span>
                      {isSel && (
                        <div className="w-4 h-4 rounded-full bg-[#D5FF40] text-[#0A0B0E] grid place-items-center shrink-0">
                          <Check size={9} strokeWidth={3} />
                        </div>
                      )}
                    </div>

                    {/* Rendered live typography preview */}
                    <div className="w-full py-1.5 px-2 rounded-xl bg-[#07080C] border border-white/[0.08] flex items-center justify-center min-h-[36px] overflow-hidden select-none">
                      {visual?.renderText()}
                    </div>

                    <p className="text-[8.5px] text-white/45 line-clamp-1 leading-tight">
                      {visual?.tagline || style.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom CC / Transcript Accordion */}
          <div className="bg-[#131621] border border-white/[0.07] rounded-2xl p-2.5 flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono font-bold text-white/75">
                Custom Transcript / SRT
              </span>
              <button
                type="button"
                onClick={() => setShowTranscriptPasteBox(!showTranscriptPasteBox)}
                className="text-[10px] text-[#D5FF40] hover:underline cursor-pointer font-bold touch-manipulation"
              >
                {showTranscriptPasteBox ? "Hide" : "Paste Codes"}
              </button>
            </div>

            {showTranscriptPasteBox && (
              <div className="flex flex-col gap-2 animate-fade-in pt-1">
                <textarea
                  rows={3}
                  value={customTranscriptInput}
                  onChange={(e) => setCustomTranscriptInput(e.target.value)}
                  placeholder="Paste Whisper JSON, SRT, or plain transcript text here..."
                  className="bg-[#07080C] border border-white/15 rounded-xl p-2.5 text-[11px] font-mono text-white outline-none focus:border-[#D5FF40] resize-none"
                />
                <div className="flex items-center justify-end gap-1.5">
                  {customWords && (
                    <button
                      type="button"
                      onClick={() => {
                        setCustomWords(null);
                        setCustomTranscriptInput("");
                      }}
                      className="px-2.5 py-1 rounded-lg text-[10px] bg-white/[0.06] hover:bg-white/[0.12] text-white/80 cursor-pointer touch-manipulation"
                    >
                      Reset
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const parsed = parseCustomTranscriptInput(customTranscriptInput, duration);
                      if (parsed.length > 0) {
                        setCustomWords(parsed);
                        setShowTranscriptPasteBox(false);
                      }
                    }}
                    className="px-3 py-1 rounded-lg text-[10px] font-black bg-[#D5FF40] hover:bg-[#c8f135] text-[#0A0B0E] cursor-pointer shadow-sm transition active:scale-95 touch-manipulation"
                  >
                    Apply Subtitles
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer CTA */}
        <div className="border-t border-white/[0.08] pt-2.5 flex items-center justify-end shrink-0">
          <button
            type="button"
            onClick={applyAndCloseDrawer}
            className="w-full py-2.5 rounded-xl bg-[#D5FF40] hover:bg-[#c8f135] text-[#0A0B0E] font-black text-xs uppercase tracking-wider shadow-[0_0_20px_rgba(213,255,64,0.22)] cursor-pointer transition active:scale-[0.98] touch-manipulation"
          >
            Apply &amp; Done
          </button>
        </div>
      </div>
    </>
  );

  return typeof document !== "undefined" ? createPortal(drawerContent, document.body) : drawerContent;
}
