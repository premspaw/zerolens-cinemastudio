import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Code2,
  Play,
  FileCode,
  RotateCcw,
  Copy,
  Check,
  Download,
  Video,
  X,
  Disc3,
  Pause,
} from "lucide-react";
import SparkLiveRunner from "../stages/SparkLiveRunner";
import TalkingHeadExplainerStage from "../stages/TalkingHeadExplainerStage";
import CinematicStoryStage from "../stages/CinematicStoryStage";
import type { ChatMessageItem, Beat, TimingType, VideoAspectRatio, ThemeConfig } from "../types";
import type { GalleryClipItem } from "../lib/pipeline-b/explainer-canvas-renderer";

export interface StudioCodeModalProps {
  isOpen: boolean;
  onClose: () => void;
  isFullReelMode: boolean;
  codeModalBeat: Beat | null;
  timing: TimingType;
  currentBeats: Beat[];
  modalTab: "preview" | "code";
  setModalTab: (tab: "preview" | "code") => void;
  isGeneratingCode: boolean;
  codeModalContent: string;
  isCodeCopied: boolean;
  handleCopyCode: () => void;
  handleDownloadCode: () => void;
  replayKey: number;
  setReplayKey: React.Dispatch<React.SetStateAction<number>>;
  activeMessage: ChatMessageItem | null;
  aspectRatio: VideoAspectRatio;
  currentStoryboard?: any;
  currentSparkCode?: string;
  currentTheme: ThemeConfig;
  sparkError?: string;
  handleRetrySpark: () => void;
  handlePreviewReady?: () => void;
  handlePreviewError?: (err: string) => void;
  setIsExportModalOpen: (open: boolean) => void;
  input: string;
  regeneratedSceneCode?: string;
  regeneratedSceneDuration: number;
  galleryClips: GalleryClipItem[];
  handleRecreateSingleScene: (
    msg: any,
    sceneIdx: number,
    instruction: string,
    customStart?: number,
    customEnd?: number,
    visualStyle?: string
  ) => Promise<void>;
  modalActiveBeatIndex: number;
  setModalActiveBeatIndex: (idx: number) => void;
  modalElapsed: number;
  setModalElapsed: (val: number) => void;
  isModalPlaying: boolean;
  setIsModalPlaying: React.Dispatch<React.SetStateAction<boolean>>;
  triggerUserDownload: (url: string, filename: string, title?: string) => void;
}

export default function StudioCodeModal({
  isOpen,
  onClose,
  isFullReelMode,
  codeModalBeat,
  timing,
  currentBeats,
  modalTab,
  setModalTab,
  isGeneratingCode,
  codeModalContent,
  isCodeCopied,
  handleCopyCode,
  handleDownloadCode,
  replayKey,
  setReplayKey,
  activeMessage,
  aspectRatio,
  currentStoryboard,
  currentSparkCode,
  currentTheme,
  sparkError,
  handleRetrySpark,
  handlePreviewReady,
  handlePreviewError,
  setIsExportModalOpen,
  input,
  regeneratedSceneCode,
  regeneratedSceneDuration,
  galleryClips,
  handleRecreateSingleScene,
  modalActiveBeatIndex,
  setModalActiveBeatIndex,
  modalElapsed,
  setModalElapsed,
  isModalPlaying,
  setIsModalPlaying,
  triggerUserDownload,
}: StudioCodeModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-md animate-fade-in">
      <div className="w-full max-w-4xl max-h-[92vh] bg-[#14161D] border border-[#2A2E3D] rounded-[26px] shadow-2xl flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-5 py-3.5 border-b border-[#2A2E3D] flex flex-wrap items-center justify-between gap-3 bg-[#0A0B0E]/80">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-[#D5FF40] grid place-items-center text-[#0A0B0E] shrink-0 shadow-sm font-bold">
              <Code2 size={17} />
            </div>
            <div>
              <div className="serif text-[19px] font-bold leading-none text-white">
                {isFullReelMode
                  ? `<FullReel${timing} /> Complete Video Reel`
                  : codeModalBeat
                  ? `<Beat${codeModalBeat.id} /> Component`
                  : "React Component"}
              </div>
              <div className="mono text-[11px] text-[#C0C2B8] mt-1">
                {isFullReelMode
                  ? `Full ${timing} video • All ${currentBeats.length} beats sequenced • 60fps`
                  : "Gemini 4 Argon • 9:16 reel"}
              </div>
            </div>
          </div>

          {/* View Switcher Tabs */}
          <div className="flex items-center bg-[#0A0B0E] p-1 rounded-full border border-[#2A2E3D]">
            <button
              onClick={() => setModalTab("preview")}
              className={`px-3.5 py-1.5 rounded-full mono text-[12px] font-bold transition flex items-center gap-1.5 cursor-pointer ${
                modalTab === "preview"
                  ? "bg-[#D5FF40] text-[#0A0B0E] shadow-sm"
                  : "text-[#C0C2B8] hover:text-white"
              }`}
            >
              <Play size={13} />
              <span>Live Animation</span>
            </button>
            <button
              onClick={() => setModalTab("code")}
              className={`px-3.5 py-1.5 rounded-full mono text-[12px] font-bold transition flex items-center gap-1.5 cursor-pointer ${
                modalTab === "code"
                  ? "bg-[#D5FF40] text-[#0A0B0E] shadow-sm"
                  : "text-[#C0C2B8] hover:text-white"
              }`}
            >
              <FileCode size={13} />
              <span>JSX Code</span>
            </button>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2">
            {modalTab === "preview" && (
              <button
                onClick={() => setReplayKey((k) => k + 1)}
                className="px-3 py-1.5 rounded-full border border-[#2A2E3D] bg-[#14161D] hover:bg-[#1C1F2B] mono text-[12px] flex items-center gap-1.5 transition active:scale-95 shadow-sm text-white cursor-pointer"
                title="Replay animation with spring physics"
              >
                <RotateCcw size={13} className="text-[#D5FF40]" />
                <span className="hidden sm:inline">Replay</span>
              </button>
            )}

            <button
              onClick={handleCopyCode}
              disabled={
                isGeneratingCode ||
                !codeModalContent ||
                codeModalContent.startsWith("// Connecting")
              }
              className="px-3 py-1.5 rounded-full border border-[#2A2E3D] bg-[#14161D] hover:bg-[#1C1F2B] mono text-[12px] flex items-center gap-1.5 transition active:scale-95 shadow-sm text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              {isCodeCopied ? (
                <Check size={13} className="text-emerald-400" />
              ) : (
                <Copy size={13} />
              )}
              <span>{isCodeCopied ? "Copied" : "Copy JSX"}</span>
            </button>

            <button
              onClick={handleDownloadCode}
              disabled={
                isGeneratingCode ||
                !codeModalContent ||
                codeModalContent.startsWith("// Connecting")
              }
              title="Download raw React/TSX source code"
              className="px-3 py-1.5 rounded-full bg-[#0A0B0E] border border-[#2A2E3D] text-[#A2A8B4] hover:text-white mono text-[12px] flex items-center gap-1.5 hover:bg-[#1C1F2B] transition active:scale-95 shadow-2xs disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <FileCode size={13} />
              <span>Source .tsx</span>
            </button>

            <button
              onClick={() => {
                if (activeMessage?.audioStory) {
                  if (activeMessage.audioStory.finalVideoUrl) {
                    const filename = `${(
                      activeMessage.audioStory.title || "Story_Reel"
                    ).replace(/[^a-zA-Z0-9_-]/g, "_")}.mp4`;
                    triggerUserDownload(
                      `${activeMessage.audioStory.finalVideoUrl}&download=1`,
                      filename,
                      activeMessage.audioStory.title
                    );
                  } else {
                    window.dispatchEvent(new CustomEvent("export-audio-story-mp4"));
                  }
                } else if (
                  activeMessage?.pipeline === "pipeline-b" ||
                  activeMessage?.videoUrl ||
                  activeMessage?.finalDownloadUrl
                ) {
                  window.dispatchEvent(new CustomEvent("export-pipeline-b-mp4"));
                } else {
                  setIsExportModalOpen(true);
                }
              }}
              disabled={isGeneratingCode}
              className="px-3.5 py-1.5 rounded-full bg-[#D5FF40] hover:bg-[#C0EC2B] text-[#0A0B0E] mono text-[12px] font-bold flex items-center gap-1.5 hover:brightness-105 transition active:scale-95 shadow-sm disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              title={`Render and Download ${
                activeMessage?.aspectRatio === "16:9" ? "1920x1080" : "1080x1920"
              } MP4 Reel`}
            >
              <Download size={13} />
              <span>Download MP4 Reel</span>
            </button>

            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-[#0A0B0E] hover:bg-[#1C1F2B] grid place-items-center transition active:scale-95 ml-1 text-white cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-auto bg-[#0A0B0E]/60 p-4 sm:p-6 flex items-center justify-center">
          {isGeneratingCode ? (
            <div className="py-20 flex flex-col items-center justify-center gap-4 text-center">
              <div className="w-14 h-14 rounded-full bg-[rgba(213,255,64,0.15)] border-2 border-[#D5FF40] grid place-items-center relative">
                <Disc3 size={28} className="animate-spin text-[#D5FF40]" />
                <span className="w-2 h-2 rounded-full bg-[#D5FF40] animate-ping absolute" />
              </div>
              <div className="serif text-[22px] text-white font-bold tracking-tight">
                Gemini 4 Argon Synthesizing & Stitching All {currentBeats.length} Beats
              </div>
              <div className="mono text-[11px] text-[#C0C2B8] max-w-md leading-relaxed">
                Stitching all beats into a continuous video reel.
                Holding preview until all clips are synthesized and stitched together...
              </div>
              <div className="w-48 bg-[#1C1F2B] h-1.5 rounded-full overflow-hidden mt-2">
                <motion.div
                  animate={{ x: ["-100%", "100%"] }}
                  transition={{ repeat: Infinity, duration: 1.2, ease: "linear" }}
                  className="w-1/2 h-full bg-[#D5FF40]"
                />
              </div>
            </div>
          ) : modalTab === "preview" ? (
            (() => {
              const totalSec =
                Math.max(
                  Number(currentStoryboard?.duration) || 0,
                  Number(activeMessage?.storyboard?.duration) || 0,
                  ...currentBeats.map((beat) => Number(beat.end) || 0),
                  ...(activeMessage?.voiceTracks || []).map(
                    (track) => Number(track.duration) || 0
                  )
                ) ||
                Number((activeMessage?.timing || timing).replace("s", "")) ||
                15;
              const numBeatsCount = currentBeats.length || 6;
              const currentModalBeat =
                currentBeats[modalActiveBeatIndex] || currentBeats[0];

              const sparkCodeToRun =
                codeModalContent || currentSparkCode || activeMessage?.sparkCode;

              if (activeMessage?.audioStory) {
                return (
                  <div className="w-full max-w-[360px] flex flex-col items-center">
                    <CinematicStoryStage
                      audioUrl={activeMessage.audioStory.audioUrl}
                      finalVideoUrl={activeMessage.audioStory.finalVideoUrl}
                      scenes={activeMessage.audioStory.scenes}
                      words={activeMessage.audioStory.words}
                      duration={activeMessage.audioStory.duration}
                      topic={
                        activeMessage.audioStory.title ||
                        activeMessage.text ||
                        input
                      }
                      style={activeMessage.audioStory.style}
                      runId={activeMessage.audioStory.runId}
                      aspectRatio={
                        activeMessage.audioStory.aspectRatio || aspectRatio
                      }
                    />
                  </div>
                );
              }

              if (regeneratedSceneCode) {
                return (
                  <div className="w-full max-w-[360px] flex flex-col items-center">
                    <SparkLiveRunner
                      code={regeneratedSceneCode}
                      duration={regeneratedSceneDuration}
                      previewCropRatio={aspectRatio}
                      replayKey={replayKey}
                      theme={activeMessage?.storyboard?.theme || currentTheme}
                      storyboard={activeMessage?.storyboard}
                      topic={
                        activeMessage?.beats?.[
                          codeModalBeat?.id ? Number(codeModalBeat.id) - 1 : 0
                        ]?.script ||
                        activeMessage?.text ||
                        input
                      }
                      showControls={true}
                      onReady={handlePreviewReady}
                      onError={handlePreviewError}
                    />
                  </div>
                );
              }

              if (activeMessage?.videoUrl || activeMessage?.finalDownloadUrl) {
                return (
                  <div className="w-full max-w-[360px] flex flex-col items-center">
                    <TalkingHeadExplainerStage
                      cleanVideoUrl={activeMessage.videoUrl}
                      finalVideoUrl={activeMessage.finalDownloadUrl}
                      runId={
                        activeMessage?.pipelineBRunId ||
                        activeMessage?.editPlan?.runId ||
                        activeMessage?.editPlan?.planId
                      }
                      editPlan={activeMessage.editPlan}
                      beats={currentBeats}
                      topic={activeMessage.text || input}
                      previewCropRatio={activeMessage?.aspectRatio || aspectRatio}
                      galleryClips={
                        activeMessage?.editPlan?.templateId === "gallery"
                          ? galleryClips
                          : []
                      }
                      onRecreateScene={(sceneIdx, instruction, visualStyle) =>
                        handleRecreateSingleScene(
                          activeMessage,
                          sceneIdx,
                          instruction,
                          undefined,
                          undefined,
                          visualStyle
                        )
                      }
                    />
                  </div>
                );
              }

              if (
                sparkError ||
                (sparkCodeToRun && !sparkCodeToRun.startsWith("// Connecting"))
              ) {
                return (
                  <div className="w-full max-w-[360px] flex flex-col items-center">
                    <div className="w-full aspect-[9/16] rounded-[28px] border-2 border-[#2A2E3D] shadow-[0_28px_60px_-16px_rgba(0,0,0,0.5)] overflow-hidden relative bg-[#0A0B0E]">
                      <SparkLiveRunner
                        code={sparkCodeToRun || ""}
                        duration={totalSec}
                        previewCropRatio={aspectRatio}
                        replayKey={replayKey}
                        theme={currentTheme}
                        storyboard={currentStoryboard || activeMessage?.storyboard}
                        topic={activeMessage?.text || input}
                        showControls={true}
                        onRetry={handleRetrySpark}
                        errorMessage={sparkError}
                        onReady={handlePreviewReady}
                        onError={handlePreviewError}
                        onExportMP4={() => setIsExportModalOpen(true)}
                      />
                    </div>
                  </div>
                );
              }

              return (
                <div className="w-full max-w-[360px] flex flex-col items-center">
                  {/* Phone Bezel */}
                  <div className="w-full aspect-[9/16] bg-[#14161D] rounded-[28px] border-2 border-[#2A2E3D] shadow-[0_28px_60px_-16px_rgba(0,0,0,0.5)] overflow-hidden relative flex flex-col justify-between p-5">
                    {/* Top Scrubber */}
                    <div className="z-10 pt-1">
                      <div className="flex items-center justify-between text-[#C0C2B8] mono text-[10px] uppercase tracking-wider mb-2">
                        <span className="font-semibold text-white flex items-center gap-1.5">
                          <span
                            className={`w-2 h-2 rounded-full ${
                              isModalPlaying
                                ? "bg-[#D5FF40] animate-pulse"
                                : "bg-[#999]"
                            }`}
                          />
                          <span>{timing} STITCHED REEL</span>
                        </span>
                        <span className="text-white font-bold">
                          0:{modalElapsed.toFixed(1).padStart(4, "0")} / 0:
                          {totalSec.toFixed(1)}s
                        </span>
                      </div>

                      {/* Multi-segment tracker */}
                      <div className="flex gap-1.5 w-full">
                        {currentBeats.map((b, i) => {
                          const isActive = i === modalActiveBeatIndex;
                          const isPast = i < modalActiveBeatIndex;
                          const segStart =
                            typeof b.start === "number" ? b.start : 0;
                          const segEnd =
                            typeof b.end === "number" ? b.end : totalSec;
                          const segDuration = Math.max(0.1, segEnd - segStart);
                          const segProgress = isActive
                            ? Math.min(
                                100,
                                Math.max(
                                  0,
                                  ((modalElapsed - segStart) / segDuration) * 100
                                )
                              )
                            : isPast
                            ? 100
                            : 0;

                          return (
                            <div
                              key={b.id ?? i}
                              onClick={() => {
                                setModalActiveBeatIndex(i);
                                setModalElapsed(
                                  typeof b.start === "number" ? b.start : 0
                                );
                              }}
                              className={`h-[4px] flex-1 rounded-full overflow-hidden cursor-pointer ${
                                isActive
                                  ? "bg-[rgba(213,255,64,0.15)] border border-[#D5FF40]"
                                  : isPast
                                  ? "bg-[#D5FF40]/40"
                                  : "bg-[#1C1F2B]"
                              }`}
                              title={`Seek to Beat ${i + 1} (${segStart}s)`}
                            >
                              <div
                                className="h-full bg-[#D5FF40] transition-all duration-100 ease-linear"
                                style={{ width: `${segProgress}%` }}
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Animated Beat Content */}
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={`modal-card-${modalActiveBeatIndex}-${replayKey}`}
                        initial={{ y: 40, opacity: 0, scale: 0.94 }}
                        animate={{ y: [0, -6, 0], opacity: 1, scale: 1 }}
                        exit={{ y: -40, opacity: 0, scale: 0.95 }}
                        transition={{
                          opacity: { duration: 0.25 },
                          scale: { type: "spring", damping: 20, stiffness: 200 },
                          y: {
                            duration: 3.2,
                            repeat: Infinity,
                            ease: "easeInOut",
                            delay: 0.25,
                          },
                        }}
                        className="my-auto flex flex-col items-center text-center w-full px-2"
                      >
                        <motion.div
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          transition={{
                            type: "spring",
                            damping: 20,
                            stiffness: 200,
                            delay: 0.1,
                          }}
                          className="px-3.5 py-1 rounded-full bg-[#D5FF40] text-[#0A0B0E] mono text-[10px] font-bold tracking-widest uppercase mb-4 shadow-sm flex items-center gap-1.5"
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-[#0A0B0E] animate-pulse inline-block" />
                          <span>
                            {currentModalBeat?.role ||
                              currentModalBeat?.label ||
                              "HOOK"}{" "}
                            • 0{modalActiveBeatIndex + 1}
                          </span>
                        </motion.div>

                        <div className="relative w-20 h-20 flex items-center justify-center mb-4">
                          <motion.div
                            animate={{ rotate: 360 }}
                            transition={{
                              duration: 16,
                              repeat: Infinity,
                              ease: "linear",
                            }}
                            className="absolute inset-0 rounded-full border-2 border-dashed border-[#D5FF40]/40"
                          />
                          <motion.div
                            animate={{ scale: [1, 1.08, 1] }}
                            transition={{
                              duration: 2.2,
                              repeat: Infinity,
                              ease: "easeInOut",
                            }}
                            className="w-16 h-16 rounded-full bg-[rgba(213,255,64,0.15)] border-2 border-[#D5FF40] flex items-center justify-center text-[28px] shadow-[0_8px_20px_rgba(213,255,64,0.25)] relative"
                          >
                            <motion.span
                              animate={{ y: [-2, 2, -2], rotate: [-3, 3, -3] }}
                              transition={{
                                duration: 2.5,
                                repeat: Infinity,
                                ease: "easeInOut",
                              }}
                            >
                              {modalActiveBeatIndex === 0
                                ? "🌱"
                                : modalActiveBeatIndex === 1
                                ? "💧"
                                : modalActiveBeatIndex === 2
                                ? "☀️"
                                : modalActiveBeatIndex === 3
                                ? "🌿"
                                : modalActiveBeatIndex === 4
                                ? "🌸"
                                : "☕"}
                            </motion.span>
                          </motion.div>
                        </div>

                        <h2 className="serif text-[24px] sm:text-[28px] leading-[1.08] text-white tracking-tight font-bold">
                          {currentModalBeat?.script ||
                            currentModalBeat?.text ||
                            "Now Edit Reels with AI"}
                        </h2>

                        {currentModalBeat?.visualDesc && (
                          <div className="mt-3 px-3 py-1.5 rounded-[10px] bg-[#0A0B0E] border border-[#2A2E3D] mono text-[10px] text-[#C0C2B8] leading-tight">
                            <span className="text-[#D5FF40] font-semibold mr-1">
                              Visual:
                            </span>
                            {currentModalBeat.visualDesc}
                          </div>
                        )}
                      </motion.div>
                    </AnimatePresence>

                    {/* Bottom Timing Switcher */}
                    <div className="z-10 pt-2 border-t border-[#2A2E3D] flex items-center justify-between">
                      <div className="flex gap-1">
                        {currentBeats.map((_, i) => (
                          <button
                            key={i}
                            onClick={() => {
                              setModalActiveBeatIndex(i);
                              setModalElapsed(
                                typeof currentBeats[i]?.start === "number"
                                  ? currentBeats[i].start!
                                  : 0
                              );
                            }}
                            className={`w-5 h-5 rounded-full mono text-[9px] font-bold transition cursor-pointer ${
                              i === modalActiveBeatIndex
                                ? "bg-[#D5FF40] text-[#0A0B0E]"
                                : "bg-[#0A0B0E] text-[#C0C2B8] hover:bg-[#1C1F2B]"
                            }`}
                          >
                            {i + 1}
                          </button>
                        ))}
                      </div>
                      <span className="mono text-[10px] font-bold text-[#D5FF40]">
                        BEAT {modalActiveBeatIndex + 1} OF {numBeatsCount}
                      </span>
                    </div>
                  </div>

                  {/* Controls */}
                  <div className="mt-4 flex items-center gap-3">
                    <button
                      onClick={() => {
                        setModalActiveBeatIndex(0);
                        setModalElapsed(0);
                        setIsModalPlaying(true);
                        setReplayKey((k) => k + 1);
                      }}
                      className="px-4 py-2 rounded-full bg-[#D5FF40] text-[#0A0B0E] mono text-[12px] font-bold flex items-center gap-2 hover:bg-[#C0EC2B] transition active:scale-95 shadow-md cursor-pointer"
                    >
                      <RotateCcw size={14} className="text-[#0A0B0E]" />
                      <span>Replay Entire Reel</span>
                    </button>
                    <button
                      onClick={() => setIsModalPlaying((p) => !p)}
                      className="px-4 py-2 rounded-full border border-[#2A2E3D] bg-[#14161D] text-white mono text-[12px] font-bold flex items-center gap-1.5 hover:bg-[#1C1F2B] transition active:scale-95 shadow-sm cursor-pointer"
                    >
                      {isModalPlaying ? <Pause size={14} /> : <Play size={14} />}
                      <span>{isModalPlaying ? "Pause" : "Play"}</span>
                    </button>
                  </div>
                </div>
              );
            })()
          ) : (
            /* CODE VIEW */
            <div className="w-full h-[65vh] rounded-[18px] bg-[#0A0B0E] text-[#C0C2B8] p-4 sm:p-6 overflow-auto font-mono text-[12px] leading-[1.65] border border-[#2A2E3D]">
              <pre className="select-all whitespace-pre overflow-x-auto text-[#FFFFFF]/90">
                <code>{codeModalContent}</code>
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

