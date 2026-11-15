import React from "react";
import { Scissors, Loader2, Undo2, SlidersHorizontal, Pause, FastForward, Repeat } from "lucide-react";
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
  compactMode = true,
}: CutItemCardProps) {
  const cutDur = Math.max(0.01, (cut.end || 0) - (cut.start || 0));
  const cutWord = cut.affectedText || cut.cutWord || "Detected Pause / Stutter";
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
    silence: { dot: "bg-sky-400", borderL: "border-l-sky-400/75", text: "text-sky-300", label: "Pause" },
    stutter: { dot: "bg-violet-400", borderL: "border-l-violet-400/75", text: "text-violet-300", label: "Stutter" },
    repetition: { dot: "bg-pink-400", borderL: "border-l-pink-400/75", text: "text-pink-300", label: "Retake" },
    filler: { dot: "bg-amber-400", borderL: "border-l-amber-400/75", text: "text-amber-300", label: "Filler" },
  }[cutType] || { dot: "bg-rose-400", borderL: "border-l-rose-400/75", text: "text-rose-300", label: "Cut" };

  return (
    <div className={`rounded-lg border border-[#2A2E3D]/60 border-l-2 ${badgeConfig.borderL} bg-[#12141A] hover:border-[#2A2E3D] transition px-2.5 py-2 font-['Poppins',sans-serif]`}>
      {/* Sleek Row Header */}
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        {/* Left: Subtle Type Pill + Time Range + Cut Text */}
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#0A0B0E] border border-[#2A2E3D] text-[10px] font-medium ${badgeConfig.text} shrink-0`}>
            <span className={`w-1.5 h-1.5 rounded-full ${badgeConfig.dot}`} />
            <span>{badgeConfig.label}</span>
          </span>

          <span className="mono text-[10px] text-[#9CA3AF] shrink-0">
            {Number(cut.start).toFixed(1)}s–{Number(cut.end).toFixed(1)}s
          </span>

          <span className="text-[11.5px] font-medium text-white/90 truncate max-w-[160px] sm:max-w-[240px]">
            &ldquo;{cutWord}&rdquo;
          </span>
        </div>

        {/* Right: Reduction Savings + Action Buttons */}
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="mono text-[9.5px] font-semibold text-rose-300 bg-rose-500/10 border border-rose-500/25 px-1.5 py-0.5 rounded-full">
            -{cutDur.toFixed(1)}s
          </span>

          {/* Quick Undo / Keep Speech Button */}
          <button
            type="button"
            onClick={handleUndoCut}
            title="Restore this clip (undo cut)"
            className="inline-flex items-center gap-1 rounded-md border border-[#2A2E3D] bg-[#0C0C0E] hover:bg-emerald-500/15 hover:border-emerald-400/40 hover:text-emerald-200 px-2 py-0.5 text-[10px] font-medium text-emerald-300/90 transition cursor-pointer"
          >
            <Undo2 size={10} />
            <span className="hidden sm:inline">Keep</span>
          </button>

          {/* Inline Adjust Scissor Points Button */}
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
            title="Adjust cut start/end points"
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-medium transition cursor-pointer ${
              isEditingThisCut
                ? "bg-sky-500/20 text-sky-200 border-sky-400/50 font-semibold"
                : "border-[#2A2E3D] bg-[#0C0C0E] hover:bg-[#1C1F2B] text-[#C0C2B8] hover:text-white"
            }`}
          >
            <SlidersHorizontal size={10} />
            <span>{isEditingThisCut ? "Done" : "Adjust"}</span>
          </button>
        </div>
      </div>

      {/* Inline Time Adjuster Form (Shown only when user clicks Adjust) */}
      {isEditingThisCut && (
        <div className="mt-2 rounded border border-sky-400/35 bg-[#090A0E] p-2 space-y-1.5 animate-fadeIn">
          <div className="flex items-center justify-between text-[9px] mono font-bold text-sky-300">
            <span>Fine-Tune Cut #{idx + 1}</span>
            <button
              type="button"
              onClick={handleUndoCut}
              className="text-emerald-400 hover:underline cursor-pointer"
            >
              Restore Entire Interval
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="mono text-[9.5px] text-[#C0C2B8] flex items-center gap-1">
              <span>Start:</span>
              <input
                type="number"
                step="0.05"
                value={cutStartInput}
                onChange={(e) => setCutStartInput(e.target.value)}
                className="w-16 rounded border border-[#2A2E3D] bg-[#14161D] px-1.5 py-0.5 text-[10px] font-bold text-white focus:border-[#D5FF40] focus:outline-none"
              />
            </label>
            <label className="mono text-[9.5px] text-[#C0C2B8] flex items-center gap-1">
              <span>End:</span>
              <input
                type="number"
                step="0.05"
                value={cutEndInput}
                onChange={(e) => setCutEndInput(e.target.value)}
                className="w-16 rounded border border-[#2A2E3D] bg-[#14161D] px-1.5 py-0.5 text-[10px] font-bold text-white focus:border-[#D5FF40] focus:outline-none"
              />
            </label>
            <button
              type="button"
              disabled={isRebuilding}
              onClick={handleApplyCut}
              className="inline-flex items-center gap-1 rounded border border-[#2A2E3D] bg-[#D5FF40] hover:bg-[#C0EC2B] text-[#0A0B0E] px-2.5 py-0.5 mono text-[9.5px] font-bold shadow-2xs cursor-pointer disabled:opacity-50"
            >
              {isRebuilding ? <Loader2 size={9} className="animate-spin" /> : <Scissors size={9} />}
              <span>Apply</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
