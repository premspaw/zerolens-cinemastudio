import React from "react";
import { Brain, Sparkles, Loader2 } from "lucide-react";
import { ScriptDraft } from "../types";

interface ScriptEditorHeaderProps {
  storyMode: "memory" | "direct";
  activeMemory: any;
  activeDraft: ScriptDraft | null;
  standaloneStory: string;
  loadingScript: boolean;
  chatLoading: boolean;
  onGenerateScript: () => void;
  onOpenTrainPanel?: () => void;
  trainingCount?: number;
  memoryRailOpen?: boolean;
  inspirationRailOpen?: boolean;
  onOpenMemoryRail?: () => void;
  onOpenInspirationRail?: () => void;
}

export default function ScriptEditorHeader({
  storyMode,
  activeMemory,
  activeDraft,
  loadingScript,
  chatLoading,
  onGenerateScript,
  onOpenTrainPanel,
  trainingCount = 0,
  memoryRailOpen = true,
  inspirationRailOpen = true,
  onOpenMemoryRail,
  onOpenInspirationRail,
}: ScriptEditorHeaderProps) {
  const isButtonDisabled =
    loadingScript ||
    chatLoading ||
    (storyMode === "memory" && !activeMemory);

  return (
    <div className="relative flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#2A2E3D] pb-2.5 font-['Poppins',sans-serif]">
      <div className="min-w-0">
        <div className="mb-0.5 flex items-center gap-1.5 text-[8.5px] font-black uppercase tracking-[.14em] text-[#D5FF40]">
          <span
            className="h-1.5 w-1.5 rounded-full bg-[#00FF87]"
            style={{ boxShadow: "0 0 8px #00FF87" }}
          />
          <span>
            {storyMode === "direct"
              ? "Spoken Story · Shaped by Z"
              : `${activeMemory?.category || "Story"} · Tell Your Story`}
          </span>
        </div>
        <h2 className="truncate text-[17px] font-bold leading-tight text-white sm:text-[19px]">
          {activeDraft?.title ||
            (storyMode === "direct"
              ? "Your story, in your words"
              : activeMemory?.title || "Your life, in your voice. Tell your story.")}
        </h2>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-1.5">
        {!memoryRailOpen && onOpenMemoryRail && (
          <button
            type="button"
            onClick={onOpenMemoryRail}
            className="rounded-full border border-[#2E3446] bg-[#1A1D28] px-2.5 py-1 font-mono text-[8.5px] font-bold uppercase text-[#FFFFFF] hover:border-[#D5FF40] hover:text-[#D5FF40] transition cursor-pointer"
          >
            + Memories
          </button>
        )}
        {!inspirationRailOpen && onOpenInspirationRail && (
          <button
            type="button"
            onClick={onOpenInspirationRail}
            className="rounded-full border border-[#2E3446] bg-[#1A1D28] px-2.5 py-1 font-mono text-[8.5px] font-bold uppercase text-[#FFFFFF] hover:border-[#00FF87] hover:text-[#00FF87] transition cursor-pointer"
          >
            + Formats
          </button>
        )}
        {onOpenTrainPanel && (
          <button
            type="button"
            onClick={onOpenTrainPanel}
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#2E3446] bg-[#1A1D28] px-3 text-[10px] font-bold text-[#FFFFFF] transition hover:border-[#D5FF40] hover:text-[#D5FF40] active:scale-95 cursor-pointer"
          >
            <Brain size={12} className="text-[#00FF87]" />
            <span>Train Agent</span>
            <span className="rounded-full bg-[#D5FF40] px-1.5 py-0.5 font-mono text-[9px] font-bold leading-none text-[#0A0B0E]">
              {trainingCount}
            </span>
          </button>
        )}
        <button
          type="button"
          onClick={onGenerateScript}
          disabled={isButtonDisabled}
          className="inline-flex h-8 items-center gap-1.5 rounded-full border-2 border-[#2A2E3D] bg-[#D5FF40] px-4 text-[10.5px] font-black text-[#0A0B0E] shadow-[0_4px_16px_rgba(0,0,0,0.5)] transition hover:bg-[#C0EC2B] active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
        >
          {loadingScript ? (
            <Loader2 size={12} className="animate-spin text-[#0A0B0E]" />
          ) : (
            <Sparkles size={12} />
          )}
          <span>{loadingScript ? "Writing..." : activeDraft ? "Rewrite" : "Write Script"}</span>
        </button>
      </div>
    </div>
  );
}
