"use client";

import React from "react";
import { AlertCircle, Play } from "lucide-react";
import CaptionLayerOverlay from "@zeroedits/components/CaptionLayerOverlay";
import SparkLiveRunner from "@zeroedits/stages/SparkLiveRunner";
import { type TalkingHeadStudio } from "../hooks/useTalkingHeadStudio";
import TalkingHeadCutoutHeader from "./TalkingHeadCutoutHeader";
import TalkingHeadPlaybackControls from "./TalkingHeadPlaybackControls";
import TalkingHeadDownloadModal from "./TalkingHeadDownloadModal";
import TalkingHeadCanvasHotspots from "./TalkingHeadCanvasHotspots";

export function TalkingHeadPlayerCanvas({ studio }: { studio: TalkingHeadStudio }) {
  const {
    activeCameraZoom = 1,
    activeFaceCallout,
    activeSceneIndex,
    activeSparkCode = "",
    activeSparkDuration = 0,
    activeSparkStart = 0,
    activeVideoSrc,
    activeVisualSegment,
    canvasRef,
    captionPosition,
    captionSizeScale,
    captionStyleId,
    captionYPercent,
    containerRef,
    currentTime,
    currentTimeRef,
    cutoutScale,
    cutoutSide,
    downloadModal,
    downloadProgress,
    drawSingleFrame,
    duration,
    editPlan,
    effectiveWords,
    exportError,
    handleCutoutPointerDown,
    handleDeleteElement,
    handleDownloadMp3,
    handleDownloadMp4,
    handleRestart,
    handleRestoreAll,
    hasDraggedRef,
    hiddenCalloutIds,
    hideCaptions,
    hotspotHeightPct = 25,
    hotspotLeftPct = 3.33,
    hotspotTopPct = 65.63,
    hotspotWidthPct = 25,
    isCustomCutoutPos,
    isCutoutTemplate,
    isDownloading,
    isDownloadingMp3,
    isDraggingCaptions,
    isDraggingCutout,
    isEditMode,
    isMuted,
    isPlaying,
    layoutMode,
    palette,
    previewCropRatio = "9:16",
    registerSparkSeek,
    setCutoutScale,
    setCutoutSide,
    setDownloadModal,
    setDuration,
    setEditingCallout,
    setExportError,
    setIsCustomCutoutPos,
    setIsDraggingCaptions,
    setIsEditMode,
    setIsPlaying,
    setShowCCStudio,
    showCCStudio,
    soundEffectsAudioRef,
    soundEffectsEnabled,
    toggleMute,
    togglePlay,
    topic,
    userScenes = [],
    videoRef,
  } = studio as any;

  return (
    <>
      {/* Export / Spark Overlay Error Alert Banner */}
      {exportError && (
        <div className="rounded-xl bg-rose-950/95 border border-rose-500/60 p-2.5 text-white backdrop-blur-md flex items-start justify-between shadow-xl animate-fade-in font-['Poppins',sans-serif]">
          <div className="flex items-start gap-2 text-[10px] font-medium text-rose-200 min-w-0 pr-2">
            <AlertCircle size={14} className="text-rose-400 shrink-0 mt-0.5" />
            <span className="break-words">{exportError}</span>
          </div>
          <button
            type="button"
            onClick={() => setExportError(null)}
            className="text-white/60 hover:text-white px-1.5 py-0.5 rounded text-[11px] cursor-pointer shrink-0"
          >
            ✕
          </button>
        </div>
      )}

      {/* Admin Fallback Diagnostics Banner */}
      {editPlan?.executionAudit?.hasFallbacks && (
        <div className="rounded-xl bg-amber-950/90 border border-amber-500/50 p-2.5 text-amber-100 backdrop-blur-md text-[10px] font-['Poppins',sans-serif] space-y-1 shadow-lg">
          <div className="flex items-center gap-1.5 font-semibold text-amber-300">
            <AlertCircle size={13} className="shrink-0" />
            <span>AI Fallback Detected — Check Stage Diagnostics</span>
          </div>
          {editPlan.executionAudit.asrMode === "fallback" && (
            <div className="text-amber-200/90 break-words">
              • <strong>ASR/Captions:</strong> {editPlan.executionAudit.asrError || "Whisper transcription failed"}
            </div>
          )}
          {editPlan.executionAudit.argonMode === "fallback" && (
            <div className="text-amber-200/90 break-words">
              • <strong>Argon:</strong> {editPlan.executionAudit.argonError || "Fell back to default manifest"}
            </div>
          )}
          {editPlan.executionAudit.motionOverlayError && (
            <div className="text-amber-200/90 break-words">
              • <strong>Hydrogen Overlay:</strong> {editPlan.executionAudit.motionOverlayError}
            </div>
          )}
          {Array.isArray(editPlan.executionAudit.hydrogenErrors) &&
            editPlan.executionAudit.hydrogenErrors.length > 0 && (
              <div className="text-amber-200/90 break-words">
                • <strong>Hydrogen Beats:</strong>{" "}
                {editPlan.executionAudit.hydrogenErrors
                  .map((e: any) => `Scene ${e.scene ?? "?"} (${e.event}): ${e.error}`)
                  .join(" | ")}
              </div>
            )}
          {editPlan.executionAudit.ffmpegFallback && (
            <div className="text-amber-200/90 break-words">
              • <strong>FFmpeg:</strong> {editPlan.executionAudit.ffmpegError || "Cut fallback used"}
            </div>
          )}
        </div>
      )}

      {/* Cutout Corner & Size Placement Controls */}
      <TalkingHeadCutoutHeader
        isCutoutTemplate={Boolean(isCutoutTemplate)}
        layoutMode={layoutMode}
        isCustomCutoutPos={isCustomCutoutPos}
        setIsCustomCutoutPos={setIsCustomCutoutPos}
        cutoutSide={cutoutSide}
        setCutoutSide={setCutoutSide}
        cutoutScale={cutoutScale}
        setCutoutScale={setCutoutScale}
      />

      {/* =====================================================================
          PURE CLEAN 9:16 PREVIEW SCREEN (Sized to fit single viewport + controls)
         ===================================================================== */}
      <div
        ref={containerRef}
        style={{
          width: studio.compact
            ? "min(100%, calc((100dvh - 280px) * 9 / 16))"
            : "min(100%, calc((100dvh - 165px) * 9 / 16))",
        }}
        className={`aspect-[9/16] mx-auto rounded-[20px] border-2 border-[#2A2E3D] shadow-[0_18px_50px_-22px_rgba(0,0,0,0.8)] overflow-hidden relative bg-[#0B0C10] select-none flex flex-col items-center justify-center font-['Poppins',sans-serif] ${
          isDraggingCaptions || isDraggingCutout ? "cursor-grabbing" : ""
        }`}
      >
        {/* Hardware Audio & Video Decoder / Final Reel Player */}
        <video
          ref={videoRef}
          src={activeVideoSrc}
          crossOrigin="anonymous"
          preload="auto"
          playsInline
          muted={isMuted}
          onClick={() => {
            if (!isEditMode && !showCCStudio) togglePlay();
          }}
          onPlay={(e) => {
            setIsPlaying(true);
            const sfx = soundEffectsAudioRef?.current;
            if (sfx && soundEffectsEnabled) {
              sfx.muted = e.currentTarget.muted;
              if (sfx.src && Math.abs(sfx.currentTime - e.currentTarget.currentTime) > 0.35) {
                try { sfx.currentTime = e.currentTarget.currentTime; } catch {}
              }
              if (sfx.src) void sfx.play().catch(() => {});
            }
          }}
          onPause={() => {
            setIsPlaying(false);
            if (soundEffectsAudioRef?.current) {
              soundEffectsAudioRef.current.pause();
            }
          }}
          onTimeUpdate={(e) => {
            currentTimeRef.current = e.currentTarget.currentTime;
          }}
          onLoadedMetadata={(e) => {
            const v = e.currentTarget;
            if (v.duration && Number.isFinite(v.duration)) {
              setDuration(v.duration);
            }
            if (v.currentTime === 0) {
              try { v.currentTime = 0.001; } catch {}
            }
            drawSingleFrame(v.currentTime);
          }}
          onLoadedData={(e) => {
            drawSingleFrame(e.currentTarget.currentTime);
          }}
          onCanPlay={(e) => {
            drawSingleFrame(e.currentTarget.currentTime);
          }}
          onSeeked={(e) => {
            drawSingleFrame(e.currentTarget.currentTime);
          }}
          onEnded={() => {
            setIsPlaying(false);
            if (soundEffectsAudioRef?.current) {
              soundEffectsAudioRef.current.pause();
            }
          }}
          onError={(e) => {
            const v = e.currentTarget;
            if (v.hasAttribute("crossorigin") && !v.dataset.corsFallbackAttempted) {
              v.dataset.corsFallbackAttempted = "1";
              v.removeAttribute("crossorigin");
              v.load();
              return;
            }
            const err = v.error;
            setExportError(
              `Video failed to load (code ${err?.code ?? "?"}): ${err?.message || "unsupported or blocked source"} — ${activeVideoSrc}`
            );
          }}
          className="absolute inset-0 w-full h-full object-cover z-0"
          style={{
            transform: `scale(${activeCameraZoom})`,
            transformOrigin: "center center",
            clipPath: previewCropRatio === "16:9" ? "inset(34.18% 0 34.18% 0)" : undefined,
          }}
        />

        {/* 100% Unified Template Canvas Preview */}
        <div
          style={previewCropRatio === "16:9" ? { clipPath: "inset(34.18% 0 34.18% 0)" } : undefined}
          className="absolute inset-0 z-10 overflow-hidden bg-transparent flex items-center justify-center visible"
        >
          <canvas
            ref={canvasRef}
            width={1080}
            height={1920}
            onClick={() => {
              if (!isEditMode && !showCCStudio) togglePlay();
            }}
            className={`w-full h-full object-cover ${
              isEditMode ? "cursor-default" : "cursor-pointer"
            }`}
          />
        </div>

        {activeSparkCode.trim().length > 30 && (
          <SparkLiveRunner
            code={activeSparkCode}
            duration={activeSparkDuration}
            playbackTime={Math.max(0, currentTime - activeSparkStart)}
            playbackIsPlaying={isPlaying}
            onRegisterSeek={registerSparkSeek}
            transparent
            externalLayerEditMode={isEditMode}
            previewCropRatio={previewCropRatio}
            theme={{ bg: "transparent", ink: "#FFFFFF" }}
            topic={activeVisualSegment?.spokenReference || topic}
            showControls={false}
            className={`${isEditMode ? "pointer-events-auto" : "pointer-events-none"} absolute inset-0 z-20 !h-full !w-full !aspect-auto !rounded-none !border-0 !shadow-none`}
            onReady={() => studio.onSparkReady()}
            onError={(message) => {
              studio.onSparkError();
              setExportError(`Spark overlay: ${message}`);
            }}
          />
        )}

        {/* Real-time Kinetic Typography & Multi-Style Caption Layer */}
        {!hideCaptions && (
          <div
            className="absolute inset-0 z-30 pointer-events-none"
            style={previewCropRatio === "16:9" ? { clipPath: "inset(34.18% 0 34.18% 0)" } : undefined}
          >
            <CaptionLayerOverlay
              words={effectiveWords}
              currentTime={currentTime}
              styleId={captionStyleId}
              sizeScale={captionSizeScale}
              captionYPercent={captionYPercent}
              hideCaptions={hideCaptions}
            />
          </div>
        )}

        {previewCropRatio === "16:9" && (
          <div
            className="absolute inset-x-0 top-[34.18%] bottom-[34.18%] z-[35] border-y border-white/30 pointer-events-none"
            aria-hidden="true"
          />
        )}

        {/* Interactive Hotspots & Edit Overlays */}
        <TalkingHeadCanvasHotspots
          hideCaptions={hideCaptions}
          showCCStudio={showCCStudio}
          isEditMode={isEditMode}
          isDraggingCaptions={isDraggingCaptions}
          setIsDraggingCaptions={setIsDraggingCaptions}
          hasDraggedRef={hasDraggedRef}
          captionYPercent={captionYPercent}
          captionPosition={captionPosition}
          isCutoutTemplate={Boolean(isCutoutTemplate)}
          layoutMode={layoutMode}
          handleCutoutPointerDown={handleCutoutPointerDown}
          isDraggingCutout={isDraggingCutout}
          hotspotLeftPct={hotspotLeftPct}
          hotspotTopPct={hotspotTopPct}
          hotspotWidthPct={hotspotWidthPct}
          hotspotHeightPct={hotspotHeightPct}
          isCustomCutoutPos={isCustomCutoutPos}
          cutoutSide={cutoutSide}
          cutoutScale={cutoutScale}
          activeSceneIndex={activeSceneIndex}
          activeScenes={userScenes}
          hiddenCalloutIds={hiddenCalloutIds}
          handleRestoreAll={handleRestoreAll}
          activeFaceCallout={activeFaceCallout}
          setEditingCallout={setEditingCallout}
          handleDeleteElement={handleDeleteElement}
        />

        {/* Center Play Button Overlay when Paused */}
        {!isPlaying && !isDownloading && !isEditMode && (
          <div
            onClick={togglePlay}
            className="absolute inset-0 z-25 flex items-center justify-center cursor-pointer bg-black/25 hover:bg-black/35 transition-colors"
          >
            <div
              className="w-13 h-13 rounded-full flex items-center justify-center shadow-2xl bg-[#D5FF40] text-[#0A0B0E] transform active:scale-90 transition-transform"
            >
              <Play size={22} className="ml-0.5 fill-[#0A0B0E]" />
            </div>
          </div>
        )}

        {/* Export Progress & Download Success/Error Modal */}
        <TalkingHeadDownloadModal
          downloadModal={downloadModal}
          setDownloadModal={setDownloadModal}
        />
      </div>

      {/* External Docked Playback Controls — strictly below the 9:16 frame, zero overlap */}
      <TalkingHeadPlaybackControls
        isDownloading={isDownloading}
        togglePlay={togglePlay}
        isPlaying={isPlaying}
        palette={palette}
        handleRestart={handleRestart}
        toggleMute={toggleMute}
        isMuted={isMuted}
        currentTime={currentTime}
        duration={duration}
        isEditMode={isEditMode}
        setIsEditMode={setIsEditMode}
        showCCStudio={showCCStudio}
        setShowCCStudio={setShowCCStudio}
        handleDownloadMp3={handleDownloadMp3}
        isDownloadingMp3={isDownloadingMp3}
        handleDownloadMp4={handleDownloadMp4}
        downloadProgress={downloadProgress}
      />
    </>
  );
}
