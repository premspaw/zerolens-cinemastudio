import React from "react";
import { ShieldCheck } from "lucide-react";

interface StoryboardProtectedTabProps {
  protectedRanges: any[];
}

export default function StoryboardProtectedTab({ protectedRanges }: StoryboardProtectedTabProps) {
  return (
    <div className="p-3 sm:p-3.5 space-y-2 bg-[#0A0B0E] font-['Poppins',sans-serif]">
      <div className="rounded-lg border border-[#2A2E3D] bg-[#14161D] p-2.5 text-[11px] text-[#C0C2B8] shadow-2xs">
        <div className="flex items-center gap-1.5 font-bold text-[#D5FF40] mb-0.5">
          <ShieldCheck size={13} />
          <span>Protected Speech Shield</span>
        </div>
        <p className="leading-relaxed text-[#A1A1AA]">
          Zee AI actively shields core rhetorical delivery, key arguments, and intentional pauses from accidental cutting.
        </p>
      </div>

      {protectedRanges.length === 0 ? (
        <div className="rounded-xl border border-[#2A2E3D] bg-[#14161D] p-4 text-center shadow-2xs">
          <ShieldCheck size={24} className="mx-auto text-[#D5FF40] mb-1.5" />
          <h5 className="font-semibold text-[12px] text-white">Full Speech Protected</h5>
          <p className="text-[10.5px] text-[#C0C2B8] mt-0.5 max-w-md mx-auto">
            All spoken delivery intervals are currently active.
          </p>
        </div>
      ) : (
        <div className="space-y-1.5">
          <p className="mono text-[8.5px] font-bold uppercase tracking-widest text-[#9CA3AF] px-1">
            Shielded Intervals ({protectedRanges.length})
          </p>
          {protectedRanges.map((range: any, idx: number) => (
            <div
              key={idx}
              className="rounded-lg border border-[#2A2E3D]/50 bg-[#12141A] p-2 hover:border-emerald-500/30 transition flex flex-wrap items-center justify-between gap-1.5"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="mono text-[9px] font-bold bg-emerald-950/40 text-emerald-300 px-2 py-0.5 rounded border border-emerald-500/30 shrink-0">
                  {Number(range.start).toFixed(2)}s – {Number(range.end).toFixed(2)}s
                </span>
                {range.protectedWords && (
                  <span className="text-[11px] font-medium text-white truncate max-w-[200px] sm:max-w-[280px]">
                    &ldquo;{range.protectedWords}&rdquo;
                  </span>
                )}
              </div>
              <span className="mono text-[8.5px] uppercase font-bold text-emerald-400 shrink-0">
                Shielded
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
