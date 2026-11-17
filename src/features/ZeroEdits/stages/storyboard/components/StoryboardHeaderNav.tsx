import React from "react";
import Pip from "@zeroedits/components/Pip";
import { StoryboardBeat } from "../storyboardTypes";
import { estimateReelCost } from "../../../lib/pricing";
import {
  Icon3DSparkles,
  Icon3DClock,
  Icon3DClapper,
  Icon3DScissors,
  Icon3DShield,
  Icon3DLayers,
  Icon3DScript,
  Icon3DCoins,
  Icon3DZee,
  Icon3DSoundWave,
} from "../../../components/SketchDirectorIcons";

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
  activeBoardTab: "cuts" | "protected" | "transcript" | "scenes" | "sfx";
  setActiveBoardTab: (tab: "cuts" | "protected" | "transcript" | "scenes" | "sfx") => void;
  soundEffectsTrack?: { url?: string; count?: number; cues?: any[] };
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
  soundEffectsTrack,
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
            <div className="flex items-center gap-2.5">
              <span
                className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl border ${
                  isPipelineB
                    ? "border-emerald-400/25 bg-emerald-500/10"
                    : "border-sky-400/25 bg-sky-500/10"
                }`}
              >
                {isPipelineB ? (
                  <Icon3DZee className="size-4.5" />
                ) : (
                  <Icon3DSparkles className="size-4.5" />
                )}
              </span>
              <div>
                <p
                  className={`mono text-[9px] font-semibold uppercase tracking-[0.16em] ${
                    isPipelineB ? "text-emerald-300" : "text-sky-300"
                  }`}
                >
                  {isPipelineB ? "Z-Editor · Argon AI" : isSample ? "Sample Storyboard" : "Animator · Muse Wonder"}
                </p>
                <h3 className="serif text-[18px] leading-tight text-white">
                  {isPipelineB ? "Editorial Cuts & Visual Plan" : "Your story, scene by scene"}
                </h3>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <div className="flex items-center gap-1.5 rounded-full border border-[#2A2E3D] bg-[#14161D] px-2.5 py-0.5 mono text-[9.5px] text-[#C0C2B8]">
                <Icon3DClock className="size-3.5 shrink-0" />
                {timing && <span>{timing}</span>}
                {timing && <span aria-hidden="true">·</span>}
                <span>{beats.length} {beats.length === 1 ? "scene" : "scenes"}</span>
              </div>
              {Boolean(tokenUsage?.totalTokens) && (
                <div className="flex items-center gap-1.5 rounded-full border border-[#2A2E3D] bg-[#14161D] px-2.5 py-0.5 mono text-[9.5px] text-white font-semibold">
                  <span>{tokenUsage!.totalTokens.toLocaleString()} tok</span>
                  <span className="text-[#C0C2B8]">·</span>
                  <span className="text-emerald-300">₹{cost.totalInr.toFixed(2)}</span>
                </div>
              )}
              <div
                className="flex items-center gap-1 rounded-full border border-amber-400/30 bg-amber-500/10 px-2.5 py-0.5 mono text-[9.5px] text-amber-300 font-bold"
                title={`Tokens: ${tokenUsage?.totalTokens ? tokenUsage.totalTokens.toLocaleString() : '8.5k ~'} | Cost: $${cost.totalUsd.toFixed(4)} USD (~₹${cost.totalInr.toFixed(2)})`}
              >
                <Icon3DCoins className="size-3.5 shrink-0" />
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
            <div className="mt-2 flex items-start gap-2 rounded-lg border border-sky-400/20 bg-sky-500/5 px-2.5 py-1.5 text-[10.5px] leading-normal text-[#C0C2B8]">
              <Icon3DClapper className="size-3.5 mt-0.5 shrink-0" />
              <p className="min-w-0 break-words">
                <span className="font-semibold text-sky-300">Visual direction · </span>
                {visualStyle}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Animator (Pipeline A) Sub-Navigation: Scenes | SFX */}
      {!isPipelineB && (
        <div className="border-b border-[#2A2E3D]/50 bg-[#0A0B0E] px-3.5 pb-2 pt-1 font-['Poppins',sans-serif] flex items-center gap-1.5 overflow-x-auto scrollbar-none">
          <button
            type="button"
            onClick={() => setActiveBoardTab("scenes")}
            className={`rounded-full px-2.5 py-1 inline-flex items-center gap-1.5 text-[11px] font-semibold transition cursor-pointer shrink-0 border ${
              activeBoardTab === "scenes"
                ? "border-sky-400/50 bg-sky-500/20 text-sky-200 shadow-[0_2px_10px_rgba(56,189,248,0.18)]"
                : "bg-[#14161D] text-[#C0C2B8] hover:text-white border-[#2A2E3D]"
            }`}
          >
            <Icon3DLayers className="size-3.5" />
            <span>Scenes</span>
            <span
              className={`mono text-[9px] px-1.5 rounded-full ${
                activeBoardTab === "scenes"
                  ? "bg-sky-500/30 text-sky-100 font-bold"
                  : "bg-[#0A0B0E] text-[#9CA3AF]"
              }`}
            >
              {beats.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveBoardTab("sfx")}
            className={`rounded-full px-2.5 py-1 inline-flex items-center gap-1.5 text-[11px] font-semibold transition cursor-pointer shrink-0 border ${
              activeBoardTab === "sfx"
                ? "border-teal-400/50 bg-teal-500/20 text-teal-200 shadow-[0_2px_10px_rgba(45,212,191,0.18)]"
                : "bg-[#14161D] text-[#C0C2B8] hover:text-white border-[#2A2E3D]"
            }`}
          >
            <Icon3DSoundWave className="size-3.5" />
            <span>Sound Effects</span>
            {soundEffectsTrack?.url && (
              <span
                className={`mono text-[9px] px-1.5 rounded-full ${
                  activeBoardTab === "sfx"
                    ? "bg-teal-500/30 text-teal-100 font-bold"
                    : "bg-[#0A0B0E] text-teal-300"
                }`}
              >
                {soundEffectsTrack.count || "Ready"}
              </span>
            )}
          </button>
        </div>
      )}

      {/* Primary Pipeline B / Z-Editor Header & View Tabs */}
      {isPipelineB && (
        <div className="border-b border-[#2A2E3D]/50 bg-[#0A0B0E] px-3.5 pt-2.5 pb-2 font-['Poppins',sans-serif]">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
            <div className="flex items-center gap-2">
              {!unifiedMode && (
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
                    size={30}
                    interactive={true}
                  />
                </div>
              )}
              <div className="flex items-center gap-2 flex-wrap">
                <h4 className="text-[12.5px] font-semibold leading-tight text-white">
                  Edit Breakdown
                </h4>
                {totalCutDuration > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 mono text-[9.5px] font-semibold text-rose-300">
                    -{Number(totalCutDuration).toFixed(1)}s cut ({cuts.length})
                  </span>
                )}
                {protectedRanges.length > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 mono text-[9.5px] font-semibold text-emerald-300">
                    {protectedRanges.length} kept
                  </span>
                )}
              </div>
            </div>

            {!unifiedMode && (
              <div className="flex flex-wrap items-center gap-1.5">
                {Boolean(tokenUsage?.totalTokens) && (
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-[#2A2E3D] bg-[#14161D] px-2.5 py-0.5 mono text-[9.5px] text-white font-semibold">
                    <span>{tokenUsage!.totalTokens.toLocaleString()} tok</span>
                    <span className="text-[#C0C2B8]">·</span>
                    <span className="text-emerald-300">₹{cost.totalInr.toFixed(2)}</span>
                  </div>
                )}
                <div
                  className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-500/10 px-2.5 py-0.5 mono text-[9.5px] text-amber-300 font-semibold"
                  title={`Tokens: ${tokenUsage?.totalTokens ? tokenUsage.totalTokens.toLocaleString() : "Estimated"} | Cost: $${cost.totalUsd.toFixed(4)} USD (~₹${cost.totalInr.toFixed(2)})`}
                >
                  <Icon3DCoins className="size-3.5" />
                  <span>{cost.shorts} Shorts</span>
                </div>
              </div>
            )}
          </div>

          {/* Color-Coded Semantic Sub-Navigation Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
            <button
              type="button"
              onClick={() => setActiveBoardTab("cuts")}
              className={`rounded-full px-2.5 py-1 inline-flex items-center gap-1.5 text-[11px] font-semibold transition cursor-pointer shrink-0 border ${
                activeBoardTab === "cuts"
                  ? "border-rose-400/50 bg-rose-500/20 text-rose-200 shadow-[0_2px_10px_rgba(244,63,94,0.18)]"
                  : "bg-[#14161D] text-[#C0C2B8] hover:text-white border-[#2A2E3D]"
              }`}
            >
              <Icon3DScissors className="size-3.5" />
              <span>Cuts</span>
              <span
                className={`mono text-[9px] px-1.5 rounded-full ${
                  activeBoardTab === "cuts"
                    ? "bg-rose-500/30 text-rose-100 font-bold"
                    : "bg-[#0A0B0E] text-[#9CA3AF]"
                }`}
              >
                {cuts.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveBoardTab("scenes")}
              className={`rounded-full px-2.5 py-1 inline-flex items-center gap-1.5 text-[11px] font-semibold transition cursor-pointer shrink-0 border ${
                activeBoardTab === "scenes"
                  ? "border-violet-400/50 bg-violet-500/20 text-violet-200 shadow-[0_2px_10px_rgba(167,139,250,0.18)]"
                  : "bg-[#14161D] text-[#C0C2B8] hover:text-white border-[#2A2E3D]"
              }`}
            >
              <Icon3DLayers className="size-3.5" />
              <span>Visuals</span>
              <span
                className={`mono text-[9px] px-1.5 rounded-full ${
                  activeBoardTab === "scenes"
                    ? "bg-violet-500/30 text-violet-100 font-bold"
                    : "bg-[#0A0B0E] text-[#9CA3AF]"
                }`}
              >
                {beats.length}
              </span>
            </button>

            {(isPipelineB || transcriptSegments.length > 0) && (
              <button
                type="button"
                onClick={() => setActiveBoardTab("transcript")}
                className={`rounded-full px-2.5 py-1 inline-flex items-center gap-1.5 text-[11px] font-semibold transition cursor-pointer shrink-0 border ${
                  activeBoardTab === "transcript"
                    ? "border-sky-400/50 bg-sky-500/20 text-sky-200 shadow-[0_2px_10px_rgba(56,189,248,0.18)]"
                    : "bg-[#14161D] text-[#C0C2B8] hover:text-white border-[#2A2E3D]"
                }`}
              >
                <Icon3DScript className="size-3.5" />
                <span>Script</span>
                {transcriptSegments.length > 0 && (
                  <span
                    className={`mono text-[9px] px-1.5 rounded-full ${
                      activeBoardTab === "transcript"
                        ? "bg-sky-500/30 text-sky-100 font-bold"
                        : "bg-[#0A0B0E] text-[#9CA3AF]"
                    }`}
                  >
                    {transcriptSegments.length}
                  </span>
                )}
              </button>
            )}

            {(isPipelineB || protectedRanges.length > 0) && (
              <button
                type="button"
                onClick={() => setActiveBoardTab("protected")}
                className={`rounded-full px-2.5 py-1 inline-flex items-center gap-1.5 text-[11px] font-semibold transition cursor-pointer shrink-0 border ${
                  activeBoardTab === "protected"
                    ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-200 shadow-[0_2px_10px_rgba(16,185,129,0.18)]"
                    : "bg-[#14161D] text-[#C0C2B8] hover:text-white border-[#2A2E3D]"
                }`}
              >
                <Icon3DShield className="size-3.5" />
                <span>Kept</span>
                <span
                  className={`mono text-[9px] px-1.5 rounded-full ${
                    activeBoardTab === "protected"
                      ? "bg-emerald-500/30 text-emerald-100 font-bold"
                      : "bg-[#0A0B0E] text-[#9CA3AF]"
                  }`}
                >
                  {protectedRanges.length}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveBoardTab("sfx")}
              className={`rounded-full px-2.5 py-1 inline-flex items-center gap-1.5 text-[11px] font-semibold transition cursor-pointer shrink-0 border ${
                activeBoardTab === "sfx"
                  ? "border-teal-400/50 bg-teal-500/20 text-teal-200 shadow-[0_2px_10px_rgba(45,212,191,0.18)]"
                  : "bg-[#14161D] text-[#C0C2B8] hover:text-white border-[#2A2E3D]"
              }`}
            >
              <Icon3DSoundWave className="size-3.5" />
              <span>SFX</span>
              {soundEffectsTrack?.url && (
                <span
                  className={`mono text-[9px] px-1.5 rounded-full ${
                    activeBoardTab === "sfx"
                      ? "bg-teal-500/30 text-teal-100 font-bold"
                      : "bg-[#0A0B0E] text-teal-300"
                  }`}
                >
                  {soundEffectsTrack.count || "Ready"}
                </span>
              )}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

