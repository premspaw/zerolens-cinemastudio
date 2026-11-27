"use client";

import React from "react";
import { getApiUrl } from "../../../config/apiConfig";
import {
  CinematicStoryScene,
  CinematicWordItem,
} from "./cinematicStory/cinematicStoryTypes";
import { useCinematicStoryState } from "./cinematicStory/hooks/useCinematicStoryState";
import { CinematicStoryCanvas } from "./cinematicStory/components/CinematicStoryCanvas";
import { CinematicStoryControls } from "./cinematicStory/components/CinematicStoryControls";

export * from "./cinematicStory/cinematicStoryTypes";

interface CinematicStoryStageProps {
  audioUrl?: string;
  finalVideoUrl?: string;
  scenes?: CinematicStoryScene[];
  words?: CinematicWordItem[];
  duration?: number;
  topic?: string;
  style?: string;
  runId?: string;
  aspectRatio?: "9:16" | "16:9";
  onDownloadMp4?: () => void;
}

export default function CinematicStoryStage({
  audioUrl,
  finalVideoUrl,
  scenes = [],
  words = [],
  duration = 15,
  topic = "Cinematic Anime Story",
  style,
  runId,
  aspectRatio = "9:16",
  onDownloadMp4,
}: CinematicStoryStageProps) {
  const {
    containerRef,
    canvasRef,
    audioRef,
    isPlaying,
    currentTime,
    setCurrentTime,
    isMuted,
    setIsMuted,
    showSubtitles,
    setShowSubtitles,
    isFullscreen,
    isExporting,
    exportProgress,
    totalDuration,
    frameWidth,
    frameHeight,
    frameLabel,
    togglePlay,
    handleReplay,
    handleSeek,
    handleFullscreen,
    handleExportMP4,
  } = useCinematicStoryState({
    audioUrl,
    finalVideoUrl,
    scenes,
    words,
    duration,
    topic,
    style,
    runId,
    aspectRatio,
  });

  const isStoryBeatVideo = Boolean(
    finalVideoUrl &&
      (style === "storyBeatReel" || finalVideoUrl.includes("/api/story-beat-reel/"))
  );

  if (isStoryBeatVideo && finalVideoUrl) {
    const resolvedVideoUrl = finalVideoUrl.startsWith("/api/")
      ? getApiUrl(finalVideoUrl)
      : finalVideoUrl;
    const downloadHref = `${resolvedVideoUrl}${resolvedVideoUrl.includes("?") ? "&" : "?"}download=1`;
    return (
      <div
        ref={containerRef}
        className={`relative flex flex-col items-center justify-center w-full max-w-[360px] mx-auto select-none ${
          isFullscreen ? "fixed inset-0 z-50 max-w-none bg-[#0C0C0E] p-4" : ""
        }`}
      >
        <div
          className="relative mx-auto aspect-[9/16] rounded-[22px] overflow-hidden border-2 border-[#2A2E3D] bg-black shadow-2xl"
          style={{
            width: "min(100%, calc(var(--preview-video-max-h, calc(100dvh - 210px)) * 9 / 16))",
          }}
        >
          <video
            key={resolvedVideoUrl}
            src={resolvedVideoUrl}
            controls
            playsInline
            preload="auto"
            loop
            className="w-full h-full object-contain bg-black"
          />
        </div>
        <div className="w-full mt-2.5 flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-[#C0C2B8] truncate">
            {topic || "Story-Beat Comic Reel"}
          </span>
          <a
            href={downloadHref}
            download={`${(topic || "Story_Beat_Reel").replace(/[^a-zA-Z0-9_-]/g, "_")}.mp4`}
            onClick={(e) => {
              if (onDownloadMp4) {
                e.preventDefault();
                onDownloadMp4();
              }
            }}
            className="shrink-0 px-3.5 py-1.5 rounded-full bg-[#D5FF40] hover:bg-[#C0EC2B] text-[#0A0B0E] font-bold text-[11px] transition cursor-pointer"
          >
            Download MP4
          </a>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`relative flex flex-col items-center justify-center w-full max-w-[360px] mx-auto select-none ${
        isFullscreen ? "fixed inset-0 z-50 max-w-none bg-[#0C0C0E] p-4" : ""
      }`}
    >
      {/* Hidden audio element playing user voiceover */}
      {audioUrl && (
        <audio
          ref={audioRef}
          src={audioUrl}
          preload="auto"
          muted={isMuted}
          onTimeUpdate={() => {
            if (audioRef.current) setCurrentTime(audioRef.current.currentTime);
          }}
          onEnded={() => togglePlay()}
        />
      )}

      {/* Render Canvas preview */}
      <CinematicStoryCanvas
        canvasRef={canvasRef}
        aspectRatio={aspectRatio}
        frameWidth={frameWidth}
        frameHeight={frameHeight}
        frameLabel={frameLabel}
        isFullscreen={isFullscreen}
        isExporting={isExporting}
        exportProgress={exportProgress}
        onTogglePlay={togglePlay}
        onToggleFullscreen={handleFullscreen}
      />

      {/* Render Scrubber & Controls Deck */}
      <CinematicStoryControls
        currentTime={currentTime}
        totalDuration={totalDuration}
        isPlaying={isPlaying}
        isMuted={isMuted}
        showSubtitles={showSubtitles}
        isExporting={isExporting}
        exportProgress={exportProgress}
        onSeek={handleSeek}
        onTogglePlay={togglePlay}
        onReplay={handleReplay}
        onToggleMute={() => setIsMuted((prev) => !prev)}
        onToggleSubtitles={() => setShowSubtitles((prev) => !prev)}
        onExportMP4={() => {
          if (onDownloadMp4) {
            onDownloadMp4();
          } else {
            handleExportMP4();
          }
        }}
      />
    </div>
  );
}

export { CinematicStoryStage };
