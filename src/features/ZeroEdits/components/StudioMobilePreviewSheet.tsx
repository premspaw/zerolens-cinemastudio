import React from "react";
import { Maximize2, SkipBack, SkipForward, X } from "lucide-react";
import PreviewCard from "../stages/PreviewCard";
import type { ChatMessageItem, Beat, VoiceType, ThemeConfig, VideoAspectRatio, FormatType, TimingType } from "../types";
import type { GalleryClipItem } from "../lib/pipeline-b/explainer-canvas-renderer";

export interface StudioMobilePreviewSheetProps {
  isMobilePreviewOpen: boolean;
  setIsMobilePreviewOpen: React.Dispatch<React.SetStateAction<boolean>>;
  hasBeats: boolean;
  activeMessage: ChatMessageItem | null;
  aspectRatio: VideoAspectRatio;
  timing: TimingType;
  voice: VoiceType;
  isPlaying: boolean;
  setIsPlaying: React.Dispatch<React.SetStateAction<boolean>>;
  format: FormatType;
  currentBeats: Beat[];
  activeBeat: number;
  setActiveBeat: React.Dispatch<React.SetStateAction<number>>;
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

export default function StudioMobilePreviewSheet({
  isMobilePreviewOpen,
  setIsMobilePreviewOpen,
  hasBeats,
  activeMessage,
  aspectRatio,
  timing,
  voice,
  isPlaying,
  setIsPlaying,
  format,
  currentBeats,
  activeBeat,
  setActiveBeat,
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
  onVideoFinalized,
  handleRecreateSingleScene,
}: StudioMobilePreviewSheetProps) {
  if (!isMobilePreviewOpen || !hasBeats) return null;

  return (
    <div className="lg:hidden fixed inset-x-0 bottom-0 z-40 transition-transform duration-300">
      <div className="mx-auto max-w-[520px] px-3 pb-[calc(12px+var(--safe-area-inset-bottom,0px))]">
        <div className="rounded-[28px] bg-[#14161D] border border-[#2A2E3D] shadow-[0_-20px_60px_-20px_rgba(0,0,0,0.5)] max-h-[92dvh] overflow-y-auto overscroll-contain">
          <div className="flex justify-center pt-3 pb-2">
            <div className="w-10 h-1.5 rounded-full bg-[#1C1F2B]" />
          </div>

          <div className="px-4 pb-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 mono text-[11px] uppercase tracking-widest text-[#C0C2B8] font-semibold">
                <Maximize2 size={12} className="text-[#D5FF40]" />
                <span>
                  Preview |{" "}
                  {activeMessage?.aspectRatio ||
                    activeMessage?.audioStory?.aspectRatio ||
                    aspectRatio}{" "}
                  | {timing} | {voice}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setActiveBeat((prev) => Math.max(0, prev - 1))}
                  disabled={activeBeat <= 0}
                  aria-label="Previous scene"
                  title="Previous scene"
                  className="w-8 h-8 rounded-full bg-[#0A0B0E] border border-[#2A2E3D] grid place-items-center hover:bg-[#1C1F2B] transition active:scale-95 text-white disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                >
                  <SkipBack size={13} />
                </button>
                {currentBeats.length > 0 && (
                  <span className="mono text-[10px] text-[#A2A8B4] px-0.5 font-medium select-none">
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
                  className="w-8 h-8 rounded-full bg-[#0A0B0E] border border-[#2A2E3D] grid place-items-center hover:bg-[#1C1F2B] transition active:scale-95 text-white disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                >
                  <SkipForward size={13} />
                </button>
                <button
                  onClick={() => setIsMobilePreviewOpen(false)}
                  aria-label="Close preview sheet"
                  className="w-8 h-8 rounded-full bg-[#0A0B0E] border border-[#2A2E3D] grid place-items-center hover:bg-[#1C1F2B] transition active:scale-95 text-white ml-1 cursor-pointer"
                >
                  <X size={15} />
                </button>
              </div>
            </div>

            <div className="flex justify-center">
              <div className="w-full max-w-[360px]">
                <PreviewCard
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
                  voice={voice}
                  timing={activeMessage?.timing || timing}
                  voiceTracks={activeMessage?.voiceTracks}
                  soundEffectsUrl={soundEffectsEnabled ? activeMessage?.soundEffectsTrack?.url : undefined}
                  soundEffectsEnabled={soundEffectsEnabled}
                  voiceEnabled={activeMessage?.voiceEnabled}
                  theme={currentTheme}
                  compact={true}
                  isGenerating={isGenerating || isGeneratingCode}
                  generatingStep={generatingStep}
                  sparkCode={currentSparkCode || activeMessage?.sparkCode}
                  storyboard={currentStoryboard || activeMessage?.storyboard}
                  topic={activeMessage?.text || input}
                  onRetry={handleRetrySpark}
                  errorMessage={sparkError}
                  onReady={handlePreviewReady}
                  onError={handlePreviewError}
                  onExportMP4={() => setIsExportModalOpen(true)}
                  onTogglePlay={() => setIsPlaying((prev) => !prev)}
                  onSelectBeat={(idx) => setActiveBeat(idx)}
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
            </div>

            <div className="mt-3 flex gap-2 overflow-x-auto pb-1 scrollbar-none">
              {currentBeats.map((beat, index) => {
                const isActive = index === activeBeat;
                return (
                  <button
                    key={beat.id ?? index}
                    onClick={() => setActiveBeat(index)}
                    className={`shrink-0 px-3.5 py-2 rounded-full border mono text-[11px] font-bold transition cursor-pointer ${
                      isActive
                        ? "bg-[#D5FF40] text-[#0A0B0E] border-[#D5FF40]"
                        : "bg-[#0A0B0E] border-[#2A2E3D] text-white hover:bg-[#1C1F2B]"
                    }`}
                  >
                    {beat.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

