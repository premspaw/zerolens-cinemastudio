import React from "react";
import { Check, Lock } from "lucide-react";
import type { ProjectFormatType } from "@zeroedits/lib/studio-projects";
import { FORMAT_OPTIONS } from "../reelModalConstants";

interface ReelFormatSelectorProps {
  selectedFormat: ProjectFormatType;
  onSelectFormat: (formatId: ProjectFormatType, defaultTemplate: string, defaultTone: string) => void;
}

export default function ReelFormatSelector({
  selectedFormat,
  onSelectFormat,
}: ReelFormatSelectorProps) {
  return (
    <div className="font-['Poppins',sans-serif]">
      <div className="flex items-center justify-between mb-2.5">
        <div className="flex items-center gap-2">
          <span className="w-5 h-5 rounded-full bg-[#0F172A] text-white mono text-[10px] font-black grid place-items-center">
            1
          </span>
          <label className="text-[13px] font-extrabold uppercase tracking-wide text-white">
            Choose Story Format &amp; Identity
          </label>
        </div>
        <span className="mono text-[10.5px] text-[#C0C2B8]">
          6 Format Engines
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {FORMAT_OPTIONS.map((f) => {
          const isSelected = selectedFormat === f.id;
          return (
            <div
              key={f.id}
              onClick={() => onSelectFormat(f.id, f.defaultTemplate, f.defaultTone)}
              className={`relative p-3.5 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between ${
                isSelected
                  ? "bg-[#14161D] border-[#2A2E3D] shadow-[0_6px_24px_rgba(0,0,0,0.6)] -translate-y-0.5"
                  : "bg-[#14161D]/80 border-[#2A2E3D] hover:border-[#2A2E3D] hover:bg-[#14161D]"
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-1.5 mb-1.5">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-[#0A0B0E] border border-[#2A2E3D]/20 grid place-items-center">
                      {f.icon}
                    </div>
                    <span className="text-[13px] font-black text-white leading-tight">
                      {f.title}
                    </span>
                  </div>
                  {isSelected && (
                    <div className="w-5 h-5 rounded-full bg-[#D5FF40] text-[#0A0B0E] grid place-items-center shrink-0">
                      <Check size={12} strokeWidth={3} />
                    </div>
                  )}
                </div>
                <span className="inline-block px-1.5 py-0.5 rounded-md bg-[rgba(213,255,64,0.15)] text-[#D5FF40] mono text-[9px] font-extrabold mb-1.5">
                  {f.badge}
                </span>
                <p className="text-[11px] text-[#C0C2B8] leading-relaxed">
                  {f.description}
                </p>
              </div>

              {f.id === "series" && (
                <div className="mt-2.5 pt-2 border-t border-[#2A2E3D]/60 flex items-center gap-1.5 mono text-[10px] text-[#D5FF40] font-bold">
                  <Lock size={10} />
                  <span>Locks Voice, Tone &amp; Arc</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

