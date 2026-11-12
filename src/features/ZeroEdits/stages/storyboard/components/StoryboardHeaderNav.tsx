import React from "react";
import { 
  Sparkles, 
  Clock3, 
  Clapperboard, 
  Scissors, 
  ShieldCheck, 
  Film, 
  FileText,
  Coins,
  Cpu
} from "lucide-react";
import Pip from "@zeroedits/components/Pip";
import { StoryboardBeat } from "../storyboardTypes";
import { estimateReelCost, USD_TO_INR, SHORTS_PER_REEL } from "../../../lib/pricing";

interface StoryboardHeaderNavProps {
  unifiedMode?: boolean;
  isPipelineB: boolean;
  isSample: boolean;
  timing?: string;
  beats: StoryboardBeat[];
  concept: string;
  visualStyle: string;
  status?: string;
  isBuilding: boolean;
  isRebuilding: boolean;
  rebuildSuccess: boolean;
  activeBoardTab: "cuts" | "protected" | "transcript" | "scenes";
  setActiveBoardTab: (tab: "cuts" | "protected" | "transcript" | "scenes") => void;
  cuts: any[];
  protectedRanges: any[];
  transcriptSegments: any[];
  captionTexts: Record<number, string>;
  userCuts: any[];
  activeScene?: StoryboardBeat;
  cycling: boolean;
  totalCutDuration: number;
  tokenUsage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
    estimated?: boolean;
  };
  modelUsed?: string;
  engine?: string;
  shortsCharged?: number;
  voiceEnabled?: boolean;
  voiceTracks?: any[];
}

export default function StoryboardHeaderNav({
  unifiedMode,
  isPipelineB,
  isSample,
  timing,
  beats,
  concept,
  visualStyle,
  status,
  isBuilding,
  isRebuilding,
  rebuildSuccess,
  activeBoardTab,
  setActiveBoardTab,
  cuts,
  protectedRanges,
  transcriptSegments,
  captionTexts,
  userCuts,
  activeScene,
  cycling,
  totalCutDuration,
  tokenUsage,
  modelUsed,
  engine,
  shortsCharged,
  voiceEnabled,
  voiceTracks,
}: StoryboardHeaderNavProps) {
  const cost = estimateReelCost({
    tokenUsage,
    modelUsed,
    engine,
    shortsCharged,
    voiceEnabled,
    voiceTracks,
    beats,
  });
  return (
    <>
      {!unifiedMode && (
        <div className="px-3.5 py-3 sm:px-4 sm:py-3.5 font-['Poppins',sans-serif]">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-[rgba(213,255,64,0.15)] bg-[rgba(213,255,64,0.15)] text-[#D5FF40]">
                <Sparkles size={14} aria-hidden="true" />
              </span>
              <div>
                <p className="mono text-[8.5px] font-semibold uppercase tracking-[0.16em] text-[#D5FF40]">
                  {isPipelineB ? "Gemini 4 Argon AI Director" : isSample ? "Sample storyboard" : "Muse Wonder"}
                </p>
                <h3 className="serif text-[18px] leading-tight text-white">
                  {isPipelineB ? "Editorial Cuts & Creative Direction" : "Your story, scene by scene"}
                </h3>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 rounded-full border border-[#2A2E3D] bg-[#14161D] px-2 py-0.5 mono text-[9px] text-[#C0C2B8]">
                <Clock3 size={10} aria-hidden="true" />
                {timing && <span>{timing}</span>}
                {timing && <span aria-hidden="true">·</span>}
                <span>{beats.length} {beats.length === 1 ? "scene" : "scenes"}</span>
              </div>
              <div
                className="flex items-center gap-1 rounded-full border border-[#D5FF40]/30 bg-[#14161D] px-2 py-0.5 mono text-[9px] text-[#D5FF40] font-bold"
                title={`Tokens: ${tokenUsage?.totalTokens ? tokenUsage.totalTokens.toLocaleString() : '8.5k ~'} | Cost: $${cost.totalUsd.toFixed(4)} USD (~₹${cost.totalInr.toFixed(2)})`}
              >
                <Coins size={9} />
                <span>{cost.shorts} Shorts</span>
              </div>
            </div>
          </div>

          {concept && (
            <p className="mt-2.5 whitespace-pre-wrap break-words text-[12.5px] leading-relaxed text-[#C0C2B8]">
              {concept}
            </p>
          )}
          {visualStyle && (
            <div className="mt-2 flex items-start gap-1.5 text-[10.5px] leading-normal text-[#C0C2B8]">
              <Clapperboard size={12} className="mt-0.5 shrink-0 text-[#D5FF40]" aria-hidden="true" />
              <p className="min-w-0 break-words">
                <span className="font-semibold text-[#C0C2B8]">Visual direction · </span>
                {visualStyle}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Primary Pipeline B / Editorial Director Header & View Tabs */}
      {isPipelineB && (
        <div className="border-b border-[#2A2E3D]/20 bg-[#0A0B0E] px-3.5 pt-3 pb-2.5 font-['Poppins',sans-serif]">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
            <div className="flex items-center gap-2.5">
              <div className="shrink-0">
                <Pip
                  mood={
                    status === "error"
                      ? "concerned"
                      : isBuilding || isRebuilding
                      ? "writing"
                      : rebuildSuccess
                      ? "excited"
                    : activeBoardTab === "cuts"
                      ? cuts.length > 0
                        ? "reading"
                        : "happy"
                      : activeBoardTab === "protected"
                      ? "reading"
                      : activeBoardTab === "transcript"
                      ? Object.keys(captionTexts).length > 0 || userCuts.length !== cuts.length
                        ? "writing"
                        : "listening"
                      : activeScene
                      ? cycling
                        ? "idea"
                        : "thinking"
                      : "thinking"
                  }
                  spin={activeBoardTab === "scenes" && cycling && !isBuilding && !isRebuilding}
                  size={36}
                  interactive={true}
                />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="mono text-[9px] font-bold uppercase tracking-wider text-[#D5FF40]">
                    Zee & Gemini 4 Argon
                  </span>
                  <span className="mono text-[8px] bg-[#0F172A] text-[#D5FF40] px-1.5 py-0.2 rounded-full font-semibold border border-[#D5FF40]/30">
                    gemini-4-argon
                  </span>
                </div>
                <h4 className="serif text-[15px] font-medium leading-tight text-white">
                  Argon Editorial Director Decision Board
                </h4>
              </div>
            </div>

            {/* Quick Metrics & Token/Cost Accounting Badge */}
            <div className="flex flex-wrap items-center gap-2">
              {totalCutDuration > 0 && (
                <div className="inline-flex items-center gap-1.5 rounded-full border border-[#2A2E3D] bg-[#14161D] px-2.5 py-1 mono text-[10px] shadow-2xs">
                  <span className="text-[#C0C2B8]">Trimmed:</span>
                  <span className="font-bold text-[#D5FF40]">-{Number(totalCutDuration).toFixed(2)}s</span>
                  <span className="text-[#C0C2B8]">across {cuts.length} cut(s)</span>
                </div>
              )}

              {/* Real-time Token Usage & Shorts Amount Breakdown */}
              <div
                className="inline-flex items-center gap-2 rounded-full border border-[#2A2E3D] bg-[#14161D] px-2.5 py-1 mono text-[10px] shadow-2xs cursor-help"
                title={`Tokens: ${tokenUsage?.promptTokens ? `${tokenUsage.promptTokens.toLocaleString()} in + ${tokenUsage.completionTokens.toLocaleString()} out` : 'Estimated from story length'}\nEstimated Cost: $${cost.totalUsd.toFixed(4)} USD (~₹${cost.totalInr.toFixed(2)} INR)\nShorts: ${cost.shorts} Shorts`}
              >
                <span className="flex items-center gap-1 text-[#C0C2B8]">
                  <Cpu size={11} className="text-[#38BDF8]" />
                  <span className="text-white font-semibold">
                    {tokenUsage?.totalTokens ? tokenUsage.totalTokens.toLocaleString() : "8.5k ~"}
                  </span>
                  <span className="text-[#94A3B8] text-[9px]">tokens</span>
                </span>
                <span className="text-white/20">|</span>
                <span className="flex items-center gap-1 text-[#D5FF40] font-bold">
                  <Coins size={11} className="text-[#D5FF40]" />
                  <span>{cost.shorts} Shorts</span>
                  <span className="text-[8.5px] font-normal text-white/50">
                    (≈₹{cost.totalInr > 0 ? cost.totalInr.toFixed(1) : (cost.shorts * 1).toFixed(1)})
                  </span>
                </span>
              </div>
            </div>
          </div>

          {/* Sub-Navigation Tabs */}
          <div className="flex items-center gap-1.5 pt-1 overflow-x-auto scrollbar-none">
            <button
              type="button"
              onClick={() => setActiveBoardTab("cuts")}
              className={`rounded-lg px-2.5 py-1 inline-flex items-center gap-1.5 text-[11px] font-bold transition cursor-pointer ${
                activeBoardTab === "cuts"
                  ? "bg-[#D5FF40] text-[#0A0B0E] shadow-2xs font-bold"
                  : "bg-[#14161D] text-[#C0C2B8] hover:text-white border border-[#2A2E3D]"
              }`}
            >
              <Scissors size={12} className={activeBoardTab === "cuts" ? "text-[#0A0B0E]" : "text-[#D5FF40]"} />
              <span>Approved Cuts</span>
              <span
                className={`mono text-[9px] px-1.5 py-0.2 rounded-full font-bold ${
                  activeBoardTab === "cuts" ? "bg-[#0A0B0E] text-white" : "bg-[#0A0B0E] text-[#D5FF40]"
                }`}
              >
                {cuts.length}
              </span>
            </button>

            {(isPipelineB || protectedRanges.length > 0) && (
              <button
                type="button"
                onClick={() => setActiveBoardTab("protected")}
                className={`rounded-lg px-2.5 py-1 inline-flex items-center gap-1.5 text-[11px] font-bold transition cursor-pointer ${
                  activeBoardTab === "protected"
                    ? "bg-[#D5FF40] text-[#0A0B0E] shadow-2xs font-bold"
                    : "bg-[#14161D] text-[#C0C2B8] hover:text-white border border-[#2A2E3D]"
                }`}
              >
                <ShieldCheck
                  size={12}
                  className={activeBoardTab === "protected" ? "text-[#0A0B0E]" : "text-[#D5FF40]"}
                />
                <span>Protected Speech</span>
                <span
                  className={`mono text-[9px] px-1.5 py-0.2 rounded-full font-bold ${
                    activeBoardTab === "protected"
                      ? "bg-[#0A0B0E] text-white"
                      : "bg-[#0A0B0E] text-[#D5FF40]"
                  }`}
                >
                  {protectedRanges.length}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveBoardTab("scenes")}
              className={`rounded-lg px-2.5 py-1 inline-flex items-center gap-1.5 text-[11px] font-bold transition cursor-pointer ${
                activeBoardTab === "scenes"
                  ? "bg-[#D5FF40] text-[#0A0B0E] shadow-2xs font-bold"
                  : "bg-[#14161D] text-[#C0C2B8] hover:text-white border border-[#2A2E3D]"
              }`}
            >
              <Film size={12} className={activeBoardTab === "scenes" ? "text-[#0A0B0E]" : "text-[#D5FF40]"} />
              <span>Visual Scenes</span>
              <span
                className={`mono text-[9px] px-1.5 py-0.2 rounded-full font-bold ${
                  activeBoardTab === "scenes"
                    ? "bg-[#0A0B0E] text-white"
                    : "bg-[#0A0B0E] text-[#D5FF40]"
                }`}
              >
                {beats.length}
              </span>
            </button>

            {(isPipelineB || transcriptSegments.length > 0) && (
              <button
                type="button"
                onClick={() => setActiveBoardTab("transcript")}
                className={`rounded-lg px-2.5 py-1 inline-flex items-center gap-1.5 text-[11px] font-bold transition cursor-pointer ${
                  activeBoardTab === "transcript"
                    ? "bg-[#D5FF40] text-[#0A0B0E] shadow-2xs font-bold"
                    : "bg-[#14161D] text-[#C0C2B8] hover:text-white border border-[#2A2E3D]"
                }`}
              >
                <FileText size={12} className={activeBoardTab === "transcript" ? "text-[#0A0B0E]" : "text-[#D5FF40]"} />
                <span>Transcript Editor</span>
                <span
                  className={`mono text-[9px] px-1.5 py-0.2 rounded-full font-bold ${
                    activeBoardTab === "transcript"
                      ? "bg-[#0A0B0E] text-white"
                      : "bg-[#0A0B0E] text-[#D5FF40]"
                  }`}
                >
                  {transcriptSegments.flatMap((s: any) => s.words || []).length}
                </span>
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}

