import React from "react";
import { Icon3DShield, Icon3DScissors } from "../../../components/SketchDirectorIcons";

interface CutsSummaryStatsProps {
  editPlan?: any;
  timing?: string;
  totalCutDuration: number;
  cutsCount: number;
  protectedRangesCount: number;
}

export default function CutsSummaryStats({
  editPlan,
  timing,
  totalCutDuration,
  cutsCount,
  protectedRangesCount,
}: CutsSummaryStatsProps) {
  return (
    <div className="rounded-xl border border-[#2A2E3D] bg-[#14161D] px-3 py-2 font-['Poppins',sans-serif] flex flex-wrap items-center justify-between gap-2 text-[11px]">
      <div className="flex flex-wrap items-center gap-3">
        <div>
          <span className="text-[#9CA3AF] mr-1">Final</span>
          <span className="font-bold text-white">
            {editPlan?.cleanDuration ? `${editPlan.cleanDuration}s` : timing || "15.0s"}
          </span>
        </div>
        <span className="text-[#2A2E3D]">•</span>
        <div className="inline-flex items-center gap-1">
          <Icon3DScissors className="size-3.5 shrink-0" />
          <span className="text-[#9CA3AF]">Trimmed</span>
          <span className="font-bold text-rose-300">
            -{Number(totalCutDuration).toFixed(1)}s
          </span>
          <span className="mono text-[9.5px] text-rose-300/80">({cutsCount})</span>
        </div>
        <span className="text-[#2A2E3D]">•</span>
        <div className="inline-flex items-center gap-1">
          <Icon3DShield className="size-3.5 shrink-0" />
          <span className="text-[#9CA3AF]">Kept</span>
          <span className="font-bold text-emerald-300">{protectedRangesCount}</span>
        </div>
      </div>
      <span className="mono text-[9.5px] text-emerald-300 inline-flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5">
        <Icon3DShield className="size-3" /> Speech-safe
      </span>
    </div>
  );
}

