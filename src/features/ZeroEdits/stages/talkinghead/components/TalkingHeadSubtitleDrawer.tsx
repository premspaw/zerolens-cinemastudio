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
      {/* Backdrop above MobileNav (z-[100]) & StudioHeader (z-40) */}
      <div
        className="fixed inset-0 z-[10040] bg-black/70 backdrop-blur-[2px] lg:hidden"
        onClick={applyAndCloseDrawer}
      />

      <div
        className="fixed top-8 bottom-6 right-[412px] w-[370px] max-h-[calc(100dvh-56px)] z-[10050] border-2 border-[#2A2E3D] rounded-[24px] shadow-[0_25px_80px_rgba(0,0,0,0.98)] p-4 flex flex-col text-white animate-fade-in overflow-hidden select-none max-lg:inset-x-2.5 max-lg:top-[max(12px,env(safe-area-inset-top))] max-lg:bottom-[calc(72px+env(safe-area-inset-bottom,0px))] max-lg:w-auto max-lg:max-h-[calc(100dvh-84px)] max-lg:right-2.5 max-lg:p-3.5"
        style={{ backgroundColor: "#0C0E14" }}
      >
            {/* Header (pinned, never scrolls away) */}
            <div className="flex items-center justify-between border-b border-white/15 pb-2.5 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-7 h-7 rounded-lg bg-amber-400 text-black grid place-items-center font-black text-[12px] shadow-sm shrink-0">
                  CC
                </div>
                <div className="min-w-0">
                  <div className="text-[12px] font-bold text-white flex items-center gap-1.5 flex-wrap">
                    <span>Subtitle Studio</span>
                    <span className="text-[9.5px] px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 font-mono font-bold">
                      {CAPTION_STYLES[captionStyleId]?.label}
                    </span>
                    {customWords && customWords.length > 0 && (
                      <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-mono font-bold">
                        Custom ({customWords.length}w)
                      </span>
                    )}
                  </div>
                  <div className="text-[9px] text-white/50 truncate">
                    Live font preview, scaling, positioning &amp; custom captions
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={applyAndCloseDrawer}
                className="w-7 h-7 rounded-full bg-[#14161D] hover:bg-[#1E2230] border border-white/15 text-white grid place-items-center cursor-pointer transition active:scale-95 shrink-0"
                title="Close Studio"
              >
                <X size={13} />
              </button>
            </div>

            {/* Content Section: Accent Color, Position, Size Stepper & Style Picker */}
            <div className="flex flex-col gap-3 py-2.5 flex-1 overflow-y-auto pr-0.5 scrollbar-thin">
              {/* Theme Color & Visibility Row */}
              <div className="bg-[#151824] border border-[#262C3E] rounded-xl p-2.5 flex items-center justify-between gap-2 shadow-sm">
                <div className="flex items-center gap-2">
                  <Palette size={12} className="text-white/70 shrink-0" />
                  <span className="text-[10px] font-mono font-bold uppercase text-white/80">
                    Accent
                  </span>
                  <div className="flex items-center gap-1.5 ml-1">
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
                          className={`w-4.5 h-4.5 rounded-full transition-all transform cursor-pointer flex items-center justify-center ${
                            isSel
                              ? "scale-125 ring-2 ring-white shadow-lg"
                              : "opacity-75 hover:opacity-100 hover:scale-110"
                          }`}
                          style={{ backgroundColor: hex }}
                          title={label}
                        >
                          {isSel && (
                            <Check size={8} className="text-white drop-shadow stroke-[3]" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setHideCaptions(!hideCaptions)}
                  className={`px-2 py-1 rounded-lg text-[9.5px] font-bold flex items-center gap-1 transition cursor-pointer ${
                    hideCaptions
                      ? "bg-rose-500/80 text-white"
                      : "bg-[#14161D]/10 hover:bg-[#14161D]/20 text-white"
                  }`}
                >
                  {hideCaptions ? <EyeOff size={11} /> : <Eye size={11} />}
                  <span>{hideCaptions ? "Hidden" : "Visible"}</span>
                </button>
              </div>

              {/* Position Row */}
              <div className="bg-[#151824] border border-[#262C3E] rounded-xl p-2.5 flex flex-col gap-1.5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono font-bold uppercase text-sky-400 tracking-wider">
                    Position ({captionYPercent.toFixed(0)}%)
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setCaptionYPercent((prev) => Math.max(12, +(prev - 3).toFixed(1)))}
                      className="px-2 py-0.5 rounded bg-[#1E2333] hover:bg-[#282F45] border border-white/10 text-white text-[9px] font-mono flex items-center gap-0.5 cursor-pointer active:scale-95 transition"
                      title="Nudge Up"
                    >
                      <ArrowUp size={10} /> Up
                    </button>
                    <button
                      type="button"
                      onClick={() => setCaptionYPercent((prev) => Math.min(88, +(prev + 3).toFixed(1)))}
                      className="px-2 py-0.5 rounded bg-[#1E2333] hover:bg-[#282F45] border border-white/10 text-white text-[9px] font-mono flex items-center gap-0.5 cursor-pointer active:scale-95 transition"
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
                        className={`py-1.5 rounded-lg text-[10px] font-bold transition cursor-pointer border ${
                          isSel
                            ? "bg-sky-500 text-black border-sky-400 font-extrabold shadow-md"
                            : "bg-[#1E2333] text-white/90 hover:bg-[#282F45] border-white/10"
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Size Row (NO slider - Easy Steppers & Chips) */}
              <div className="bg-[#151824] border border-[#262C3E] rounded-xl p-2.5 flex flex-col gap-1.5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono font-bold uppercase text-amber-400 tracking-wider">
                    Font Size Scale
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setCaptionSizeScale((s) => Math.max(0.7, +(s - 0.1).toFixed(1)))}
                      className="w-7 h-7 rounded-md bg-[#1E2333] hover:bg-[#282F45] border border-white/10 text-white grid place-items-center cursor-pointer active:scale-95 transition"
                      title="Smaller"
                    >
                      <Minus size={12} />
                    </button>
                    <span className="mono text-[11px] font-bold text-amber-300 min-w-[42px] text-center tabular-nums">
                      {Math.round(captionSizeScale * 100)}%
                    </span>
                    <button
                      type="button"
                      onClick={() => setCaptionSizeScale((s) => Math.min(1.8, +(s + 0.1).toFixed(1)))}
                      className="w-7 h-7 rounded-md bg-[#1E2333] hover:bg-[#282F45] border border-white/10 text-white grid place-items-center cursor-pointer active:scale-95 transition"
                      title="Bigger"
                    >
                      <Plus size={12} />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-1.5">
                  {[
                    { label: "S (80%)", scale: 0.8 },
                    { label: "M (100%)", scale: 1.0 },
                    { label: "L (125%)", scale: 1.25 },
                    { label: "XL (150%)", scale: 1.5 },
                  ].map((preset) => {
                    const isSel = Math.abs(captionSizeScale - preset.scale) < 0.05;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => setCaptionSizeScale(preset.scale)}
                        className={`py-1 rounded-lg text-[9.5px] font-bold transition cursor-pointer border ${
                          isSel
                            ? "bg-amber-400 text-black border-amber-300 font-extrabold shadow-md"
                            : "bg-[#1E2333] text-white/90 hover:bg-[#282F45] border-white/10"
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Subtitle Style Picker (10 Presets with Live Rendered Typography Previews) */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono font-bold uppercase text-white/80 tracking-wider">
                    Select Caption Style (10 Presets)
                  </span>
                  <span className="text-[9px] text-white/40">Visual font preview</span>
                </div>
                <div className="grid grid-cols-2 gap-2 max-h-[220px] overflow-y-auto pr-1 scrollbar-thin">
                  {CAPTION_STYLE_LIST.map((style) => {
                    const isSel = captionStyleId === style.id;
                    const visual = STYLE_VISUAL_PREVIEWS[style.id];
                    return (
                      <div
                        key={style.id}
                        onClick={() => setCaptionStyleId(style.id)}
                        className={`p-2.5 rounded-xl border transition cursor-pointer text-left flex flex-col justify-between gap-1.5 shadow-sm ${
                          isSel
                            ? "bg-[#1C2234] border-2 border-amber-400 ring-2 ring-amber-400/50 shadow-md"
                            : "bg-[#151824] border-[#262C3E] hover:bg-[#1A1F2E] hover:border-amber-400/40"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className={`text-[10.5px] font-bold ${isSel ? "text-amber-300 font-black" : "text-white"}`}>
                            {style.label}
                          </span>
                          {isSel ? (
                            <div className="w-4 h-4 rounded-full bg-amber-400 text-black grid place-items-center">
                              <Check size={9} strokeWidth={3} />
                            </div>
                          ) : (
                            <span className="text-[8px] font-mono text-white/30 uppercase">{style.id}</span>
                          )}
                        </div>

                        {/* Rendered live typography preview */}
                        <div className="w-full py-1.5 px-2 rounded-lg bg-[#08090E] border border-white/15 flex items-center justify-center min-h-[34px] overflow-hidden select-none">
                          {visual?.renderText()}
                        </div>

                        <p className="text-[8px] text-white/50 line-clamp-1 leading-tight">
                          {visual?.tagline || style.description}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Custom CC / Transcript Accordion */}
              <div className="bg-[#151824] border border-[#262C3E] rounded-xl p-2.5 flex flex-col gap-1.5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-[9.5px] font-mono font-bold text-white/80">
                    Custom Transcript / CC Codes
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowTranscriptPasteBox(!showTranscriptPasteBox)}
                    className="text-[9.5px] text-amber-400 hover:underline cursor-pointer font-bold"
                  >
                    {showTranscriptPasteBox ? "Hide" : "Paste Codes"}
                  </button>
                </div>

                {showTranscriptPasteBox && (
                  <div className="flex flex-col gap-1.5 animate-fade-in pt-1">
                    <textarea
                      rows={3}
                      value={customTranscriptInput}
                      onChange={(e) => setCustomTranscriptInput(e.target.value)}
                      placeholder="Paste Whisper JSON, SRT, or plain transcript text here..."
                      className="bg-[#08090E] border border-white/20 rounded-lg p-2 text-[9.5px] font-mono text-white outline-none focus:border-amber-400 resize-none"
                    />
                    <div className="flex items-center justify-end gap-1.5">
                      {customWords && (
                        <button
                          type="button"
                          onClick={() => {
                            setCustomWords(null);
                            setCustomTranscriptInput("");
                          }}
                          className="px-2 py-0.5 rounded text-[9px] bg-[#14161D]/10 hover:bg-[#14161D]/20 text-white cursor-pointer"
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
                        className="px-2.5 py-0.5 rounded text-[9.5px] font-bold bg-amber-400 hover:bg-amber-300 text-black cursor-pointer shadow-sm transition active:scale-95"
                      >
                        Apply Subtitles
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Done button (pinned above MobileNav) */}
            <div className="border-t border-white/15 pt-2.5 flex items-center justify-end shrink-0">
              <button
                type="button"
                onClick={applyAndCloseDrawer}
                className="w-full py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-extrabold text-[12.5px] shadow-lg cursor-pointer transition active:scale-[0.98]"
              >
                Apply &amp; Done
              </button>
            </div>
          </div>
        </>
  );

  return typeof document !== "undefined" ? createPortal(drawerContent, document.body) : drawerContent;
}
