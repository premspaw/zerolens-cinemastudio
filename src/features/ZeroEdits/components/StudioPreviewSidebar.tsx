import React from "react";
import { SkipBack, SkipForward } from "lucide-react";
import PreviewCard from "../stages/PreviewCard";
import StudioSoundDesignPanel from "./StudioSoundDesignPanel";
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
  handleRetrySpark: () => void;
  handlePreviewReady?: () => void;
  handlePreviewError?: (err: string) => void;
  setIsExportModalOpen: (open: boolean) => void;
  galleryClips: GalleryClipItem[];
  soundEffectsEnabled?: boolean;
  onSoundTrackGenerated?: (track: NonNullable<ChatMessageItem["soundEffectsTrack"]>) => void;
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
  handleRecreateSingleScene,
}: StudioPreviewSidebarProps) {
  return (
    <aside className="hidden lg:flex w-[400px] shrink-0 border-l border-[#2A2E3D] bg-gradient-to-b from-[#0E1015] via-[#14161D] to-[#0A0B0E] flex-col items-center sticky top-0 h-screen overflow-y-auto scrollbar-none shadow-[-4px_0_24px_-12px_rgba(0,0,0,0.5)] z-30">
      <div className="py-3 px-2 w-full max-w-[365px] flex flex-col">
        <div className="flex items-center justify-between mb-3 px-1">
          <div className="flex items-center gap-1.5 mono text-[11px] uppercase tracking-widest text-[#C0C2B8] font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-[#D5FF40] animate-pulse" />
            <span>
              Live Preview |{" "}
              {activeMessage?.aspectRatio ||
                activeMessage?.audioStory?.aspectRatio ||
                aspectRatio}
            </span>
          </div>
          {!(activeMessage?.videoUrl || activeMessage?.finalDownloadUrl) && (
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setActiveBeat((prev) => Math.max(0, prev - 1))}
                disabled={activeBeat <= 0}
                aria-label="Previous scene"
                title="Previous scene"
                className="w-8 h-8 rounded-full bg-[#14161D] border border-[#2A2E3D] grid place-items-center hover:bg-[#1C1F2B] hover:border-[#D5FF40]/40 transition active:scale-95 shadow-xs cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <SkipBack size={13} className="text-white" />
              </button>
              {currentBeats.length > 0 && (
                <span className="mono text-[10px] text-[#A2A8B4] px-1 font-medium select-none">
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
                className="w-8 h-8 rounded-full bg-[#14161D] border border-[#2A2E3D] grid place-items-center hover:bg-[#1C1F2B] hover:border-[#D5FF40]/40 transition active:scale-95 shadow-xs cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <SkipForward size={13} className="text-white" />
              </button>
            </div>
          )}
        </div>

        <PreviewCard
          key={activeMessage?.id || "default-preview"}
          videoUrl={activeMessage?.videoUrl}
          finalDownloadUrl={activeMessage?.finalDownloadUrl}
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
          isGenerating={isGenerating || isGeneratingCode}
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

        {/* Sound Design — per-scene sounds, visible while the video generates */}
        <StudioSoundDesignPanel
          beats={currentBeats}
          activeBeat={activeBeat}
          isGenerating={isGenerating || isGeneratingCode}
          generatingStep={generatingStep}
          soundEffectsTrack={activeMessage?.soundEffectsTrack}
          onSelectBeat={(idx) => {
            setActiveBeat(idx);
          }}
          onSoundTrackGenerated={onSoundTrackGenerated}
        />
      </div>
    </aside>
  );
}

