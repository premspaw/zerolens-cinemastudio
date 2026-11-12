import React, { useState, useMemo } from "react";
import { Check, Lock, Unlock, Volume2, Search, X } from "lucide-react";
import type { AspectRatioType } from "@zeroedits/lib/studio-projects";
import { ASPECT_RATIOS, TEMPLATES, TONES, VOICES } from "../reelModalConstants";

interface ReelStyleLocksProps {
  selectedRatio: AspectRatioType;
  setSelectedRatio: (ratio: AspectRatioType) => void;
  selectedTemplate: string;
  setSelectedTemplate: (templateId: string) => void;
  isTemplateLocked: boolean;
  setIsTemplateLocked: (locked: boolean) => void;
  selectedTone: string;
  setSelectedTone: (toneId: string) => void;
  isToneLocked: boolean;
  setIsToneLocked: (locked: boolean) => void;
  selectedVoice: string;
  setSelectedVoice: (voiceId: string) => void;
  isVoiceLocked: boolean;
  setIsVoiceLocked: (locked: boolean) => void;
}

export default function ReelStyleLocks({
  selectedRatio,
  setSelectedRatio,
  selectedTemplate,
  setSelectedTemplate,
  isTemplateLocked,
  setIsTemplateLocked,
  selectedTone,
  setSelectedTone,
  isToneLocked,
  setIsToneLocked,
  selectedVoice,
  setSelectedVoice,
  isVoiceLocked,
  setIsVoiceLocked,
}: ReelStyleLocksProps) {
  const [voiceSearch, setVoiceSearch] = useState("");

  const filteredVoices = useMemo(() => {
    if (!voiceSearch.trim()) return VOICES;
    const q = voiceSearch.toLowerCase().trim();
    return VOICES.filter(
      (v) =>
        v.name.toLowerCase().includes(q) ||
        v.lang.toLowerCase().includes(q) ||
        v.id.toLowerCase().includes(q)
    );
  }, [voiceSearch]);

  return (
    <div className="space-y-6 font-['Poppins',sans-serif]">
      {/* Aspect Ratio & Animation Template Selection */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2 border-t border-[#2A2E3D]">
        {/* Aspect Ratio */}
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="w-5 h-5 rounded-full bg-[#0F172A] text-white mono text-[10px] font-black grid place-items-center">
              2
            </span>
            <label className="text-[12.5px] font-extrabold uppercase tracking-wide text-white">
              Aspect Ratio
            </label>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {ASPECT_RATIOS.map((ratio) => {
              const isSelected = selectedRatio === ratio.id;
              return (
                <button
                  key={ratio.id}
                  type="button"
                  disabled={!ratio.isAvailable}
                  onClick={() => ratio.isAvailable && setSelectedRatio(ratio.id)}
                  className={`p-2.5 rounded-xl border-2 text-left transition cursor-pointer ${
                    !ratio.isAvailable
                      ? "opacity-55 cursor-not-allowed bg-[#0A0B0E] border-[#2A2E3D]"
                      : isSelected
                      ? "bg-[#14161D] border-[#2A2E3D] shadow-[0_4px_16px_rgba(0,0,0,0.5)] border border-[#2A2E3D]"
                      : "bg-[#14161D] border-[#2A2E3D] hover:border-[#2A2E3D]"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] font-extrabold text-white">
                      {ratio.label}
                    </span>
                    {!ratio.isAvailable ? (
                      <span className="px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 mono text-[8.5px] font-bold">
                        Coming Soon
                      </span>
                    ) : isSelected ? (
                      <Check size={13} className="text-[#D5FF40]" />
                    ) : null}
                  </div>
                  <span className="block mono text-[9.5px] text-[#C0C2B8] mt-0.5">
                    {ratio.sublabel}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Animation Template Style */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-[#0F172A] text-white mono text-[10px] font-black grid place-items-center">
                3
              </span>
              <label className="text-[12.5px] font-extrabold uppercase tracking-wide text-white">
                Animation Template &amp; Visual Style
              </label>
            </div>
            <button
              type="button"
              onClick={() => setIsTemplateLocked(!isTemplateLocked)}
              className="flex items-center gap-1 mono text-[10px] font-bold text-[#D5FF40] hover:underline cursor-pointer"
            >
              {isTemplateLocked ? <Lock size={10} /> : <Unlock size={10} />}
              <span>{isTemplateLocked ? "Template Locked" : "Unlocked"}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-1.5 max-h-[145px] overflow-y-auto pr-1">
            {TEMPLATES.map((tmpl) => {
              const isSelected = selectedTemplate === tmpl.id;
              return (
                <div
                  key={tmpl.id}
                  onClick={() => tmpl.isAvailable && setSelectedTemplate(tmpl.id)}
                  className={`p-2 rounded-xl border transition flex items-center justify-between cursor-pointer ${
                    !tmpl.isAvailable
                      ? "opacity-55 cursor-not-allowed bg-[#0A0B0E] border-[#2A2E3D]"
                      : isSelected
                      ? "bg-[#14161D] border-[#2A2E3D] shadow-[0_4px_16px_rgba(0,0,0,0.5)] border border-[#2A2E3D]"
                      : "bg-[#14161D] border-[#2A2E3D] hover:border-[#2A2E3D]"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-[11.5px] font-bold text-white">
                      {tmpl.name}
                    </span>
                  </div>
                  {!tmpl.isAvailable ? (
                    <span className="px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 mono text-[8.5px] font-bold">
                      Coming Soon
                    </span>
                  ) : isSelected ? (
                    <Check size={13} className="text-[#D5FF40]" />
                  ) : (
                    <span className="mono text-[9px] text-[#C0C2B8]">
                      {tmpl.category}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Tonality & Voiceover Locking */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2 border-t border-[#2A2E3D]">
        {/* Tonality Selection */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-[#0F172A] text-white mono text-[10px] font-black grid place-items-center">
                4
              </span>
              <label className="text-[12.5px] font-extrabold uppercase tracking-wide text-white">
                Tonality &amp; Emotional Cadence
              </label>
            </div>
            <button
              type="button"
              onClick={() => setIsToneLocked(!isToneLocked)}
              className="flex items-center gap-1 mono text-[10px] font-bold text-[#D5FF40] hover:underline cursor-pointer"
            >
              {isToneLocked ? <Lock size={10} /> : <Unlock size={10} />}
              <span>{isToneLocked ? "Tone Locked" : "Unlocked"}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-1.5 max-h-[145px] overflow-y-auto pr-1">
            {TONES.map((tone) => {
              const isSelected = selectedTone === tone.id;
              return (
                <div
                  key={tone.id}
                  onClick={() => setSelectedTone(tone.id)}
                  className={`p-2 rounded-xl border transition cursor-pointer flex items-center justify-between ${
                    isSelected
                      ? "bg-[#14161D] border-[#2A2E3D] shadow-[0_4px_16px_rgba(0,0,0,0.5)] border border-[#2A2E3D]"
                      : "bg-[#14161D] border-[#2A2E3D] hover:border-[#2A2E3D]"
                  }`}
                >
                  <div>
                    <span className="text-[11.5px] font-bold text-white block">
                      {tone.label}
                    </span>
                    <span className="text-[9.5px] text-[#C0C2B8]">
                      {tone.desc}
                    </span>
                  </div>
                  {isSelected && <Check size={13} className="text-[#D5FF40] shrink-0 ml-2" />}
                </div>
              );
            })}
          </div>
        </div>

        {/* Voiceover Voice Selection */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-[#0F172A] text-white mono text-[10px] font-black grid place-items-center">
                5
              </span>
              <label className="text-[12.5px] font-extrabold uppercase tracking-wide text-white">
                Voiceover Audio &amp; Language
              </label>
            </div>
            <button
              type="button"
              onClick={() => setIsVoiceLocked(!isVoiceLocked)}
              className="flex items-center gap-1 mono text-[10px] font-bold text-[#D5FF40] hover:underline cursor-pointer"
            >
              {isVoiceLocked ? <Lock size={10} /> : <Unlock size={10} />}
              <span>{isVoiceLocked ? "Voice Locked" : "Unlocked"}</span>
            </button>
          </div>

          <div className="relative mb-2">
            <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#717B94]" />
            <input
              type="text"
              value={voiceSearch}
              onChange={(e) => setVoiceSearch(e.target.value)}
              placeholder="Search language or voice (e.g. Telugu, Shruti, Puck, US)..."
              className="w-full pl-7 pr-7 py-1.5 rounded-lg bg-[#0A0B0E] border border-[#242938] text-[11px] text-white placeholder-[#717B94] focus:outline-hidden focus:border-[#D5FF40]"
            />
            {voiceSearch && (
              <button
                type="button"
                onClick={() => setVoiceSearch("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[#717B94] hover:text-white cursor-pointer"
              >
                <X size={12} />
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-1.5 max-h-[145px] overflow-y-auto pr-1">
            {filteredVoices.map((v) => {
              const isSelected = selectedVoice === v.id;
              return (
                <div
                  key={v.id}
                  onClick={() => v.isAvailable && setSelectedVoice(v.id)}
                  className={`p-2 rounded-xl border transition flex items-center justify-between cursor-pointer ${
                    !v.isAvailable
                      ? "opacity-55 cursor-not-allowed bg-[#0A0B0E] border-[#2A2E3D]"
                      : isSelected
                      ? "bg-[#14161D] border-[#2A2E3D] shadow-[0_4px_16px_rgba(0,0,0,0.5)] border border-[#2A2E3D]"
                      : "bg-[#14161D] border-[#2A2E3D] hover:border-[#2A2E3D]"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Volume2 size={13} className="text-[#D5FF40]" />
                    <div>
                      <span className="text-[11.5px] font-bold text-white block">
                        {v.name}
                      </span>
                      <span className="mono text-[9px] text-[#C0C2B8]">
                        {v.lang}
                      </span>
                    </div>
                  </div>

                  {!v.isAvailable ? (
                    <span className="px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 mono text-[8.5px] font-bold">
                      Coming Soon
                    </span>
                  ) : isSelected ? (
                    <Check size={13} className="text-[#D5FF40]" />
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

