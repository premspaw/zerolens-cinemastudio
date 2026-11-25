"use client";

import React from "react";
import { StoryboardBeat, VoiceTrackInfo, VideoExportModalProps } from "./videoExport/videoExportTypes";
import { useVideoExportState } from "./videoExport/hooks/useVideoExportState";
import { ExportModalHeader } from "./videoExport/components/ExportModalHeader";
import { ExportCanvasPreview } from "./videoExport/components/ExportCanvasPreview";
import { ExportStatusProgress } from "./videoExport/components/ExportStatusProgress";
import { ExportMinimizedPill } from "./videoExport/components/ExportMinimizedPill";

export type { StoryboardBeat, VoiceTrackInfo };

export default function VideoExportModal({
  isOpen,
  onClose,
  aspectRatio = "9:16",
  beats = [],
  duration = 15,
  timing = "15s",
  theme,
  topic = "Zeroedits Reel",
  format = "paperCard",
  storyboard,
  sparkCode = "",
  renderedVideoUrl,
  onVideoFinalized,
  voiceTracks = [],
  soundEffectsUrl,
  soundEffectsEnabled = true,
  pipelineBRunId,
  regeneratedSceneCode = "",
  regeneratedSceneDuration,
  pipelineBVideoUrl,
  editPlan,
  regeneratedSceneStart = 0,
  regeneratedSceneCameraPacing = [],
  galleryBrollSegments = [],
}: VideoExportModalProps) {
  const {
    canvasRef,
    isExporting,
    progress,
    queuePosition,
    hasMeasuredRemotionProgress,
    currentFrame,
    totalFrames,
    exportComplete,
    downloadUrl,
    exportedBlob,
    exportedFilename,
    exportError,
    exportFormat,
    isMinimized,
    setIsMinimized,
    phase,
    usedFallback,
    renderedFps,
    effectiveSparkCode,
    hasSparkCode,
    totalDuration,
    outputResolution,
    activeBeatsList,
    startExport,
    cancelExport,
  } = useVideoExportState({
    isOpen,
    onClose,
    aspectRatio,
    beats,
    duration,
    timing,
    theme,
    topic,
    format,
    storyboard,
    sparkCode,
    renderedVideoUrl,
    onVideoFinalized,
    voiceTracks,
    soundEffectsUrl,
    soundEffectsEnabled,
    pipelineBRunId,
    regeneratedSceneCode,
    regeneratedSceneDuration,
    pipelineBVideoUrl,
    editPlan,
    regeneratedSceneStart,
    regeneratedSceneCameraPacing,
    galleryBrollSegments,
  });

  if (!isOpen) return null;

  if (isMinimized) {
    return (
      <ExportMinimizedPill
        exportComplete={exportComplete}
        exportError={exportError}
        isExporting={isExporting}
        pipelineBRunId={pipelineBRunId}
        hasSparkCode={hasSparkCode}
        usedFallback={usedFallback}
        hasMeasuredRemotionProgress={hasMeasuredRemotionProgress}
        progress={progress}
        queuePosition={queuePosition}
        onMaximize={() => setIsMinimized(false)}
        onCancel={cancelExport}
      />
    );
  }

  return (
    <div className="fixed inset-0 z-[10000] flex items-center justify-center p-2.5 pb-20 sm:p-5 bg-black/75 backdrop-blur-md animate-fade-in font-['Poppins']">
      <div className="w-full max-w-[520px] max-h-[calc(100dvh-88px)] sm:max-h-[92dvh] bg-[#0C0C0E] border border-white/10 rounded-[24px] sm:rounded-[28px] shadow-2xl flex flex-col overflow-hidden text-white">
        {/* Header */}
        <ExportModalHeader
          outputResolution={outputResolution}
          renderedFps={renderedFps}
          isExporting={isExporting}
          onMinimize={() => setIsMinimized(true)}
          onClose={onClose}
        />

        {/* Modal Body */}
        <div className="p-3.5 sm:p-6 flex flex-col items-center overflow-y-auto flex-1 min-h-0">
          {/* Live Render Canvas Preview */}
          <ExportCanvasPreview
            hasSparkCode={hasSparkCode}
            effectiveSparkCode={effectiveSparkCode}
            totalDuration={totalDuration}
            theme={theme}
            aspectRatio={aspectRatio}
            canvasRef={canvasRef}
            isExporting={isExporting}
            exportComplete={exportComplete}
            outputResolution={outputResolution}
          />

          {/* Status & Progress Information + Actions */}
          <ExportStatusProgress
            exportError={exportError}
            exportComplete={exportComplete}
            isExporting={isExporting}
            pipelineBRunId={pipelineBRunId}
            phase={phase}
            usedFallback={usedFallback}
            hasSparkCode={hasSparkCode}
            hasMeasuredRemotionProgress={hasMeasuredRemotionProgress}
            currentFrame={currentFrame}
            totalFrames={totalFrames}
            progress={progress}
            queuePosition={queuePosition}
            renderedFps={renderedFps}
            exportFormat={exportFormat}
            downloadUrl={downloadUrl}
            exportedBlob={exportedBlob}
            exportedFilename={exportedFilename}
            totalDuration={totalDuration}
            outputResolution={outputResolution}
            aspectRatio={aspectRatio}
            activeBeatsList={activeBeatsList}
            onCancel={cancelExport}
            onClose={onClose}
            onStartExport={startExport}
          />
        </div>
      </div>
    </div>
  );
}
