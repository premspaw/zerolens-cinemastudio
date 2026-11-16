"use client";

import React from "react";
import { RefreshCw, Scissors, Loader2 } from "lucide-react";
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
  const mobileSceneText = String(
    studio.script ||
      (studio.activeScene as any)?.headline ||
      studio.voiceover ||
      studio.visual ||
      "Scene ready"
  )
    .replace(/\*\*/g, "")
    .trim();
  const isMobileRecreateOpen = studio.recreateOpenForScene === studio.activeIndex;

  return (
    <section
      aria-label="Wonder storyboard"
      className={
        props.unifiedMode
          ? "w-full text-white font-['Geist',sans-serif]"
          : "overflow-hidden rounded-[18px] border border-[#2A2E3D] bg-[#0A0B0E] text-white shadow-[0_4px_20px_-8px_rgba(70,45,20,0.06)] font-['Geist',sans-serif]"
      }
    >
      {/* MOBILE ONLY (< lg) for Pipeline A: Compact Scene Card above Chat Bar */}
      {!studio.isPipelineB && (
      <div className="lg:hidden p-3 space-y-2.5 bg-[#0E1017]">
        {props.beats.length > 0 && (
          <>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar min-w-0 flex-1">
                {props.beats.map((b, idx) => {
                  const isActive = idx === studio.activeIndex;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        studio.setSelectedScene(idx);
                        studio.setCycling(false);
                        props.onSelectBeat?.(idx);
                      }}
                      className={`h-8 px-3 rounded-xl mono text-[11px] font-bold shrink-0 transition cursor-pointer flex items-center gap-1.5 ${
                        isActive
                          ? "bg-[#D5FF40] text-[#0A0B0E]"
                          : "bg-[#161924] text-[#949EBA] border border-[#252A3A]"
                      }`}
                    >
                      <span>S{idx + 1}</span>
                      {b.duration ? (
                        <span className="opacity-75 text-[10px]">
                          {typeof b.duration === "number"
                            ? `${Math.round(b.duration)}s`
                            : String(b.duration).endsWith("s")
                            ? b.duration
                            : `${Math.round(parseFloat(String(b.duration)) || 0)}s`}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>

              {props.onRecreateScene && (
                <button
                  type="button"
                  disabled={props.disabled || studio.isRecreatingScene}
                  onClick={() => {
                    studio.setCycling(false);
                    studio.setRecreateOpenForScene(
                      isMobileRecreateOpen ? null : studio.activeIndex
                    );
                  }}
                  className={`h-8 px-3 rounded-xl border mono text-[11px] font-bold inline-flex items-center gap-1.5 shrink-0 transition cursor-pointer disabled:opacity-40 ${
                    isMobileRecreateOpen
                      ? "bg-[#D5FF40]/15 border-[#D5FF40] text-[#D5FF40]"
                      : "bg-[#14161D] border-[#2A2E3D] text-[#C0C2B8]"
                  }`}
                >
                  <RefreshCw
                    size={11}
                    className={studio.isRecreatingScene ? "animate-spin" : ""}
                  />
                  <span>Recreate</span>
                </button>
              )}
            </div>

            <div className="rounded-xl bg-[#14161D] border border-[#222736] p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="mono text-[10px] font-bold text-[#D5FF40] uppercase tracking-wider">
                  Scene {studio.activeIndex + 1} of {props.beats.length}
                </span>
                {studio.activeScene?.duration ? (
                  <span className="mono text-[10px] text-[#8E97B0]">
                    {typeof studio.activeScene.duration === "number"
                      ? `${Math.round(studio.activeScene.duration)}s`
                      : String(studio.activeScene.duration)}
                  </span>
                ) : null}
              </div>

              <p className="text-[13.5px] leading-relaxed text-[#E6E8F0]">
                {mobileSceneText}
              </p>

              {studio.visual && studio.visual !== mobileSceneText && (
                <p className="text-xs leading-relaxed text-[#949EBA] border-t border-[#222736] pt-2">
                  <span className="mono text-[10px] font-semibold text-[#C0C2B8] uppercase mr-1.5">
                    Visual:
                  </span>
                  {studio.visual}
                </p>
              )}

              {isMobileRecreateOpen && (
                <div className="mt-2 pt-2.5 border-t border-[#222736] flex items-center gap-2">
                  <input
                    type="text"
                    value={studio.recreatePrompt}
                    onChange={(e) => studio.setRecreatePrompt(e.target.value)}
                    placeholder={`Note for Scene ${studio.activeIndex + 1} (or tap Go)`}
                    className="flex-1 min-w-0 h-9 px-3 rounded-xl bg-[#0A0B0E] border border-[#2A2E3D] text-base text-white placeholder-[#647087] focus:outline-none focus:border-[#D5FF40]"
                  />
                  <button
                    type="button"
                    disabled={studio.isRecreatingScene || props.disabled}
                    onClick={() =>
                      studio.regenerateSelectedScene(
                        studio.recreatePrompt.trim() ||
                          "Refresh this scene with cleaner visuals and pacing"
                      )
                    }
                    className="h-9 px-3.5 rounded-xl bg-[#D5FF40] text-[#0A0B0E] text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    {studio.isRecreatingScene ? (
                      <Loader2 size={12} className="animate-spin" />
                    ) : (
                      <RefreshCw size={12} />
                    )}
                    <span>Go</span>
                  </button>
                </div>
              )}

              {studio.recreateError && (
                <p className="mt-1 text-xs text-rose-400">{studio.recreateError}</p>
              )}
            </div>
          </>
        )}

        {/* Minimal Mobile Bottom Action Row */}
        <div className="flex items-center justify-between gap-2 pt-0.5">
          {studio.isBuilding || studio.isStoryboarding ? (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#D5FF40]">
              <Loader2 size={12} className="animate-spin" />
              <span>
                {studio.isBuilding ? "Finishing video…" : "Analyzing speech & cuts…"}
              </span>
            </span>
          ) : studio.isPipelineB && studio.totalCutDuration > 0 ? (
            <span className="mono text-[10px] text-[#949EBA]">
              {studio.cuts.length} cuts • -{studio.totalCutDuration.toFixed(1)}s trimmed
            </span>
          ) : (
            <span className="mono text-[10px] text-[#949EBA]">
              {props.beats.length} scenes • {props.timing || "15s"}
            </span>
          )}

          <div className="flex items-center gap-1.5 ml-auto">
            {props.status === "error" && props.onRetry && (
              <button
                type="button"
                onClick={props.onRetry}
                disabled={props.disabled}
                className="h-7 px-3 rounded-full bg-rose-500 text-white text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw size={11} />
                <span>Retry</span>
              </button>
            )}

            {props.status === "storyboarding" && props.onApproveCuts && (
              <button
                type="button"
                onClick={props.onApproveCuts}
                disabled={props.disabled}
                className="h-7 px-3 rounded-full bg-gradient-to-r from-rose-500 to-orange-500 text-white text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <Scissors size={11} />
                <span>Apply Cuts</span>
              </button>
            )}
          </div>
        </div>
      </div>
      )}

      {/* Pipeline B: Responsive across Mobile & Desktop; Pipeline A: Desktop (lg+) */}
      <div className={studio.isPipelineB ? "block" : "hidden lg:block"}>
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
