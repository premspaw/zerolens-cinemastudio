import React from "react";
import { Play, Pause, ImageDown, Trash2, Film, Clock, ChevronDown, Loader2 } from "lucide-react";
import PreviewCard from "../stages/PreviewCard";
import { useGalleryShareFile } from "../utils/mobileGallerySave";
import {
  TEMPLATES,
  type ChatMessageItem,
  type Beat,
  type FormatType,
  type TimingType,
  type VoiceType,
  type VideoAspectRatio,
} from "../types";
import type { GalleryClipItem } from "../lib/pipeline-b/explainer-canvas-renderer";
import { getApiUrl } from "../../../config/apiConfig";

export interface StudioMobilePreviewGalleryTabProps {
  activeMessage: ChatMessageItem | null;
  messages: ChatMessageItem[];
  aspectRatio: VideoAspectRatio;
  currentBeats: Beat[];
  activeBeat: number;
  setActiveBeat: React.Dispatch<React.SetStateAction<number>>;
  isPlaying: boolean;
  setIsPlaying: React.Dispatch<React.SetStateAction<boolean>>;
  format: FormatType;
  voice: VoiceType;
  timing: TimingType;
  currentTheme: any;
  isGenerating: boolean;
  isGeneratingCode: boolean;
  generatingStep: string;
  currentSparkCode: string;
  currentStoryboard: any;
  input: string;
  sparkError?: string;
  handleRetrySpark: () => void;
  handlePreviewReady: (code: string) => void;
  handlePreviewError: (err: string) => void;
  setIsExportModalOpen: (open: boolean) => void;
  triggerUserDownload: (url: string, filename: string, title?: string) => void;
  galleryClips: GalleryClipItem[];
  setGalleryClips: React.Dispatch<React.SetStateAction<GalleryClipItem[]>>;
  galleryFolderName: string;
  galleryFolderInputRef: React.RefObject<HTMLInputElement | null>;
  galleryFilesInputRef: React.RefObject<HTMLInputElement | null>;
  editFileInputRef: React.RefObject<HTMLInputElement | null>;
  studioMode: "create" | "autoEdit";
  autoEditTemplate: string;
  onSetStudioMode: (mode: "create" | "autoEdit") => void;
  onSetAutoEditTemplate: (t: any) => void;
  onSelectHistoryItem: (id: string) => void;
  onDeleteHistoryItem: (id: string) => void;
  onNewReel: () => void;
  onSwitchToChatTab: () => void;
  handleApproveCuts: (msg: any) => void;
  handleRecreateSingleScene: (
    msg: any,
    sceneIdx: number,
    instruction: string,
    customStart?: number,
    customEnd?: number,
    visualStyle?: string
  ) => Promise<void>;
  soundEffectsEnabled?: boolean;
  onVideoFinalized?: (url: string) => void;
  onSoundTrackGenerated?: (track: any) => void;
}

function formatShortReelTitle(message: ChatMessageItem): string {
  const explicitTitle =
    message.storyboard?.title ||
    message.audioStory?.title ||
    message.proceduralStory?.title;
  const raw = String(explicitTitle || message.topic || message.text || "Studio Reel")
    .replace(/\*\*/g, "")
    .replace(/^✨\s*/, "")
    .split(/\r?\n/)[0]
    .trim();
  if (!raw) return "Studio Reel";
  return raw.length > 36 ? `${raw.slice(0, 36).trim()}…` : raw;
}

export default function StudioMobilePreviewGalleryTab({
  activeMessage,
  messages,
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
  triggerUserDownload,
  galleryClips,
  onSelectHistoryItem,
  onDeleteHistoryItem,
  onSwitchToChatTab,
  handleRecreateSingleScene,
  soundEffectsEnabled,
  onSoundTrackGenerated,
  onVideoFinalized,
}: StudioMobilePreviewGalleryTabProps) {
  const scrollContainerRef = React.useRef<HTMLDivElement | null>(null);
  const historySectionRef = React.useRef<HTMLDivElement | null>(null);

  const messageHasPreview = React.useCallback((m: ChatMessageItem | null | undefined) => {
    if (!m) return false;
    return Boolean(
      (Array.isArray(m.beats) && m.beats.length > 0) ||
        m.sparkCode ||
        m.renderedVideoUrl ||
        m.storyboard ||
        m.videoUrl ||
        m.finalDownloadUrl ||
        m.audioStory ||
        m.proceduralStory ||
        m.editPlan
    );
  }, []);

  const validReels = React.useMemo(() => {
    return messages
      .filter(
        (m) =>
          m.role === "assistant" &&
          (m.topic ||
            (Array.isArray(m.beats) && m.beats.length > 0) ||
            m.sparkCode ||
            m.renderedVideoUrl ||
            m.storyboard ||
            m.audioStory ||
            m.proceduralStory ||
            m.videoUrl ||
            m.finalDownloadUrl)
      )
      .slice()
      .reverse();
  }, [messages]);

  const effectiveMessage = React.useMemo(() => {
    if (messageHasPreview(activeMessage)) return activeMessage;
    return validReels[0] || activeMessage || null;
  }, [activeMessage, validReels, messageHasPreview]);

  const effectiveBeats =
    currentBeats.length > 0
      ? currentBeats
      : Array.isArray(effectiveMessage?.beats)
      ? effectiveMessage!.beats!
      : [];

  const effectiveSparkCode = currentSparkCode || effectiveMessage?.sparkCode || "";
  const effectiveStoryboard = currentStoryboard || effectiveMessage?.storyboard;

  const hasActivePreview =
    effectiveBeats.length > 0 ||
    messageHasPreview(effectiveMessage) ||
    isGenerating ||
    isGeneratingCode;

  const activeTitle = effectiveMessage ? formatShortReelTitle(effectiveMessage) : "Active Reel";

  const isPipelineBReel = Boolean(
    effectiveMessage?.pipeline === "pipeline-b" ||
    effectiveMessage?.pipelineBRunId ||
    effectiveMessage?.editPlan?.runId ||
    effectiveMessage?.editPlan?.planId
  );

  const directReadyMediaUrl = React.useMemo(() => {
    if (isPipelineBReel && !effectiveMessage?.audioStory?.finalVideoUrl) {
      return "";
    }
    const raw =
      effectiveMessage?.renderedVideoUrl ||
      effectiveMessage?.audioStory?.finalVideoUrl ||
      (!isPipelineBReel ? effectiveMessage?.finalDownloadUrl : "") ||
      "";
    if (!raw) return "";
    return raw.startsWith("/api/") ? getApiUrl(raw) : raw;
  }, [effectiveMessage, isPipelineBReel]);

  const directMediaFilename = `${activeTitle.replace(/[^a-zA-Z0-9_-]/g, "_") || "ZeroEdits_Reel"}.mp4`;
  const directGalleryShare = useGalleryShareFile(
    directReadyMediaUrl || null,
    directMediaFilename,
    Boolean(directReadyMediaUrl && !isGenerating && !isGeneratingCode),
    activeTitle
  );

  const handleSaveToGalleryClick = () => {
    if (effectiveMessage?.id) {
      onSelectHistoryItem(effectiveMessage.id);
    }
    if (directReadyMediaUrl) {
      if (directGalleryShare.canShareFiles || directGalleryShare.isMobile) {
        void directGalleryShare.saveToGallery();
        return;
      }
      triggerUserDownload(
        directReadyMediaUrl,
        directMediaFilename,
        activeTitle
      );
      return;
    }
    if (
      effectiveMessage?.pipeline === "pipeline-b" ||
      effectiveMessage?.pipelineBRunId ||
      effectiveMessage?.editPlan?.runId ||
      effectiveMessage?.editPlan?.planId
    ) {
      const targetRunId =
        effectiveMessage?.pipelineBRunId ||
        effectiveMessage?.editPlan?.runId ||
        effectiveMessage?.editPlan?.planId ||
        undefined;
      const exportEvent = new CustomEvent("export-pipeline-b-mp4", {
        detail: { runId: targetRunId, handled: false },
      });
      window.dispatchEvent(exportEvent);
      if (exportEvent.detail?.handled) {
        return;
      }
      setIsExportModalOpen(true);
      return;
    }
    setIsExportModalOpen(true);
  };

  return (
    <div
      ref={scrollContainerRef}
      className="lg:hidden flex-1 min-h-0 flex flex-col bg-[#08090D] overflow-y-auto overflow-x-hidden overscroll-contain custom-scrollbar relative"
    >
      {/* FIRST VIEW (100% of visible screen): Complete Video Preview + Action Bar in One Clear Sight */}
      <div
        className="h-full min-h-full shrink-0 flex flex-col px-2.5 pt-2 pb-2 gap-2"
        style={
          {
            "--preview-video-max-h": "calc(100dvh - 268px)",
          } as React.CSSProperties
        }
      >
        {/* Compact Back to Chat & Edit Header */}
        <div className="flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={onSwitchToChatTab}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#EAFF8A]/70 bg-gradient-to-b from-[#DDFB58] via-[#C8F135] to-[#94BC12] text-[#08090C] text-[11.5px] font-extrabold shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_3px_0_#5C7A06] active:translate-y-[2px] transition-all cursor-pointer"
          >
            <span>← Chat &amp; Edit</span>
          </button>
          <span className="truncate font-mono text-[10.5px] text-white/55 flex-1 text-right">
            {activeTitle}
          </span>
          {validReels.length > 0 && (
            <button
              type="button"
              onClick={() =>
                historySectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
              }
              className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[#222736] bg-[#10131C] text-[10px] font-mono text-[#A8B1C7] active:scale-95 transition cursor-pointer"
              title="Jump to History"
            >
              <Clock size={11} className="text-[#D5FF40]" />
              <span>{validReels.length}</span>
              <ChevronDown size={11} />
            </button>
          )}
        </div>

        {/* 1. VIDEO PREVIEW STAGE — Fits complete video in one clear sight with zero internal scrolling */}
        <div className="flex-1 min-h-0 flex flex-col rounded-2xl border border-[#222736] bg-[#0B0D13] p-2 shadow-[0_16px_40px_rgba(0,0,0,0.65)]">
          <div
            className={`relative w-full mx-auto flex-1 min-h-0 rounded-xl overflow-hidden border border-[#1E2330] bg-[#050608] flex flex-col items-center justify-center p-1.5 ${
              (effectiveMessage?.aspectRatio || aspectRatio) === "16:9"
                ? "aspect-video my-auto flex-none max-h-full"
                : ""
            }`}
          >
            {hasActivePreview ? (
              <div className="w-full flex items-center justify-center">
                <PreviewCard
                  aspectRatio={effectiveMessage?.aspectRatio || aspectRatio}
                  beats={effectiveBeats}
                  activeBeat={activeBeat}
                  onSelectBeat={(idx) => {
                    setActiveBeat(idx);
                    setIsPlaying(true);
                  }}
                  isPlaying={isPlaying}
                  onTogglePlay={() => setIsPlaying((p) => !p)}
                  format={
                    effectiveMessage?.format && effectiveMessage.format !== "auto"
                      ? effectiveMessage.format
                      : format === "auto"
                      ? "procedural"
                      : format
                  }
                  voice={effectiveMessage?.voice || voice}
                  timing={effectiveMessage?.timing || timing}
                  theme={
                    effectiveMessage?.theme ||
                    (effectiveMessage?.format &&
                    effectiveMessage.format !== "auto" &&
                    TEMPLATES[effectiveMessage.format]
                      ? TEMPLATES[effectiveMessage.format]
                      : currentTheme || TEMPLATES.procedural)
                  }
                  isGenerating={
                    isGenerating ||
                    isGeneratingCode ||
                    effectiveMessage?.generationStatus === "storyboarding" ||
                    effectiveMessage?.generationStatus === "rendering"
                  }
                  generatingStep={generatingStep}
                  sparkCode={effectiveSparkCode}
                  storyboard={effectiveStoryboard}
                  topic={
                    effectiveMessage?.topic ||
                    effectiveMessage?.text ||
                    input ||
                    "Studio Reel"
                  }
                  errorMessage={sparkError}
                  onRetry={handleRetrySpark}
                  onReady={() => handlePreviewReady(effectiveSparkCode)}
                  onError={handlePreviewError}
                  voiceTracks={effectiveMessage?.voiceTracks}
                  videoUrl={effectiveMessage?.videoUrl}
                  finalDownloadUrl={effectiveMessage?.finalDownloadUrl}
                  renderedVideoUrl={effectiveMessage?.renderedVideoUrl}
                  onVideoFinalized={onVideoFinalized}
                  editPlan={effectiveMessage?.editPlan}
                  audioStory={effectiveMessage?.audioStory}
                  proceduralStory={effectiveMessage?.proceduralStory}
                  onExportMP4={() => setIsExportModalOpen(true)}
                  galleryClips={galleryClips}
                  soundEffectsUrl={soundEffectsEnabled ? effectiveMessage?.soundEffectsTrack?.url : undefined}
                  soundEffectsEnabled={soundEffectsEnabled}
                  onRecreateScene={
                    effectiveMessage
                      ? (sceneIdx: number, instruction: string, visualStyle?: string) =>
                          handleRecreateSingleScene(
                            effectiveMessage,
                            sceneIdx,
                            instruction,
                            undefined,
                            undefined,
                            visualStyle || "auto"
                          )
                      : undefined
                  }
                />
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center text-center px-4 py-8">
                <div className="w-11 h-11 rounded-2xl bg-[#14161D] border border-[#2A2E3D] flex items-center justify-center mb-2.5 text-[#D5FF40]">
                  <Film size={20} />
                </div>
                <p className="text-xs font-bold text-white">No video selected</p>
                <button
                  type="button"
                  onClick={onSwitchToChatTab}
                  className="mt-3 px-4 py-1.5 rounded-full bg-[#D5FF40] text-[#0A0B0E] text-[11px] font-bold cursor-pointer"
                >
                  Create in Chat
                </button>
              </div>
            )}
          </div>

          {/* 2. DOWNLOAD BAR */}
          {hasActivePreview && (
            <div className="mt-2 flex items-center justify-between gap-2 shrink-0">
              <button data-zl-action="play"
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                className="h-9 px-3.5 rounded-xl bg-[#141722] border border-[#262B3D] text-white text-xs font-bold inline-flex items-center gap-2 active:scale-95 transition cursor-pointer shrink-0"
              >
                {isPlaying ? (
                  <Pause size={13} />
                ) : (
                  <Play size={13} className="fill-current" />
                )}
                <span>{isPlaying ? "Pause" : "Play"}</span>
              </button>

              <button
                type="button"
                onClick={handleSaveToGalleryClick}
                disabled={
                  isGenerating ||
                  isGeneratingCode ||
                  directGalleryShare.isSharing ||
                  (Boolean(directReadyMediaUrl) && directGalleryShare.isPreparing && !directGalleryShare.isPrepared)
                }
                className="h-9 flex-1 rounded-xl bg-[#D5FF40] hover:bg-[#C0EC2B] text-[#0A0B0E] text-xs font-extrabold inline-flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(213,255,64,0.28)] active:scale-[0.98] transition cursor-pointer disabled:opacity-40"
              >
                {directGalleryShare.isSharing || (Boolean(directReadyMediaUrl) && directGalleryShare.isPreparing && !directGalleryShare.isPrepared) ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <ImageDown size={14} />
                )}
                <span>
                  {directGalleryShare.isSharing
                    ? "Opening Gallery..."
                    : Boolean(directReadyMediaUrl) && directGalleryShare.isPreparing && !directGalleryShare.isPrepared
                    ? "Preparing Gallery..."
                    : "Save to Gallery"}
                </span>
              </button>
            </div>
          )}
          {directGalleryShare.feedback && (
            <p className="mt-1 text-center text-[10.5px] text-[#D5FF40] shrink-0">
              {directGalleryShare.feedback}
            </p>
          )}
        </div>
      </div>

      {/* 3. HISTORY SECTION — Pushed cleanly below the first-view video stage */}
      <div
        ref={historySectionRef}
        className="shrink-0 px-2.5 pt-2 pb-5"
      >
        <div className="rounded-2xl border border-[#222736] bg-[#0B0D13] p-3">
          <div className="flex items-center justify-between mb-2.5">
            <div className="flex items-center gap-2 text-[#949EBA]">
              <Clock size={13} className="text-[#D5FF40]" />
              <span className="mono text-[10.5px] font-bold uppercase tracking-wider text-white">
                History
              </span>
              {validReels.length > 0 && (
                <span className="mono text-[10px] px-1.5 py-0.5 rounded-md bg-white/[0.06] text-[#8E97B0]">
                  {validReels.length}
                </span>
              )}
            </div>
            <span className="mono text-[9.5px] text-[#647087]">Tap to preview</span>
          </div>

          {validReels.length === 0 ? (
            <p className="text-[11px] text-[#647087] py-4 text-center">
              No reels in history yet.
            </p>
          ) : (
            <div className="space-y-1.5">
              {validReels.map((reel) => {
                const isSelected = effectiveMessage?.id === reel.id;
                const title = formatShortReelTitle(reel);
                return (
                  <div
                    key={reel.id}
                    onClick={() => {
                      onSelectHistoryItem(reel.id);
                      setIsPlaying(true);
                      scrollContainerRef.current?.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    className={`flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl border transition cursor-pointer ${
                      isSelected
                        ? "bg-[#D5FF40]/12 border-[#D5FF40]"
                        : "bg-[#12151F] border-[#1F2433] hover:border-[#2E354B]"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span data-zl-action={isSelected ? "play" : undefined}
                        className={`w-7 h-7 rounded-lg grid place-items-center shrink-0 ${
                          isSelected
                            ? "bg-[#D5FF40] text-[#0A0B0E]"
                            : "bg-[#0A0B0E] text-[#C0C2B8] border border-[#262B3D]"
                        }`}
                      >
                        <Play size={11} className="fill-current ml-0.5" />
                      </span>
                      <p
                        className={`text-xs font-semibold truncate ${
                          isSelected ? "text-[#D5FF40]" : "text-white"
                        }`}
                      >
                        {title}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteHistoryItem(reel.id);
                      }}
                      className="p-1.5 text-[#647087] hover:text-rose-400 rounded-lg shrink-0 cursor-pointer"
                      title="Delete reel"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
