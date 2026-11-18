"use client";

import React from "react";
import { useAppStore } from "../../../store";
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
  const isAdmin = Boolean(useAppStore((s: any) => s.isAdmin));
  const execAudit = (props.editPlan as any)?.executionAudit;
  const cuttingPace = (props.editPlan as any)?.cuttingPace || "normal";

  return (
    <section
      aria-label="Wonder storyboard"
      className={
        props.unifiedMode
          ? "w-full text-white font-['Geist',sans-serif]"
          : "overflow-hidden rounded-[18px] border border-[#2A2E3D] bg-[#0A0B0E] text-white shadow-[0_4px_20px_-8px_rgba(70,45,20,0.06)] font-['Geist',sans-serif]"
      }
    >
      {/* Full Storyboard Details across both Mobile & Desktop */}
      <div className="block">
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

      {/* ADMIN-ONLY: Pipeline B AI vs Fallback Diagnostic Strip */}
      {studio.isPipelineB && isAdmin && execAudit && (
        <div className="px-4 py-2 bg-[#0B0D14] border-b border-white/10 flex flex-wrap items-center gap-1.5 mono text-[10px]">
          <span className="text-white/40 uppercase tracking-wider mr-1">Admin Audit:</span>
          <span className={`px-2 py-0.5 rounded-full border ${execAudit.argonMode === "ai" ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/35" : "bg-amber-500/15 text-amber-300 border-amber-500/35"}`}>
            Argon: {execAudit.argonMode === "ai" ? "AI" : "Fallback"}
          </span>
          <span className={`px-2 py-0.5 rounded-full border ${execAudit.framingMode === "ai" ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/35" : "bg-amber-500/15 text-amber-300 border-amber-500/35"}`}>
            Framing: {execAudit.framingMode === "ai" ? "AI Head/Chin" : "Default"}
          </span>
          <span className={`px-2 py-0.5 rounded-full border ${execAudit.hydrogenHeroes > 0 && execAudit.hydrogenFallbacks === 0 ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/35" : "bg-amber-500/15 text-amber-300 border-amber-500/35"}`}>
            Hydrogen: {execAudit.hydrogenHeroes} Hero{execAudit.hydrogenFallbacks > 0 ? ` (${execAudit.hydrogenFallbacks} Fallback)` : ""}
          </span>
          <span className={`px-2 py-0.5 rounded-full border ${!execAudit.ffmpegFallback ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/35" : "bg-rose-500/15 text-rose-300 border-rose-500/35"}`}>
            FFmpeg: {!execAudit.ffmpegFallback ? "CFR Clean" : "Source Copy"}
          </span>
          <span className={`px-2 py-0.5 rounded-full border ${!execAudit.sfxFallback ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/35" : "bg-amber-500/15 text-amber-300 border-amber-500/35"}`}>
            SFX: {!execAudit.sfxFallback ? "Earshot" : "PCM Fallback"}
          </span>
          <span className="px-2 py-0.5 rounded-full border bg-white/5 text-white/70 border-white/15">
            Pace: {cuttingPace}
          </span>
        </div>
      )}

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
          voiceEnabled={Boolean(props.voiceEnabled || (props.voiceTracks && props.voiceTracks.length > 0))}
          topic={studio.concept}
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
      </div>
    </section>
  );
}
