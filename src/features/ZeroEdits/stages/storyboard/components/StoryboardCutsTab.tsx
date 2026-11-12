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
        const res = await fetch("/api/pipeline-b/resume", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            runId: pipelineBRunId,
            customApprovedCuts: [],
          }),
        });
        const data = await res.json();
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

      {/* Smart Filter & Batch Bar */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1">
        {/* Category Filter Pills */}
        <div className="flex items-center gap-1 overflow-x-auto scrollbar-none py-0.5">
          <button
            type="button"
            onClick={() => setFilterType("all")}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold transition cursor-pointer ${
              filterType === "all"
                ? "bg-[#D5FF40] text-[#0A0B0E] shadow-2xs font-bold"
                : "bg-[#14161D] text-[#C0C2B8] hover:text-white border border-[#2A2E3D]"
            }`}
          >
            <Layers size={10} />
            <span>All Reductions</span>
            <span className="mono text-[8.5px] px-1 rounded-full bg-[#0A0B0E] text-white">
              {activeCuts.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setFilterType("silence")}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold transition cursor-pointer ${
              filterType === "silence"
                ? "bg-sky-400 text-sky-950 font-bold"
                : "bg-[#14161D] text-[#C0C2B8] hover:text-white border border-[#2A2E3D]"
            }`}
          >
            <Pause size={10} />
            <span>Silences</span>
            <span className="mono text-[8.5px] px-1 rounded-full bg-[#0A0B0E] text-sky-300">
              {silencesCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setFilterType("filler")}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold transition cursor-pointer ${
              filterType === "filler"
                ? "bg-amber-400 text-amber-950 font-bold"
                : "bg-[#14161D] text-[#C0C2B8] hover:text-white border border-[#2A2E3D]"
            }`}
          >
            <FastForward size={10} />
            <span>Fillers</span>
            <span className="mono text-[8.5px] px-1 rounded-full bg-[#0A0B0E] text-amber-300">
              {fillersCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setFilterType("stutter")}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold transition cursor-pointer ${
              filterType === "stutter"
                ? "bg-purple-400 text-purple-950 font-bold"
                : "bg-[#14161D] text-[#C0C2B8] hover:text-white border border-[#2A2E3D]"
            }`}
          >
            <Repeat size={10} />
            <span>Stutters &amp; Retakes</span>
            <span className="mono text-[8.5px] px-1 rounded-full bg-[#0A0B0E] text-purple-300">
              {stuttersCount}
            </span>
          </button>
        </div>

        {/* Quick Batch Restore Speech Option */}
        {activeCuts.length > 0 && (
          <button
            type="button"
            onClick={handleRestoreAllSpeech}
            disabled={isRebuilding}
            title="Restore all cuts and play raw footage"
            className="inline-flex items-center gap-1 text-[10px] mono text-[#9CA3AF] hover:text-emerald-400 transition cursor-pointer"
          >
            <Undo2 size={10} />
            <span>Restore All</span>
          </button>
        )}
      </div>

      {/* Smart, Compact Reductions List */}
      {activeCuts.length === 0 ? (
        <div className="rounded-xl border border-[#2A2E3D] bg-[#14161D] p-4 text-center">
          <CheckCircle2 size={24} className="mx-auto text-[#D5FF40] mb-1.5" />
          <h5 className="font-semibold text-[13px] text-white">100% Speech Integrity Preserved</h5>
          <p className="text-[11px] text-[#C0C2B8] mt-1 max-w-md mx-auto">
            Zee Editorial Director analyzed candidate speech boundaries and preserved all spoken delivery.
          </p>
        </div>
      ) : filteredCutsWithIdx.length === 0 ? (
        <div className="rounded-xl border border-[#2A2E3D] bg-[#14161D] p-3 text-center text-[11px] text-[#A1A1AA]">
          No cuts in this filter category.
        </div>
      ) : (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between px-1 text-[9px] mono font-bold uppercase tracking-widest text-[#9CA3AF]">
            <span>Zee AI Reductions ({filteredCutsWithIdx.length})</span>
            <span>Click &ldquo;Adjust&rdquo; to fine-tune</span>
          </div>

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

      {/* Strategic Editorial Notes */}
      {editPlan?.notes && (
        <div className="rounded-lg border border-[#2A2E3D] bg-[#14161D] p-2.5 text-[11px] text-[#C0C2B8]">
          <div className="flex items-center gap-1.5 font-bold text-white mb-1">
            <Info size={12} className="text-[#D5FF40]" />
            <span>Zee Editorial Strategy &amp; Rhetorical Notes</span>
          </div>
          <p className="leading-relaxed whitespace-pre-wrap">{editPlan.notes}</p>
        </div>
      )}

      {/* Action Bar: Approve Cuts & Generate Reel */}
      {onApproveCuts && (
        <div className="pt-1.5 flex flex-wrap items-center justify-between gap-2 bg-[#14161D] p-2.5 rounded-lg border border-[#2A2E3D] shadow-2xs">
          <div className="text-[10.5px] text-[#C0C2B8]">
            <span className="font-semibold text-white">Human Approval: </span>
            <span>Apply cuts to clean video, motion graphics, and audio mix.</span>
          </div>
          <button
            type="button"
            onClick={onApproveCuts}
            disabled={disabled || isBuilding}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#2A2E3D] bg-[#D5FF40] hover:bg-[#C0EC2B] px-3.5 py-1.5 text-[11px] font-bold text-[#0A0B0E] shadow-[0_4px_16px_rgba(0,0,0,0.5)] transition active:scale-95 disabled:opacity-50 cursor-pointer"
          >
            <Scissors size={12} />
            <span>Apply Cuts &amp; Generate Reel</span>
          </button>
        </div>
      )}
    </div>
  );
}
