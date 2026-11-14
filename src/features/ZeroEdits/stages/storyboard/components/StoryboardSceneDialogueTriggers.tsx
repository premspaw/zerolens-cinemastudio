import React from "react";
import { Icon3DClapper } from "../../../components/SketchDirectorIcons";
import { buildSceneDialoguePlan, type WordItem } from "@zeroedits/stages/TalkingHeadExplainerStage";
import { inferStoryVisualArchetype } from "@zeroedits/lib/pipeline-b/explainer-canvas-renderer";
import { StoryboardBeat } from "../storyboardTypes";

interface StoryboardSceneDialogueTriggersProps {
  activeIndex: number;
  activeScene: StoryboardBeat;
  beats: StoryboardBeat[];
  script: string;
  visual: string;
  editPlan?: any;
  onSeekTime?: (timeSec: number) => void;
}

export default function StoryboardSceneDialogueTriggers({
  activeIndex,
  activeScene,
  beats,
  script,
  visual,
  editPlan,
  onSeekTime,
}: StoryboardSceneDialogueTriggersProps) {
  const sStart = typeof activeScene?.start === "number" ? activeScene.start : activeIndex * 3.5;
  const sEnd = typeof activeScene?.end === "number" ? activeScene.end : sStart + 3.5;
  const editedWords: WordItem[] = [];
  const segSource =
    editPlan?.editedTranscript && editPlan.editedTranscript.length > 0
      ? editPlan.editedTranscript
      : editPlan?.transcript || [];

  for (const seg of segSource) {
    for (const w of seg.words || []) {
      const ws = typeof w.editedStart === "number" ? w.editedStart : w.start ?? 0;
      const we = typeof w.editedEnd === "number" ? w.editedEnd : w.end ?? ws + 0.2;
      if (ws >= sStart - 0.12 && ws < sEnd + 0.05) {
        editedWords.push({ word: w.word, start: ws, end: we });
      }
    }
  }

  const syncPlan = buildSceneDialoguePlan(
    editedWords,
    script || activeScene?.label || "",
    activeScene?.label,
    sStart,
    sEnd
  );

  const storyArch = inferStoryVisualArchetype(
    script || activeScene?.label || "",
    visual || "",
    syncPlan.headlineText,
    ""
  );

  const isEdgeScene =
    activeIndex === 0 || (activeIndex === beats.length - 1 && beats.length >= 3);
  const isCutaway =
    !isEdgeScene &&
    (Boolean((visual || "").toLowerCase().includes("broll takeover")) ||
      syncPlan.visualKind === "contrast_comparison" ||
      syncPlan.visualKind === "step_stack" ||
      activeIndex % 2 === 1);

  return (
    <div className="mt-3 rounded-xl bg-[#0C0C0E] border border-sky-400/25 p-3 space-y-2.5 font-['Poppins',sans-serif]">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <span className="mono text-[8.5px] font-bold uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
          <Icon3DClapper className="w-3.5 h-3.5 shrink-0" />
          <span>
            {isCutaway
              ? "100% Full-Screen Story Visual Animation"
              : "A-Roll Speaker + Story Pop-Up Motion Graphic"}
          </span>
        </span>
        <span className="mono text-[8px] px-2 py-0.5 rounded-full bg-violet-500/15 border border-violet-400/30 text-violet-200 font-bold">
          {storyArch.replace(/_/g, " ").toUpperCase()}
        </span>
      </div>

      {syncPlan.contrast ? (
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              onSeekTime?.(syncPlan.contrast!.partATime);
              window.dispatchEvent(
                new CustomEvent("seek-pipeline-b", {
                  detail: { time: syncPlan.contrast!.partATime },
                })
              );
            }}
            className="text-left rounded-xl bg-[#14161D] border border-[#2A2E3D] hover:border-[#D5FF40] p-2.5 transition cursor-pointer"
          >
            <div className="mono text-[8px] text-[#C0C2B8] uppercase">
              {syncPlan.contrast.partATime.toFixed(2)}s • {syncPlan.contrast.partALabel}
            </div>
            <div className="serif text-[15px] font-bold text-white">
              {syncPlan.contrast.partAMetric}
            </div>
          </button>
          <button
            type="button"
            onClick={() => {
              onSeekTime?.(syncPlan.contrast!.partBTime);
              window.dispatchEvent(
                new CustomEvent("seek-pipeline-b", {
                  detail: { time: syncPlan.contrast!.partBTime },
                })
              );
            }}
            className="text-left rounded-xl bg-sky-500/15 border border-sky-400/50 p-2.5 transition cursor-pointer"
          >
            <div className="mono text-[8px] text-sky-300 font-bold uppercase">
              {syncPlan.contrast.partBTime.toFixed(2)}s • {syncPlan.contrast.partBLabel} ⚡
            </div>
            <div className="serif text-[15px] font-bold text-sky-200">
              {syncPlan.contrast.partBMetric}
            </div>
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-1.5">
          {(syncPlan.steps.length > 0 ? syncPlan.steps : syncPlan.faceCallouts).map(
            (item: any, idx: number) => (
              <button
                key={item.id || idx}
                type="button"
                onClick={() => {
                  onSeekTime?.(item.triggerTime);
                  window.dispatchEvent(
                    new CustomEvent("seek-pipeline-b", {
                      detail: { time: item.triggerTime },
                    })
                  );
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#14161D] border border-[#2A2E3D] hover:border-sky-400/50 px-2.5 py-1 text-[10.5px] font-bold text-white transition cursor-pointer shadow-xs"
                title={`Click to seek video to ${item.triggerTime.toFixed(2)}s`}
              >
                <span className="mono text-[8.5px] px-1.5 py-0.2 rounded bg-sky-500/15 text-sky-300 font-bold">
                  {Number(item.triggerTime).toFixed(2)}s
                </span>
                <span>{item.label || item.title}</span>
              </button>
            )
          )}
        </div>
      )}
    </div>
  );
}

