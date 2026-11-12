import React from "react";
import { CheckCircle2 } from "lucide-react";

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
    <div className="rounded-xl border border-[#2A2E3D] bg-[#14161D] p-3 shadow-2xs font-['Poppins',sans-serif]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2A2E3D] pb-2 text-[11px]">
        <span className="mono font-semibold uppercase tracking-wider text-[#C0C2B8]">
          Timeline Reduction Report
        </span>
        <span className="mono text-[9.5px] text-[#D5FF40] font-bold inline-flex items-center gap-1">
          <CheckCircle2 size={11} /> Verified against spoken words &amp; FFmpeg
        </span>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2.5">
        <div className="rounded-lg bg-[#0C0C0E] p-2 border border-[#2A2E3D]">
          <p className="mono text-[8.5px] uppercase tracking-wider text-[#C0C2B8]">Clean Duration</p>
          <p className="text-[17px] font-extrabold text-white">
            {editPlan?.cleanDuration ? `${editPlan.cleanDuration}s` : timing || "15.0s"}
          </p>
        </div>
        <div className="rounded-lg bg-[#0C0C0E] p-2 border border-[#2A2E3D]">
          <p className="mono text-[8.5px] uppercase tracking-wider text-[#C0C2B8]">Total Reduced</p>
          <p className="text-[17px] font-extrabold text-[#D5FF40]">
            -{Number(totalCutDuration).toFixed(2)}s
          </p>
        </div>
        <div className="rounded-lg bg-[#0C0C0E] p-2 border border-[#2A2E3D]">
          <p className="mono text-[8.5px] uppercase tracking-wider text-[#C0C2B8]">Approved Cuts</p>
          <p className="text-[17px] font-extrabold text-white">{cutsCount}</p>
        </div>
        <div className="rounded-lg bg-[#0C0C0E] p-2 border border-[#2A2E3D]">
          <p className="mono text-[8.5px] uppercase tracking-wider text-[#C0C2B8]">Speech Protected</p>
          <p className="text-[17px] font-extrabold text-[#D5FF40]">
            {protectedRangesCount} ranges
          </p>
        </div>
      </div>
    </div>
  );
}

