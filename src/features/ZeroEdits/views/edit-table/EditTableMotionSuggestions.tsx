"use client";

import React from "react";
import { Plus } from "lucide-react";
import { Icon3DMotionCube } from "../../components/SketchDirectorIcons";
import { formatTimecode } from "./editTableTypes";
import type { MotionSuggestion } from "./editTableMotionMatcher";

interface Props {
  suggestions: MotionSuggestion[];
  onApply: (s: MotionSuggestion) => void;
  onApplyAll?: () => void;
  compact?: boolean;
  emptyMessage?: string;
}

export default function EditTableMotionSuggestions({
  suggestions,
  onApply,
  onApplyAll,
  compact,
  emptyMessage = "Sync speech in Captions to get animation suggestions matched to the words in your clip.",
}: Props) {
  return (
    <div className="rounded-2xl border border-[#D5FF40]/30 bg-[#10131B] p-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-white">
          <Icon3DMotionCube className="size-4" />
          Matched to your words
        </span>
        {onApplyAll && suggestions.length > 1 && (
          <button
            type="button"
            onClick={onApplyAll}
            className="rounded-lg border border-[#D5FF40]/50 bg-[#D5FF40]/12 px-2 py-0.5 text-[10px] font-bold text-[#D5FF40] hover:bg-[#D5FF40]/20 cursor-pointer"
          >
            Add all
          </button>
        )}
      </div>

      {suggestions.length === 0 ? (
        <p className="text-[10.5px] text-[#8E93A4] leading-snug">
          {emptyMessage}
        </p>
      ) : (
        <div className={compact ? "grid grid-cols-1 sm:grid-cols-2 gap-1.5" : "space-y-1.5"}>
          {suggestions.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => onApply(s)}
              className="group w-full text-left rounded-xl border border-white/[0.08] bg-[#161A25] hover:border-[#D5FF40]/60 p-2.5 transition cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="mono text-[9.5px] font-bold text-[#00FF87]">{formatTimecode(s.startSec)}</span>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#D5FF40]">
                  <Plus className="size-3" /> Add
                </span>
              </div>
              <div className="mt-0.5 text-[11.5px] font-extrabold text-white truncate">
                {s.headline} <span className="text-[#D5FF40]">{s.metric}</span>
              </div>
              <div className="text-[10px] text-[#9EA3B5] leading-snug">{s.reason}</div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
