import React from "react";
import { Icon3DShield } from "../../../components/SketchDirectorIcons";

interface StoryboardProtectedTabProps {
  protectedRanges: any[];
}

export default function StoryboardProtectedTab({ protectedRanges }: StoryboardProtectedTabProps) {
  return (
    <div className="p-3 sm:p-3.5 space-y-2 bg-[#0A0B0E] font-['Poppins',sans-serif]">
      <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/5 px-3 py-2 text-[11px] text-emerald-200/90 flex items-center gap-2">
        <Icon3DShield className="size-4 shrink-0" />
        <span>Key spoken lines and intentional pauses kept untouched in your final reel.</span>
      </div>

      {protectedRanges.length === 0 ? (
        <div className="rounded-xl border border-emerald-500/25 bg-[#14161D] p-4 text-center">
          <Icon3DShield className="size-6 mx-auto mb-1.5" />
          <h5 className="font-semibold text-[12.5px] text-white">All speech kept</h5>
          <p className="text-[11px] text-[#9CA3AF] mt-0.5 max-w-md mx-auto">
            Your entire spoken delivery is active in the final edit.
          </p>
        </div>
      ) : (
        <div className="space-y-1.5">
          {protectedRanges.map((range: any, idx: number) => (
            <div
              key={idx}
              className="rounded-lg border border-emerald-500/20 border-l-2 border-l-emerald-400 bg-[#12141A] px-2.5 py-2 flex flex-wrap items-center justify-between gap-2"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="mono text-[10px] text-emerald-300/80 shrink-0">
                  {Number(range.start).toFixed(1)}s–{Number(range.end).toFixed(1)}s
                </span>
                {range.protectedWords && (
                  <span className="text-[11.5px] font-medium text-white/95 truncate max-w-[220px] sm:max-w-[320px]">
                    &ldquo;{range.protectedWords}&rdquo;
                  </span>
                )}
              </div>
              <span className="mono text-[9px] font-semibold text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 rounded-full shrink-0">
                Kept
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
