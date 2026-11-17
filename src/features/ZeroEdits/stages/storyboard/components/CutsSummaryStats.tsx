import React from "react";
import { CheckCircle2 } from "lucide-react";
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
  const cleanSec = Number(editPlan?.cleanDuration || 0);
  const trimmedSec = Math.max(0, Number(totalCutDuration || 0));
  const rawSec = +(cleanSec + trimmedSec).toFixed(1);
  const silenceSec = Number(editPlan?.cutSilenceDuration || 0);
  const fillerSec = Number(editPlan?.cutFillerDuration || 0);
  const repeatSec = Number(editPlan?.cutRepetitionDuration || 0);

  return (
    <div className="rounded-xl border border-[#2A2E3D] bg-[#14161D] p-2.5 sm:p-3 font-['Poppins',sans-serif] space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2A2E3D] pb-2 text-[10.5px]">
        <span className="mono font-bold uppercase tracking-wider text-white inline-flex items-center gap-1.5">
          <Icon3DScissors className="size-3.5 shrink-0" />
          <span>Timeline Reduction Table</span>
        </span>
        <span className="mono text-[9.5px] text-emerald-300 font-semibold inline-flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5">
          <CheckCircle2 size={11} /> Speech-safe verified
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div className="rounded-lg bg-[#0C0C0E] p-2 border border-[#2A2E3D]">
          <p className="mono text-[8.5px] uppercase tracking-wider text-[#9CA3AF]">Final Duration</p>
          <p className="text-[15px] sm:text-[16px] font-extrabold text-white">
            {cleanSec > 0 ? `${cleanSec.toFixed(1)}s` : timing || "15.0s"}
          </p>
          {rawSec > cleanSec && cleanSec > 0 && (
            <p className="mono text-[9px] text-[#9CA3AF]">from {rawSec.toFixed(1)}s raw</p>
          )}
        </div>

        <div className="rounded-lg bg-[#0C0C0E] p-2 border border-rose-500/25">
          <p className="mono text-[8.5px] uppercase tracking-wider text-rose-300/80">Total Trimmed</p>
          <p className="text-[15px] sm:text-[16px] font-extrabold text-rose-300">
            -{trimmedSec.toFixed(1)}s
          </p>
          {(silenceSec > 0 || fillerSec > 0 || repeatSec > 0) && (
            <p className="mono text-[9px] text-[#9CA3AF] truncate">
              {silenceSec > 0 ? `${silenceSec.toFixed(1)}s pause ` : ""}
              {fillerSec > 0 ? `${fillerSec.toFixed(1)}s filler ` : ""}
              {repeatSec > 0 ? `${repeatSec.toFixed(1)}s retake` : ""}
            </p>
          )}
        </div>

        <div className="rounded-lg bg-[#0C0C0E] p-2 border border-[#2A2E3D]">
          <p className="mono text-[8.5px] uppercase tracking-wider text-[#9CA3AF]">Approved Cuts</p>
          <p className="text-[15px] sm:text-[16px] font-extrabold text-white">{cutsCount}</p>
          <p className="mono text-[9px] text-[#9CA3AF]">jump edits</p>
        </div>

        <div className="rounded-lg bg-[#0C0C0E] p-2 border border-emerald-500/20">
          <p className="mono text-[8.5px] uppercase tracking-wider text-emerald-300/80">Speech Kept</p>
          <p className="text-[15px] sm:text-[16px] font-extrabold text-emerald-300 inline-flex items-center gap-1">
            <Icon3DShield className="size-3.5 shrink-0" />
            <span>{protectedRangesCount}</span>
          </p>
          <p className="mono text-[9px] text-[#9CA3AF]">protected beats</p>
        </div>
      </div>
    </div>
  );
}

