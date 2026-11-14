"use client";

import React from "react";
import { WonderStoryboardProps } from "./storyboard/storyboardTypes";
import { useWonderStoryboardStudio } from "./storyboard/hooks/useWonderStoryboardStudio";
import StoryboardHeaderNav from "./storyboard/components/StoryboardHeaderNav";
import StoryboardCutsTab from "./storyboard/components/StoryboardCutsTab";
import StoryboardProtectedTab from "./storyboard/components/StoryboardProtectedTab";
import StoryboardTranscriptTab from "./storyboard/components/StoryboardTranscriptTab";
import StoryboardScenesTab from "./storyboard/components/StoryboardScenesTab";
import StoryboardBottomActions from "./storyboard/components/StoryboardBottomActions";
import StudioSoundDesignPanel from "../components/StudioSoundDesignPanel";

export default function WonderStoryboard(props: WonderStoryboardProps) {
  const studio = useWonderStoryboardStudio(props);

  return (
    <section
      aria-label="Wonder storyboard"
      className={
        props.unifiedMode
          ? "w-full text-white font-['Geist',sans-serif]"
          : "overflow-hidden rounded-[18px] border border-[#2A2E3D] bg-[#0A0B0E] text-white shadow-[0_4px_20px_-8px_rgba(70,45,20,0.06)] font-['Geist',sans-serif]"
      }
    >
      {/* Header and Sub-Navigation Tabs */}
      <StoryboardHeaderNav
        unifiedMode={props.unifiedMode}
        isPipelineB={studio.isPipelineB}
        isSample={studio.isSample}
        timing={props.timing}
        beats={props.beats}
        concept={studio.concept}
        visualStyle={studio.visualStyle}
        status={props.status}
        isBuilding={studio.isBuilding}
        isRebuilding={studio.isRebuilding}
        rebuildSuccess={studio.rebuildSuccess}
        activeBoardTab={studio.activeBoardTab}
        setActiveBoardTab={studio.setActiveBoardTab}
        cuts={studio.cuts}
        protectedRanges={studio.protectedRanges}
        transcriptSegments={studio.transcriptSegments}
        captionTexts={studio.captionTexts}
        userCuts={studio.userCuts}
        activeScene={studio.activeScene}
        cycling={studio.cycling}
        totalCutDuration={studio.totalCutDuration}
        tokenUsage={props.tokenUsage}
        modelUsed={props.modelUsed}
        engine={props.engine}
        shortsCharged={props.shortsCharged}
        voiceEnabled={props.voiceEnabled}
        voiceTracks={props.voiceTracks}
        soundEffectsTrack={props.soundEffectsTrack}
      />

      {/* TAB 1: APPROVED CUTS & REDUCTIONS BOARD */}
      {studio.isPipelineB && studio.activeBoardTab === "cuts" && (
        <StoryboardCutsTab
          editPlan={props.editPlan}
          timing={props.timing}
          totalCutDuration={studio.totalCutDuration}
          cuts={studio.cuts}
          protectedRanges={studio.protectedRanges}
          userCuts={studio.userCuts}
          setUserCuts={studio.setUserCuts}
          editingCutIdx={studio.editingCutIdx}
          setEditingCutIdx={studio.setEditingCutIdx}
          cutStartInput={studio.cutStartInput}
          setCutStartInput={studio.setCutStartInput}
          cutEndInput={studio.cutEndInput}
          setCutEndInput={studio.setCutEndInput}
          pipelineBRunId={props.pipelineBRunId}
          isRebuilding={studio.isRebuilding}
          setIsRebuilding={studio.setIsRebuilding}
          onRebuildCuts={props.onRebuildCuts}
          onApproveCuts={props.onApproveCuts}
          disabled={props.disabled}
          isBuilding={studio.isBuilding}
        />
      )}

      {/* TAB 2: PROTECTED SPEECH RANGES BOARD */}
      {studio.isPipelineB && studio.activeBoardTab === "protected" && (
        <StoryboardProtectedTab protectedRanges={studio.protectedRanges} />
      )}

      {/* TAB 4: INTERACTIVE TRANSCRIPT-BASED EDITOR */}
      {studio.isPipelineB && studio.activeBoardTab === "transcript" && (
        <StoryboardTranscriptTab
          pipelineBRunId={props.pipelineBRunId}
          isRebuilding={studio.isRebuilding}
          setIsRebuilding={studio.setIsRebuilding}
          rebuildSuccess={studio.rebuildSuccess}
          setRebuildSuccess={studio.setRebuildSuccess}
          userCuts={studio.userCuts}
          setUserCuts={studio.setUserCuts}
          captionTexts={studio.captionTexts}
          setCaptionTexts={studio.setCaptionTexts}
          onRebuildCuts={props.onRebuildCuts}
          disabled={props.disabled}
          transcriptSegments={studio.transcriptSegments}
          protectedRanges={studio.protectedRanges}
          candidateCuts={studio.candidateCuts}
          onSeekTime={props.onSeekTime}
        />
      )}

      {/* TAB 3: VISUAL SCENES BOARD */}
      {studio.activeBoardTab === "scenes" && studio.activeScene && (
        <StoryboardScenesTab
          beats={props.beats}
          activeIndex={studio.activeIndex}
          setSelectedScene={studio.setSelectedScene}
          cycling={studio.cycling}
          setCycling={studio.setCycling}
          disabled={props.disabled}
          isRecreatingScene={studio.isRecreatingScene}
          recreateOpenForScene={studio.recreateOpenForScene}
          setRecreateOpenForScene={studio.setRecreateOpenForScene}
          recreatePrompt={studio.recreatePrompt}
          setRecreatePrompt={studio.setRecreatePrompt}
          fastPacedEdit={studio.fastPacedEdit}
          setFastPacedEdit={studio.setFastPacedEdit}
          recreateStartSec={studio.recreateStartSec}
          setRecreateStartSec={studio.setRecreateStartSec}
          recreateEndSec={studio.recreateEndSec}
          setRecreateEndSec={studio.setRecreateEndSec}
          isPipelineB={studio.isPipelineB}
          isLoadingSuggestions={studio.isLoadingSuggestions}
          setIsLoadingSuggestions={studio.setIsLoadingSuggestions}
          setRecreateError={studio.setRecreateError}
          setSceneSuggestions={studio.setSceneSuggestions}
          sceneSuggestions={studio.sceneSuggestions}
          recreateError={studio.recreateError}
          regenerateSelectedScene={studio.regenerateSelectedScene}
          onRecreateScene={props.onRecreateScene}
          onEdit={props.onEdit}
          activeScene={studio.activeScene}
          script={studio.script}
          visual={studio.visual}
          voiceover={studio.voiceover}
          sceneDetails={studio.sceneDetails}
          editPlan={props.editPlan}
          pipeline={props.pipeline}
          pipelineBRunId={props.pipelineBRunId}
          storyboard={props.storyboard}
          onSeekTime={props.onSeekTime}
        />
      )}

      {/* TAB 5: SOUND EFFECTS & FOLEY DIRECTOR (zerolens-sfx-director) */}
      {studio.activeBoardTab === "sfx" && (
        <StudioSoundDesignPanel
          embedded
          beats={props.beats}
          activeBeat={props.activeBeat ?? studio.activeIndex}
          isGenerating={Boolean(props.isGenerating)}
          generatingStep={props.generatingStep}
          soundEffectsTrack={props.soundEffectsTrack}
          isPipelineB={studio.isPipelineB}
          format={props.format}
          onSelectBeat={(idx) => {
            studio.setSelectedScene(idx);
            studio.setCycling(false);
            props.onSelectBeat?.(idx);
            const beat = props.beats[idx];
            if (beat && typeof beat.start === "number" && props.onSeekTime) {
              props.onSeekTime(beat.start);
            }
          }}
          onSoundTrackGenerated={props.onSoundTrackGenerated}
        />
      )}

      {/* Bottom status indicators & action triggers */}
      <StoryboardBottomActions
        status={props.status}
        error={props.error}
        onRetry={props.onRetry}
        disabled={props.disabled}
        onApproveCuts={props.onApproveCuts}
        onPlay={props.onPlay}
        isSample={studio.isSample}
        isPipelineB={studio.isPipelineB}
        timing={props.timing}
        unifiedMode={props.unifiedMode}
        isBuilding={studio.isBuilding}
        isStoryboarding={studio.isStoryboarding}
      />
    </section>
  );
}
