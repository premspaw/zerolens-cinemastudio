"use client";

import React from "react";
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
