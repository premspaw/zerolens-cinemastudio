import React from "react";
import { RefreshCw, SkipBack, SkipForward } from "lucide-react";
import PreviewCard from "../stages/PreviewCard";
import type { ChatMessageItem, Beat, VoiceType, ThemeConfig, VideoAspectRatio, FormatType, TimingType } from "../types";
import type { GalleryClipItem } from "../lib/pipeline-b/explainer-canvas-renderer";

export interface StudioPreviewSidebarProps {
  activeMessage: ChatMessageItem | null;
  aspectRatio: VideoAspectRatio;
  currentBeats: Beat[];
  activeBeat: number;
  setActiveBeat: React.Dispatch<React.SetStateAction<number>>;
  isPlaying: boolean;
  setIsPlaying: React.Dispatch<React.SetStateAction<boolean>>;
  format: FormatType;
  voice: VoiceType;
  timing: TimingType;
  currentTheme: ThemeConfig;
  isGenerating: boolean;
  isGeneratingCode: boolean;
  generatingStep: string;
  currentSparkCode?: string;
  currentStoryboard?: any;
  input: string;
  sparkError?: string;
  handleRetrySpark: (forceRegenerate?: boolean) => void;
  handlePreviewReady?: () => void;
  handlePreviewError?: (err: string) => void;
  setIsExportModalOpen: (open: boolean) => void;
  galleryClips: GalleryClipItem[];
  soundEffectsEnabled?: boolean;
  onSoundTrackGenerated?: (track: NonNullable<ChatMessageItem["soundEffectsTrack"]>) => void;
  onVideoFinalized?: (url: string) => void;
  handleRecreateSingleScene: (
    msg: any,
    sceneIdx: number,
    instruction: string,
    customStart?: number,
    customEnd?: number,
    visualStyle?: string
  ) => Promise<void>;
}

export default function StudioPreviewSidebar({
  activeMessage,
  aspectRatio,
  currentBeats,
  activeBeat,
  setActiveBeat,
  isPlaying,
  setIsPlaying,
  format,
  voice,
  timing,
  currentTheme,
  isGenerating,
  isGeneratingCode,
  generatingStep,
  currentSparkCode,
  currentStoryboard,
  input,
  sparkError,
  handleRetrySpark,
  handlePreviewReady,
  handlePreviewError,
  setIsExportModalOpen,
  galleryClips,
  soundEffectsEnabled = true,
  onSoundTrackGenerated,
  onVideoFinalized,
  handleRecreateSingleScene,
}: StudioPreviewSidebarProps) {
  return (
    <aside className="hidden lg:flex w-[396px] shrink-0 border-l border-[#2A2E3D] bg-gradient-to-b from-[#0E1015] via-[#14161D] to-[#0A0B0E] flex-col items-center h-full overflow-y-auto scrollbar-none shadow-[-4px_0_24px_-12px_rgba(0,0,0,0.5)] z-30">
      <div className="py-1.5 px-2.5 w-full max-w-[372px] flex flex-col">
        <div className="flex items-center justify-between mb-1.5 px-0.5">
          <div className="flex items-center gap-1.5 mono text-[10px] uppercase tracking-widest text-[#C0C2B8] font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-[#D5FF40] animate-pulse" />
            <span>
              Live Preview |{" "}
              {activeMessage?.aspectRatio ||
                activeMessage?.audioStory?.aspectRatio ||
                aspectRatio}
            </span>
          </div>
          {!(activeMessage?.videoUrl || activeMessage?.finalDownloadUrl) && (
            <div className="flex items-center gap-1">
              {Boolean(activeMessage?.sparkCode || activeMessage?.storyboard) &&
                activeMessage?.pipeline !== "pipeline-b" && (
                  <button
                    type="button"
                    onClick={() => handleRetrySpark(true)}
                    disabled={isGenerating || isGeneratingCode}
                    aria-label="Retake full animation"
                    title="Retake full animation (uses Shorts credits)"
                    className="h-6 px-2 rounded-full bg-[#14161D] border border-[#2A2E3D] text-[#C0C2B8] hover:text-[#D5FF40] hover:border-[#D5FF40]/40 text-[9.5px] font-semibold inline-flex items-center gap-1 transition active:scale-95 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed mr-0.5"
                  >
                    <RefreshCw size={10} className={isGeneratingCode ? "animate-spin" : ""} />
                    <span>Retake</span>
                  </button>
                )}
              <button
                onClick={() => setActiveBeat((prev) => Math.max(0, prev - 1))}
                disabled={activeBeat <= 0}
                aria-label="Previous scene"
                title="Previous scene"
                className="w-6 h-6 rounded-full bg-[#14161D] border border-[#2A2E3D] grid place-items-center hover:bg-[#1C1F2B] hover:border-[#D5FF40]/40 transition active:scale-95 shadow-xs cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <SkipBack size={11} className="text-white" />
              </button>
              {currentBeats.length > 0 && (
                <span className="mono text-[9.5px] text-[#A2A8B4] px-1 font-medium select-none">
                  {activeBeat + 1}/{currentBeats.length}
                </span>
              )}
              <button
                onClick={() =>
                  setActiveBeat((prev) =>
                    Math.min(Math.max(0, currentBeats.length - 1), prev + 1)
                  )
                }
                disabled={
                  currentBeats.length <= 1 ||
                  activeBeat >= currentBeats.length - 1
                }
                aria-label="Next scene"
                title="Next scene"
                className="w-6 h-6 rounded-full bg-[#14161D] border border-[#2A2E3D] grid place-items-center hover:bg-[#1C1F2B] hover:border-[#D5FF40]/40 transition active:scale-95 shadow-xs cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <SkipForward size={11} className="text-white" />
              </button>
            </div>
          )}
        </div>

        <PreviewCard
          key={activeMessage?.id || "default-preview"}
          videoUrl={activeMessage?.videoUrl}
          finalDownloadUrl={activeMessage?.finalDownloadUrl}
          renderedVideoUrl={activeMessage?.renderedVideoUrl}
          onVideoFinalized={onVideoFinalized}
          audioStory={activeMessage?.audioStory}
          proceduralStory={activeMessage?.proceduralStory}
          editPlan={activeMessage?.editPlan}
          format={activeMessage?.format || format}
          aspectRatio={
            activeMessage?.audioStory || activeMessage?.videoUrl
              ? activeMessage?.aspectRatio ||
                activeMessage?.audioStory?.aspectRatio ||
                aspectRatio
              : aspectRatio
          }
          beats={currentBeats}
          activeBeat={activeBeat}
          isPlaying={isPlaying}
          voice={activeMessage?.voice || voice}
          timing={activeMessage?.timing || timing}
          voiceTracks={activeMessage?.voiceTracks}
          soundEffectsUrl={soundEffectsEnabled ? activeMessage?.soundEffectsTrack?.url : undefined}
          soundEffectsEnabled={soundEffectsEnabled}
          voiceEnabled={Boolean(activeMessage?.voiceEnabled || activeMessage?.voiceTracks?.length)}
          theme={currentTheme}
          isGenerating={
            isGenerating ||
            isGeneratingCode ||
            activeMessage?.generationStatus === "storyboarding" ||
            activeMessage?.generationStatus === "rendering"
          }
          generatingStep={generatingStep}
          sparkCode={currentSparkCode || activeMessage?.sparkCode}
          storyboard={currentStoryboard || activeMessage?.storyboard}
          topic={activeMessage?.topic || activeMessage?.storyboard?.title || activeMessage?.text || input}
          onRetry={handleRetrySpark}
          errorMessage={sparkError}
          onReady={handlePreviewReady}
          onError={handlePreviewError}
          onExportMP4={() => setIsExportModalOpen(true)}
          onTogglePlay={() => setIsPlaying((prev) => !prev)}
          onSelectBeat={(idx) => {
            setActiveBeat(idx);
          }}
          galleryClips={
            activeMessage?.editPlan?.templateId === "gallery" ? galleryClips : []
          }
          onRecreateScene={(sceneIdx, instruction, visualStyle) =>
            activeMessage
              ? handleRecreateSingleScene(
                  activeMessage,
                  sceneIdx,
                  instruction,
                  undefined,
                  undefined,
                  visualStyle
                )
              : Promise.resolve()
          }
        />
      </div>
    </aside>
  );
}

