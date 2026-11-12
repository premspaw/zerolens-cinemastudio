import React from "react";
import { Scissors, Loader2, Undo2, SlidersHorizontal, Pause, FastForward, Repeat } from "lucide-react";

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
        const res = await fetch("/api/pipeline-b/resume", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            runId: pipelineBRunId,
            customApprovedCuts: nextCuts,
          }),
        });
        const data = await res.json();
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
        const res = await fetch("/api/pipeline-b/resume", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            runId: pipelineBRunId,
            customApprovedCuts: nextCuts,
          }),
        });
        const data = await res.json();
        if (data.success) onRebuildCuts?.(nextCuts, data.state);
      } finally {
        setIsRebuilding(false);
      }
    }
  };

  // Visual styling mapped to cut classification
  const badgeConfig = {
    silence: {
      bg: "bg-sky-950/40",
      text: "text-sky-300",
      border: "border-sky-500/30",
      icon: <Pause size={10} className="text-sky-300" />,
      label: "SILENCE",
    },
    stutter: {
      bg: "bg-purple-950/40",
      text: "text-purple-300",
      border: "border-purple-500/30",
      icon: <Repeat size={10} className="text-purple-300" />,
      label: "STUTTER",
    },
    repetition: {
      bg: "bg-pink-950/40",
      text: "text-pink-300",
      border: "border-pink-500/30",
      icon: <Repeat size={10} className="text-pink-300" />,
      label: "RETAKE",
    },
    filler: {
      bg: "bg-amber-950/40",
      text: "text-amber-300",
      border: "border-amber-500/30",
      icon: <FastForward size={10} className="text-amber-300" />,
      label: "FILLER",
    },
  }[cutType] || {
    bg: "bg-rose-950/40",
    text: "text-rose-300",
    border: "border-rose-500/30",
    icon: <Scissors size={10} className="text-rose-300" />,
    label: "CUT",
  };

  return (
    <div className="rounded-lg border border-[#2A2E3D]/50 bg-[#12141A] hover:border-[#D5FF40]/30 transition p-2.5 font-['Poppins',sans-serif]">
      {/* Sleek Row Header */}
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        {/* Left: Type Badge + Time Range + Cut Clip Tag */}
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          <span
            className={`mono text-[8.5px] font-bold uppercase inline-flex items-center gap-1 px-1.5 py-0.5 rounded border ${badgeConfig.bg} ${badgeConfig.text} ${badgeConfig.border}`}
          >
            {badgeConfig.icon}
            <span>{badgeConfig.label}</span>
          </span>

          <span className="mono text-[9.5px] font-bold text-[#E2E8F0] bg-[#0A0B0E] border border-[#2A2E3D] px-2 py-0.5 rounded">
            {Number(cut.start).toFixed(2)}s – {Number(cut.end).toFixed(2)}s
          </span>

          <span className="text-[11px] font-medium text-white/90 truncate max-w-[160px] sm:max-w-[220px]">
            &ldquo;{cutWord}&rdquo;
          </span>
        </div>

        {/* Right: Reduction Savings + Action Buttons */}
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="mono text-[10.5px] font-extrabold text-[#D5FF40]">
            -{cutDur.toFixed(2)}s
          </span>

          {/* Quick Undo / Keep Speech Button */}
          <button
            type="button"
            onClick={handleUndoCut}
            title="Restore this clip (undo cut)"
            className="inline-flex items-center gap-1 rounded border border-[#2A2E3D] bg-[#0C0C0E] hover:bg-emerald-950/60 hover:text-emerald-300 hover:border-emerald-500/40 px-2 py-0.5 mono text-[9px] font-bold text-[#C0C2B8] transition cursor-pointer"
          >
            <Undo2 size={9} />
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
            className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 mono text-[9px] font-bold transition cursor-pointer ${
              isEditingThisCut
                ? "bg-[#D5FF40] text-[#0A0B0E] border-[#D5FF40]"
                : "border-[#2A2E3D] bg-[#0C0C0E] hover:bg-[#1E222D] text-white"
            }`}
          >
            <SlidersHorizontal size={9} />
            <span>{isEditingThisCut ? "Done" : "Adjust"}</span>
          </button>
        </div>
      </div>

      {/* Smart, Compact Single-Line Rationale (No verbose repeated Pip box) */}
      {cut.reason && (
        <p className="mt-1 text-[10px] text-[#9CA3AF] flex items-center gap-1 truncate pl-0.5">
          <span className="text-[#D5FF40]/70 font-mono">↳</span>
          <span className="truncate">{cut.reason}</span>
        </p>
      )}

      {/* Inline Time Adjuster Form (Shown only when user clicks Adjust) */}
      {isEditingThisCut && (
        <div className="mt-2 rounded border border-[#D5FF40]/40 bg-[#090A0E] p-2 space-y-1.5 animate-fadeIn">
          <div className="flex items-center justify-between text-[9px] mono font-bold text-[#D5FF40]">
            <span>Fine-Tune Reduction #{idx + 1}</span>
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
