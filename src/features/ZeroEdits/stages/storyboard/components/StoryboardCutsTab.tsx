import React, { useState, useMemo } from "react";
import { Info, CheckCircle2 } from "lucide-react";
import CutsSummaryStats from "./CutsSummaryStats";
import CutItemCard from "./CutItemCard";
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
}: StoryboardCutsTabProps) {
  const [filterType, setFilterType] = useState<"all" | "silence" | "filler" | "stutter">("all");
  const activeCuts = userCuts || cuts || [];

  const { silencesCount, fillersCount, stuttersCount } = useMemo(() => {
    let s = 0,
      f = 0,
      st = 0;
    activeCuts.forEach((c: any) => {
      const t = String(c.type || "").toLowerCase();
      if (t === "silence") s++;
      else if (t === "stutter" || t === "repetition") st++;
      else f++;
    });
    return { silencesCount: s, fillersCount: f, stuttersCount: st };
  }, [activeCuts]);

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

  const filters = [
    { id: "all" as const, label: "All", count: activeCuts.length },
    { id: "silence" as const, label: "Pauses", count: silencesCount },
    { id: "filler" as const, label: "Fillers", count: fillersCount },
    { id: "stutter" as const, label: "Retakes", count: stuttersCount },
  ];

  return (
    <div className="p-2.5 sm:p-3 space-y-2.5 bg-[#0A0B0E]">
      {/* Slim 1-Line Summary Bar */}
      <CutsSummaryStats
        editPlan={editPlan}
        timing={timing}
        totalCutDuration={totalCutDuration}
        cutsCount={activeCuts.length}
        protectedRangesCount={protectedRanges.length}
        onRestoreAll={handleRestoreAllSpeech}
        isRebuilding={isRebuilding}
      />

      {/* Restrained Filter Strip */}
      {activeCuts.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
          {filters.map(({ id, label, count }) => {
            const active = filterType === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setFilterType(id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition cursor-pointer shrink-0 border ${
                  active
                    ? "border-[#D5FF40]/50 bg-[#1E2332] text-white font-semibold"
                    : "border-[#242938] bg-[#12141C] text-[#9CA3AF] hover:text-white"
                }`}
              >
                <span>{label}</span>
                <span
                  className={`mono text-[9.5px] tabular-nums ${
                    active ? "text-[#D5FF40] font-bold" : "text-[#7E828E]"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Cuts List */}
      {activeCuts.length === 0 ? (
        <div className="rounded-xl border border-[#242938] bg-[#12141C] px-3 py-4 text-center">
          <CheckCircle2 size={18} className="mx-auto mb-1.5 text-[#00FF87]" />
          <p className="text-[12.5px] font-semibold text-white">No cuts applied</p>
          <p className="text-[11px] text-[#9CA3AF] mt-0.5">
            All spoken lines and pauses are kept intact.
          </p>
        </div>
      ) : filteredCutsWithIdx.length === 0 ? (
        <div className="rounded-xl border border-[#242938] bg-[#12141C] p-3 text-center text-[11.5px] text-[#9CA3AF]">
          No cuts in this filter.
        </div>
      ) : (
        <div className="divide-y divide-[#222736]/80 rounded-xl border border-[#242938] bg-[#12141C] overflow-hidden">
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

      {/* Optional Editor Notes — collapsed by default */}
      {editPlan?.notes && (
        <details className="rounded-xl border border-[#242938] bg-[#12141C] text-[11px] text-[#C0C2B8]">
          <summary className="flex cursor-pointer list-none items-center justify-between px-3 py-2 font-medium text-[#C0C2B8] hover:text-white transition">
            <span className="inline-flex items-center gap-1.5">
              <Info size={12} className="text-[#D5FF40]" />
              <span>Editor Notes</span>
            </span>
            <span className="mono text-[9.5px] text-[#7E828E]">View</span>
          </summary>
          <p className="px-3 pb-2.5 leading-relaxed whitespace-pre-wrap text-[#9CA3AF]">
            {editPlan.notes}
          </p>
        </details>
      )}
    </div>
  );
}
