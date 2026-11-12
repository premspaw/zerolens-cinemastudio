"use client";

import React from "react";
import { useTalkingHeadStudio } from "./talkinghead/hooks/useTalkingHeadStudio";
import { TalkingHeadPlayerCanvas } from "./talkinghead/components/TalkingHeadPlayerCanvas";
import { TalkingHeadSubtitleDrawer } from "./talkinghead/components/TalkingHeadSubtitleDrawer";
import { TalkingHeadTimelineScrubber } from "./talkinghead/components/TalkingHeadTimelineScrubber";
import { TalkingHeadCalloutModal } from "./talkinghead/components/TalkingHeadCalloutModal";
import {
  type TalkingHeadExplainerStageProps,
  type ExplainerLayoutMode,
  type PaletteId,
  type VisualPalette,
  type WordItem,
  type SpokenStepBeat,
  type SpokenContrastPlan,
  type FaceSpaceCallout,
  type SceneSegment,
  type GalleryClipItem,
  PALETTES,
  buildSceneDialoguePlan,
  renderContextualIcon,
} from "./talkinghead/talkingHeadConstants";

export default function TalkingHeadExplainerStage(props: TalkingHeadExplainerStageProps) {
  const studio = useTalkingHeadStudio(props);
  const { compact } = studio;

  return (
    <div
      className={`w-full flex flex-col gap-2.5 select-none font-sans ${
        compact ? "scale-[0.98]" : ""
      }`}
    >
      {/* Hardware Video Player & Canvas Render Viewport */}
      <TalkingHeadPlayerCanvas studio={studio} />

      {/* CC Subtitles Studio Overlay Drawer */}
      <TalkingHeadSubtitleDrawer studio={studio} />

      {/* External Scene Timeline Scrubber */}
      <TalkingHeadTimelineScrubber studio={studio} />

      {/* Inline Callout Text Editor Modal */}
      <TalkingHeadCalloutModal studio={studio} />
    </div>
  );
}

// Re-export types and helpers for external consumers
export type {
  TalkingHeadExplainerStageProps,
  ExplainerLayoutMode,
  PaletteId,
  VisualPalette,
  WordItem,
  SpokenStepBeat,
  SpokenContrastPlan,
  FaceSpaceCallout,
  SceneSegment,
  GalleryClipItem,
};

export { PALETTES, buildSceneDialoguePlan, renderContextualIcon };
