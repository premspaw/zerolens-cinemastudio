import React from "react";
import { Layers, Scissors, FileText, Volume2 } from "lucide-react";
import { StoryboardBeat } from "../storyboardTypes";
import { estimateReelCost } from "../../../lib/pricing";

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
  activeBoardTab,
  setActiveBoardTab,
  cuts,
  userCuts,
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

  const activeCutsCount = (userCuts || cuts || []).length;
  const resolvedTab = activeBoardTab === "protected" ? "transcript" : activeBoardTab;

  const tabs: Array<{
    id: "cuts" | "scenes" | "transcript" | "sfx";
    label: string;
    count?: number | string;
    Icon: React.ComponentType<{ size?: number | string; className?: string }>;
  }> = isPipelineB
    ? [
        { id: "cuts", label: "Cuts", count: activeCutsCount, Icon: Scissors },
        { id: "scenes", label: "Scenes", count: beats.length, Icon: Layers },
        { id: "transcript", label: "Script", Icon: FileText },
        {
          id: "sfx",
          label: "SFX",
          count: soundEffectsTrack?.url ? soundEffectsTrack.count || "•" : undefined,
          Icon: Volume2,
        },
      ]
    : [
        { id: "scenes", label: "Scenes", count: beats.length, Icon: Layers },
        {
          id: "sfx",
          label: "Sound",
          count: soundEffectsTrack?.url ? soundEffectsTrack.count || "•" : undefined,
          Icon: Volume2,
        },
      ];

  return (
    <>
      {!unifiedMode && (
        <div className="px-3.5 py-2.5 border-b border-[#2A2E3D]/70 bg-[#12141C]">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[13px] font-semibold text-white truncate">
              {isPipelineB ? "Video Edit" : isSample ? "Sample Storyboard" : "Storyboard"}
            </h3>
            <div className="flex items-center gap-1.5 mono text-[10px] text-[#9CA3AF] tabular-nums shrink-0">
              {timing && <span>{timing}</span>}
              {timing && <span aria-hidden="true">·</span>}
              <span>
                {beats.length} {beats.length === 1 ? "scene" : "scenes"}
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-[#D5FF40] font-semibold">{cost.shorts} Shorts</span>
            </div>
          </div>
          {concept && (
            <p className="mt-1 text-[11.5px] leading-snug text-[#9CA3AF] line-clamp-2 text-pretty">
              {concept}
            </p>
          )}
        </div>
      )}

      {/* Full-Width Segmented Tab Bar — fits 375px mobile with zero horizontal scroll */}
      <div className="px-2.5 sm:px-3 py-2 border-b border-[#2A2E3D]/60 bg-[#0A0B0E]">
        <div
          role="tablist"
          aria-label="Storyboard sections"
          className={`grid gap-1 rounded-xl border border-[#242938] bg-[#12141C] p-1 ${
            isPipelineB ? "grid-cols-4" : "grid-cols-2"
          }`}
        >
          {tabs.map(({ id, label, count, Icon }) => {
            const active = resolvedTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveBoardTab(id)}
                className={`h-8 rounded-lg px-1.5 sm:px-2.5 inline-flex items-center justify-center gap-1.5 text-[11px] sm:text-[11.5px] font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40] ${
                  active
                    ? "bg-[#1E2332] text-white shadow-2xs ring-1 ring-[#D5FF40]/35"
                    : "text-[#949EBA] hover:text-white"
                }`}
              >
                <Icon
                  size={13}
                  className={active ? "text-[#D5FF40] shrink-0" : "text-[#7E828E] shrink-0"}
                />
                <span className="truncate">{label}</span>
                {count !== undefined && (
                  <span
                    className={`mono text-[9.5px] tabular-nums ${
                      active ? "text-[#D5FF40] font-bold" : "text-[#7E828E]"
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
