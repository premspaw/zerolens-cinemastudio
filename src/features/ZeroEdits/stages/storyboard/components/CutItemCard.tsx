import React from "react";
import { Scissors, Loader2, Undo2, SlidersHorizontal } from "lucide-react";
import { fetchGenerationWithPolling } from "@zeroedits/lib/studio-generators";

interface CutItemCardProps {
  cut: any;
  idx: number;
  isEditingThisCut: boolean;
  setEditingCutIdx: React.Dispatch<React.SetStateAction<number | null>>;
  cutStartInput: string;
  setCutStartInput: React.Dispatch<React.SetStateAction<string>>;
  cutEndInput: string;
  setCutEndInput: React.Dispatch<React.SetStateAction<string>>;
  userCuts: any[];
  setUserCuts: React.Dispatch<React.SetStateAction<any[]>>;
  pipelineBRunId?: string;
  isRebuilding: boolean;
  setIsRebuilding: React.Dispatch<React.SetStateAction<boolean>>;
  onRebuildCuts?: (customCuts: any[], updatedState?: any) => void;
  compactMode?: boolean;
}

export default function CutItemCard({
  cut,
  idx,
  isEditingThisCut,
  setEditingCutIdx,
  cutStartInput,
  setCutStartInput,
  cutEndInput,
  setCutEndInput,
  userCuts,
  setUserCuts,
  pipelineBRunId,
  isRebuilding,
  setIsRebuilding,
  onRebuildCuts,
}: CutItemCardProps) {
  const cutDur = Math.max(0.01, (cut.end || 0) - (cut.start || 0));
  const cutWord = cut.affectedText || cut.cutWord || "";
  const cutType = String(cut.type || "filler").toLowerCase();

  const handleUndoCut = async () => {
    const nextCuts = userCuts.filter((_, i) => i !== idx);
    setUserCuts(nextCuts);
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
              customApprovedCuts: nextCuts,
            }),
          },
          "Zee Editor",
          "/api/pipeline-b/jobs"
        );
        if (data.success) onRebuildCuts?.(nextCuts, data.state);
      } finally {
        setIsRebuilding(false);
      }
    }
  };

  const handleApplyCut = async () => {
    const sVal = parseFloat(cutStartInput);
    const eVal = parseFloat(cutEndInput);
    if (!Number.isFinite(sVal) || !Number.isFinite(eVal) || eVal <= sVal) return;
    const nextCuts = userCuts.map((c, i) =>
      i === idx ? { ...c, start: +sVal.toFixed(2), end: +eVal.toFixed(2) } : c
    );
    setUserCuts(nextCuts);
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
              customApprovedCuts: nextCuts,
            }),
          },
          "Zee Editor",
          "/api/pipeline-b/jobs"
        );
        if (data.success) onRebuildCuts?.(nextCuts, data.state);
      } finally {
        setIsRebuilding(false);
      }
    }
  };

  const badgeConfig = {
    silence: { dot: "bg-[#949EBA]", label: "Pause" },
    stutter: { dot: "bg-amber-400", label: "Stutter" },
    repetition: { dot: "bg-[#FF3B5C]", label: "Retake" },
    filler: { dot: "bg-amber-300", label: "Filler" },
  }[cutType] || { dot: "bg-[#FF3B5C]", label: "Cut" };

  return (
    <div className="px-3 py-2.5 bg-[#12141C] hover:bg-[#161924] transition-colors">
      {/* Row 1: Type, Time Range, Duration Saved + Clear Mobile-Visible Actions */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`size-2 rounded-full shrink-0 ${badgeConfig.dot}`} />
          <span className="text-[12px] font-semibold text-white shrink-0">
            {badgeConfig.label}
          </span>
          <span className="mono text-[10.5px] text-[#9CA3AF] tabular-nums shrink-0">
            {Number(cut.start).toFixed(1)}s–{Number(cut.end).toFixed(1)}s
          </span>
          <span className="mono text-[10px] font-semibold text-[#FF3B5C] tabular-nums shrink-0">
            -{cutDur.toFixed(1)}s
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleUndoCut}
            disabled={isRebuilding}
            title="Restore this segment"
            className="inline-flex items-center gap-1 rounded-md border border-[#2A2E3D] bg-[#0A0B0E] hover:border-[#00FF87]/50 hover:text-[#00FF87] px-2 py-1 text-[10.5px] font-medium text-[#C0C2B8] transition cursor-pointer disabled:opacity-50"
          >
            <Undo2 size={10} />
            <span>Keep</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (isEditingThisCut) {
                setEditingCutIdx(null);
              } else {
                setEditingCutIdx(idx);
                setCutStartInput(String(Number(cut.start).toFixed(2)));
                setCutEndInput(String(Number(cut.end).toFixed(2)));
              }
            }}
            title="Adjust cut timestamps"
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10.5px] font-medium transition cursor-pointer ${
              isEditingThisCut
                ? "border-[#D5FF40]/60 bg-[#D5FF40]/15 text-[#D5FF40] font-semibold"
                : "border-[#2A2E3D] bg-[#0A0B0E] hover:text-white text-[#C0C2B8]"
            }`}
          >
            <SlidersHorizontal size={10} />
            <span>{isEditingThisCut ? "Done" : "Trim"}</span>
          </button>
        </div>
      </div>

      {/* Row 2: Optional Snippet Preview */}
      {cutWord && (
        <p className="mt-1 pl-4 text-[11.5px] text-[#9CA3AF] truncate">
          &ldquo;{cutWord}&rdquo;
        </p>
      )}

      {/* Inline Time Adjuster */}
      {isEditingThisCut && (
        <div className="mt-2.5 rounded-lg border border-[#2A2E3D] bg-[#0A0B0E] p-2.5 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <label className="mono text-[10px] text-[#C0C2B8] flex items-center gap-1.5">
              <span>Start</span>
              <input
                type="number"
                step="0.05"
                value={cutStartInput}
                onChange={(e) => setCutStartInput(e.target.value)}
                className="w-16 rounded-md border border-[#2A2E3D] bg-[#14161D] px-2 py-1 text-[11px] font-semibold text-white tabular-nums focus:border-[#D5FF40] focus:outline-none"
              />
            </label>
            <label className="mono text-[10px] text-[#C0C2B8] flex items-center gap-1.5">
              <span>End</span>
              <input
                type="number"
                step="0.05"
                value={cutEndInput}
                onChange={(e) => setCutEndInput(e.target.value)}
                className="w-16 rounded-md border border-[#2A2E3D] bg-[#14161D] px-2 py-1 text-[11px] font-semibold text-white tabular-nums focus:border-[#D5FF40] focus:outline-none"
              />
            </label>
            <button
              type="button"
              disabled={isRebuilding}
              onClick={handleApplyCut}
              className="inline-flex items-center gap-1 rounded-md bg-[#D5FF40] hover:bg-[#C0EC2B] text-[#0A0B0E] px-2.5 py-1 text-[10.5px] font-bold cursor-pointer disabled:opacity-50"
            >
              {isRebuilding ? <Loader2 size={10} className="animate-spin" /> : <Scissors size={10} />}
              <span>Apply</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
