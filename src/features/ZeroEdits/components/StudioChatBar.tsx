"use client";

import React, { useState, useRef, useEffect, useMemo } from "react";
import { Send, Loader2, Sparkles, Wand2, Clock, Mic, Layers, Smartphone, Monitor, Volume2, VolumeX, Search, X } from "lucide-react";
import {
  type FormatType,
  type TimingType,
  type VoiceType,
  type VideoAspectRatio,
  FORMAT_OPTIONS,
  TIMING_OPTIONS,
  VOICE_OPTIONS,
} from "../types";

export interface StudioChatBarProps {
  input: string;
  onInputChange: (val: string) => void;
  onSubmit: () => void;
  isLoading: boolean;
  format: FormatType | string;
  onFormatChange: (fmt: FormatType) => void;
  timing: TimingType;
  onTimingChange: (tm: TimingType) => void;
  voice: VoiceType;
  onVoiceChange: (vc: VoiceType) => void;
  aspectRatio: VideoAspectRatio;
  onAspectRatioChange: (ar: VideoAspectRatio) => void;
  soundEffectsEnabled?: boolean;
  onSoundEffectsToggle?: () => void;
  costInShorts?: number;
}

export default function StudioChatBar({
  input,
  onInputChange,
  onSubmit,
  isLoading,
  format,
  onFormatChange,
  timing,
  onTimingChange,
  voice,
  onVoiceChange,
  aspectRatio,
  onAspectRatioChange,
  soundEffectsEnabled = true,
  onSoundEffectsToggle,
  costInShorts = 2,
}: StudioChatBarProps) {
  const [showFormatMenu, setShowFormatMenu] = useState(false);
  const [showVoiceMenu, setShowVoiceMenu] = useState(false);
  const [voiceSearch, setVoiceSearch] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const filteredVoiceOptions = useMemo(() => {
    if (!voiceSearch.trim()) return VOICE_OPTIONS;
    const q = voiceSearch.toLowerCase().trim();
    return VOICE_OPTIONS.filter(
      (v) =>
        v.name.toLowerCase().includes(q) ||
        v.characterName.toLowerCase().includes(q) ||
        v.persona.toLowerCase().includes(q) ||
        v.label.toLowerCase().includes(q)
    );
  }, [voiceSearch]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (!isLoading && input.trim()) {
        onSubmit();
      }
    }
  };

  const activeFormatObj = FORMAT_OPTIONS.find((f) => f.id === format) || FORMAT_OPTIONS[0];
  const activeVoiceObj = VOICE_OPTIONS.find((v) => v.id === voice) || VOICE_OPTIONS[0];

  return (
    <div className="w-full max-w-[840px] mx-auto px-3 pb-4 relative z-30 select-none">
      <div className="bg-[#14161D] border-2 border-[#2A2E3D] rounded-2xl shadow-[0_12px_32px_-8px_rgba(20,20,20,0.15)] p-3 flex flex-col gap-2.5">
        {/* Controls Row: Format, Timing, Voice, Aspect Ratio */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2A2E3D] pb-2 text-[11px] mono">
          <div className="flex items-center gap-1.5 flex-wrap">
            {/* Format Dropdown Trigger */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowFormatMenu(!showFormatMenu)}
                className="px-2.5 py-1 rounded-lg bg-[#0A0B0E] hover:bg-[#E2DFD6] text-white font-bold flex items-center gap-1.5 transition active:scale-95"
              >
                <span
                  className="w-2.5 h-2.5 rounded-full border border-black/20"
                  style={{ background: activeFormatObj.swatch }}
                />
                <span>{activeFormatObj.label}</span>
              </button>

              {showFormatMenu && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setShowFormatMenu(false)}
                  />
                  <div className="absolute left-0 bottom-full mb-1.5 w-64 bg-[#14161D] border border-[#2A2E3D] rounded-xl shadow-xl p-1.5 z-40 max-h-72 overflow-y-auto animate-popover">
                    <p className="px-2 py-1 text-[9px] uppercase tracking-wider text-[#C0C2B8] font-bold">
                      Select Visual Format
                    </p>
                    {FORMAT_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          onFormatChange(opt.id);
                          setShowFormatMenu(false);
                        }}
                        className={`w-full text-left px-2 py-1.5 rounded-lg flex items-center gap-2 transition ${
                          format === opt.id
                            ? "bg-[rgba(213,255,64,0.15)] text-[#D5FF40] font-bold"
                            : "hover:bg-[#0A0B0E] text-white"
                        }`}
                      >
                        <span
                          className="w-3 h-3 rounded-full border border-black/20 shrink-0"
                          style={{ background: opt.swatch }}
                        />
                        <div className="min-w-0">
                          <p className="text-[11px] font-semibold truncate leading-tight">
                            {opt.label}
                          </p>
                          <p className="text-[9px] text-[#C0C2B8] truncate">{opt.desc}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* Timing Selector */}
            <div className="flex items-center bg-[#0A0B0E] rounded-lg p-0.5">
              {TIMING_OPTIONS.map((tm) => (
                <button
                  key={tm.id}
                  type="button"
                  onClick={() => onTimingChange(tm.id)}
                  className={`px-2 py-0.5 rounded-md font-bold text-[10px] transition ${
                    timing === tm.id
                      ? "bg-[#0F172A] text-white shadow-xs"
                      : "text-[#C0C2B8] hover:text-white"
                  }`}
                >
                  {tm.label}
                </button>
              ))}
            </div>

            {/* Aspect Ratio Toggle */}
            <button
              type="button"
              onClick={() => onAspectRatioChange(aspectRatio === "9:16" ? "16:9" : "9:16")}
              className="px-2 py-1 rounded-lg bg-[#0A0B0E] hover:bg-[#E2DFD6] text-white font-bold flex items-center gap-1 transition"
              title="Toggle aspect ratio"
            >
              {aspectRatio === "9:16" ? <Smartphone size={12} /> : <Monitor size={12} />}
              <span>{aspectRatio}</span>
            </button>

            {/* Sound Effects Toggle */}
            {onSoundEffectsToggle && (
              <button
                type="button"
                onClick={onSoundEffectsToggle}
                aria-pressed={soundEffectsEnabled}
                className={`px-2 py-1 rounded-lg font-bold flex items-center gap-1 transition ${
                  soundEffectsEnabled
                    ? "bg-[#0A0B0E] text-[#D5FF40] hover:bg-[#1C1F2B]"
                    : "bg-[#0A0B0E] text-[#C0C2B8]/60 hover:text-white"
                }`}
                title={
                  soundEffectsEnabled
                    ? "Sound Effects: ON (Click to turn off)"
                    : "Sound Effects: OFF (Click to turn on)"
                }
              >
                {soundEffectsEnabled ? (
                  <Volume2 size={12} className="text-[#D5FF40]" />
                ) : (
                  <VolumeX size={12} className="text-red-400" />
                )}
                <span>{soundEffectsEnabled ? "SFX" : "SFX OFF"}</span>
              </button>
            )}
          </div>

          {/* Voice Selector */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowVoiceMenu(!showVoiceMenu)}
              className="px-2.5 py-1 rounded-lg bg-[#0A0B0E] hover:bg-[#E2DFD6] text-white font-medium flex items-center gap-1.5 transition"
            >
              <Mic size={12} className="text-[#D5FF40]" />
              <span>{activeVoiceObj.flag} {activeVoiceObj.name}</span>
            </button>

            {showVoiceMenu && (
              <>
                <div
                  className="fixed inset-0 z-30"
                  onClick={() => setShowVoiceMenu(false)}
                />
                <div className="absolute right-0 bottom-full mb-1.5 w-64 max-h-[320px] flex flex-col bg-[#14161D] border border-[#2A2E3D] rounded-xl shadow-xl p-1.5 z-40 animate-popover">
                  <div className="px-2 py-1 flex items-center justify-between shrink-0">
                    <p className="text-[9px] uppercase tracking-wider text-[#C0C2B8] font-bold">
                      Select Voice Narration
                    </p>
                    <span className="mono text-[9px] text-[#D5FF40] font-semibold">
                      {filteredVoiceOptions.length} available
                    </span>
                  </div>
                  <div className="relative my-1 px-1 shrink-0">
                    <Search size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#717B94]" />
                    <input
                      type="text"
                      value={voiceSearch}
                      onChange={(e) => setVoiceSearch(e.target.value)}
                      placeholder="Search voice or language..."
                      className="w-full pl-7 pr-7 py-1 rounded-lg bg-[#0A0B0E] border border-[#242938] text-[11px] text-white placeholder-[#717B94] focus:outline-hidden focus:border-[#D5FF40]"
                    />
                    {voiceSearch && (
                      <button
                        type="button"
                        onClick={() => setVoiceSearch("")}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#717B94] hover:text-white cursor-pointer"
                      >
                        <X size={12} />
                      </button>
                    )}
                  </div>
                  <div className="overflow-y-auto scrollbar-thin space-y-0.5 max-h-[220px]">
                    {filteredVoiceOptions.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => {
                          onVoiceChange(v.id);
                          setShowVoiceMenu(false);
                        }}
                        className={`w-full text-left px-2 py-1.5 rounded-lg flex items-center gap-2 transition cursor-pointer ${
                          voice === v.id
                            ? "bg-[rgba(213,255,64,0.15)] text-[#D5FF40] font-bold"
                            : "hover:bg-[#0A0B0E] text-white"
                        }`}
                      >
                        <span>{v.flag}</span>
                        <div className="min-w-0">
                          <span className="text-[11px] truncate block">{v.name}</span>
                          <span className="text-[9px] text-[#717B94] truncate block">{v.persona}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Text Input Row */}
        <div className="flex items-end gap-2">
          <textarea
            ref={textareaRef}
            rows={2}
            value={input}
            onChange={(e) => onInputChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Describe your story, script idea, or video hook (e.g. 'Why physical paper converts 10x better than digital ads')..."
            className="flex-1 bg-transparent border-0 resize-none outline-none text-white text-[13px] leading-relaxed placeholder:text-[#C0C2B8]/60 font-sans"
          />

          <div className="flex flex-col items-end gap-1">
            <span className="text-[9px] mono text-[#C0C2B8] font-medium">
              {costInShorts} Coins
            </span>
            <button data-zl-action="generate"
              type="button"
              onClick={onSubmit}
              disabled={isLoading || !input.trim()}
              className="w-10 h-10 rounded-xl bg-[#D5FF40] hover:bg-[#C0EC2B] disabled:opacity-40 text-[#0A0B0E] grid place-items-center transition active:scale-95 shadow-md shadow-[#D5FF40]/20 cursor-pointer disabled:cursor-not-allowed"
              title="Generate Reel"
            >
              {isLoading ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <Send size={16} />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

