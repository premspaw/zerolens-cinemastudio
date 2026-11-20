import React from "react";
import { Undo2 } from "lucide-react";

interface CutsSummaryStatsProps {
  editPlan?: any;
  timing?: string;
  totalCutDuration: number;
  cutsCount: number;
  protectedRangesCount: number;
  onRestoreAll?: () => void;
  isRebuilding?: boolean;
}

export default function CutsSummaryStats({
  editPlan,
  timing,
  totalCutDuration,
  cutsCount,
  onRestoreAll,
  isRebuilding,
}: CutsSummaryStatsProps) {
  const cleanSec = Number(editPlan?.cleanDuration || 0);
  const trimmedSec = Math.max(0, Number(totalCutDuration || 0));
  const rawSec = +(cleanSec + trimmedSec).toFixed(1);

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#242938] bg-[#12141C] px-3 py-2">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mono text-[11px] tabular-nums">
        {rawSec > cleanSec && cleanSec > 0 ? (
          <span className="text-white font-semibold">
            <span className="text-[#7E828E]">{rawSec.toFixed(1)}s</span>
            <span className="mx-1 text-[#7E828E]" aria-hidden="true">
              →
            </span>
            <span>{cleanSec.toFixed(1)}s</span>
          </span>
        ) : (
          <span className="text-white font-semibold">
            {cleanSec > 0 ? `${cleanSec.toFixed(1)}s` : timing || "15.0s"}
          </span>
        )}

        {trimmedSec > 0 && (
          <>
            <span className="text-[#2A2E3D]" aria-hidden="true">
              ·
            </span>
            <span className="text-[#FF3B5C] font-semibold">
              -{trimmedSec.toFixed(1)}s trimmed
            </span>
          </>
        )}

        <span className="text-[#2A2E3D]" aria-hidden="true">
          ·
        </span>
        <span className="text-[#9CA3AF]">
          {cutsCount} {cutsCount === 1 ? "cut" : "cuts"}
        </span>
      </div>

      {cutsCount > 0 && onRestoreAll && (
        <button
          type="button"
          onClick={onRestoreAll}
          disabled={isRebuilding}
          title="Restore all cuts and keep original footage"
          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#9CA3AF] hover:text-[#D5FF40] transition cursor-pointer disabled:opacity-50"
        >
          <Undo2 size={11} />
          <span>Restore All</span>
        </button>
      )}
    </div>
  );
}
