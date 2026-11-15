import React, { useState, useMemo } from "react";
import { 
  CheckCircle2, 
  Scissors, 
  Info,
  Layers,
  Pause,
  FastForward,
  Repeat,
  Undo2
} from "lucide-react";
import CutsSummaryStats from "./CutsSummaryStats";
import CutItemCard from "./CutItemCard";
import { Icon3DShield } from "../../../components/SketchDirectorIcons";
import { fetchGenerationWithPolling } from "@zeroedits/lib/studio-generators";

interface StoryboardCutsTabProps {
  editPlan?: any;
  timing?: string;
  totalCutDuration: number;
  cuts: any[];
  protectedRanges: any[];
  userCuts: any[];
  setUserCuts: React.Dispatch<React.SetStateAction<any[]>>;
  editingCutIdx: number | null;
  setEditingCutIdx: React.Dispatch<React.SetStateAction<number | null>>;
  cutStartInput: string;
  setCutStartInput: React.Dispatch<React.SetStateAction<string>>;
  cutEndInput: string;
  setCutEndInput: React.Dispatch<React.SetStateAction<string>>;
  pipelineBRunId?: string;
  isRebuilding: boolean;
  setIsRebuilding: React.Dispatch<React.SetStateAction<boolean>>;
  onRebuildCuts?: (customCuts: any[], updatedState?: any) => void;
  onApproveCuts?: () => void;
  disabled?: boolean;
  isBuilding: boolean;
}

export default function StoryboardCutsTab({
  editPlan,
  timing,
  totalCutDuration,
  cuts,
  protectedRanges,
  userCuts,
  setUserCuts,
  editingCutIdx,
  setEditingCutIdx,
  cutStartInput,
  setCutStartInput,
  cutEndInput,
  setCutEndInput,
  pipelineBRunId,
  isRebuilding,
  setIsRebuilding,
  onRebuildCuts,
  onApproveCuts,
  disabled,
  isBuilding,
}: StoryboardCutsTabProps) {
  const [filterType, setFilterType] = useState<"all" | "silence" | "filler" | "stutter">("all");
  const activeCuts = userCuts || cuts || [];

  // Grouping metrics for quick filter tabs
  const { silencesCount, fillersCount, stuttersCount } = useMemo(() => {
    let s = 0, f = 0, st = 0;
    activeCuts.forEach((c: any) => {
      const t = String(c.type || "").toLowerCase();
      if (t === "silence") s++;
      else if (t === "stutter" || t === "repetition") st++;
      else f++;
    });
    return { silencesCount: s, fillersCount: f, stuttersCount: st };
  }, [activeCuts]);

  // Filtered cuts list
  const filteredCutsWithIdx = useMemo(() => {
    return activeCuts
      .map((cut: any, idx: number) => ({ cut, idx }))
      .filter(({ cut }: any) => {
        if (filterType === "all") return true;
        const t = String(cut.type || "").toLowerCase();
        if (filterType === "silence") return t === "silence";
        if (filterType === "filler") return t === "filler";
        if (filterType === "stutter") return t === "stutter" || t === "repetition";
        return true;
      });
  }, [activeCuts, filterType]);

  const handleRestoreAllSpeech = async () => {
    setUserCuts([]);
    setEditingCutIdx(null);
    if (pipelineBRunId) {
      setIsRebuilding(true);
      try {
        const data = await fetchGenerationWithPolling(
          "/api/pipeline-b/resume",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              runId: pipelineBRunId,
              customApprovedCuts: [],
            }),
          },
          "Zee Editor",
          "/api/pipeline-b/jobs"
        );
        if (data.success) onRebuildCuts?.([], data.state);
      } finally {
        setIsRebuilding(false);
      }
    }
  };

  return (
    <div className="p-3 sm:p-3.5 space-y-2.5 bg-[#0A0B0E] font-['Poppins',sans-serif]">
      {/* Executive Stats Card */}
      <CutsSummaryStats
        editPlan={editPlan}
        timing={timing}
        totalCutDuration={totalCutDuration}
        cutsCount={activeCuts.length}
        protectedRangesCount={protectedRanges.length}
      />

      {/* Smart Filter & Batch Bar — semantic color-coded pills */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 pt-0.5">
        <div className="flex items-center gap-1 overflow-x-auto scrollbar-none py-0.5">
          {[
            { id: "all" as const, label: "All", count: activeCuts.length, Icon: Layers, activeCls: "bg-rose-500/20 text-rose-200 border-rose-400/50", badgeCls: "bg-rose-500/30 text-rose-100" },
            { id: "silence" as const, label: "Pauses", count: silencesCount, Icon: Pause, activeCls: "bg-sky-500/20 text-sky-200 border-sky-400/50", badgeCls: "bg-sky-500/30 text-sky-100" },
            { id: "filler" as const, label: "Fillers", count: fillersCount, Icon: FastForward, activeCls: "bg-amber-500/20 text-amber-200 border-amber-400/50", badgeCls: "bg-amber-500/30 text-amber-100" },
            { id: "stutter" as const, label: "Retakes", count: stuttersCount, Icon: Repeat, activeCls: "bg-violet-500/20 text-violet-200 border-violet-400/50", badgeCls: "bg-violet-500/30 text-violet-100" },
          ].map(({ id, label, count, Icon, activeCls, badgeCls }) => {
            const active = filterType === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setFilterType(id)}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold transition cursor-pointer shrink-0 border ${
                  active
                    ? activeCls
                    : "bg-[#14161D] text-[#C0C2B8] hover:text-white border-[#2A2E3D]"
                }`}
              >
                <Icon size={10} />
                <span>{label}</span>
                <span
                  className={`mono text-[8.5px] px-1 rounded-full ${
                    active ? `${badgeCls} font-bold` : "bg-[#0A0B0E] text-[#9CA3AF]"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Quick Batch Restore Speech Option */}
        {activeCuts.length > 0 && (
          <button
            type="button"
            onClick={handleRestoreAllSpeech}
            disabled={isRebuilding}
            title="Restore all cuts and keep original footage"
            className="inline-flex items-center gap-1 text-[10px] text-emerald-300/80 hover:text-emerald-200 transition cursor-pointer"
          >
            <Undo2 size={10} />
            <span>Restore all</span>
          </button>
        )}
      </div>

      {/* Compact Reductions List */}
      {activeCuts.length === 0 ? (
        <div className="rounded-xl border border-emerald-500/25 bg-[#14161D] p-4 text-center">
          <Icon3DShield className="size-6 mx-auto mb-1.5" />
          <h5 className="font-semibold text-[12.5px] text-white">No cuts applied</h5>
          <p className="text-[11px] text-[#9CA3AF] mt-1 max-w-md mx-auto">
            All spoken lines and pauses are kept intact.
          </p>
        </div>
      ) : filteredCutsWithIdx.length === 0 ? (
        <div className="rounded-xl border border-[#2A2E3D] bg-[#14161D] p-3 text-center text-[11px] text-[#9CA3AF]">
          No cuts in this filter.
        </div>
      ) : (
        <div className="space-y-1.5">
          {filteredCutsWithIdx.map(({ cut, idx }: any) => (
            <CutItemCard
              key={cut.id || idx}
              cut={cut}
              idx={idx}
              isEditingThisCut={editingCutIdx === idx}
              setEditingCutIdx={setEditingCutIdx}
              cutStartInput={cutStartInput}
              setCutStartInput={setCutStartInput}
              cutEndInput={cutEndInput}
              setCutEndInput={setCutEndInput}
              userCuts={activeCuts}
              setUserCuts={setUserCuts}
              pipelineBRunId={pipelineBRunId}
              isRebuilding={isRebuilding}
              setIsRebuilding={setIsRebuilding}
              onRebuildCuts={onRebuildCuts}
              compactMode={true}
            />
          ))}
        </div>
      )}

      {/* Optional Editor Notes — collapsed by default so it doesn't clutter */}
      {editPlan?.notes && (
        <details className="rounded-lg border border-[#2A2E3D] bg-[#14161D] text-[11px] text-[#C0C2B8]">
          <summary className="flex cursor-pointer list-none items-center justify-between px-3 py-2 font-semibold text-white hover:bg-[#1A1D27] rounded-lg transition">
            <span className="inline-flex items-center gap-1.5">
              <Info size={12} className="text-[#D5FF40]" />
              <span>Editor notes</span>
            </span>
            <span className="mono text-[9px] text-[#9CA3AF]">View</span>
          </summary>
          <p className="px-3 pb-2.5 leading-relaxed whitespace-pre-wrap text-[#9CA3AF]">
            {editPlan.notes}
          </p>
        </details>
      )}
    </div>
  );
}
