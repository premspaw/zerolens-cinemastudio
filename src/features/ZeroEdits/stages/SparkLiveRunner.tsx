"use client";

import React, { useState, useEffect, useRef, useMemo, useId } from "react";
import { Play, Pause, RotateCcw, Maximize2, Minimize2, Download, Loader2, AlertCircle, RefreshCw, Move, Pencil, Trash2, Check } from "lucide-react";
import { createSparkPreviewDocument } from "@zeroedits/components/spark-preview-document";
import Pip, { inferPipMoodFromContext, cleanZeeDialogue } from "@zeroedits/components/Pip";

interface SparkLiveRunnerProps {
  code: string;
  duration?: number;
  aspectRatio?: string;
  previewCropRatio?: "9:16" | "16:9";
  className?: string;
  replayKey?: number;
  isGenerating?: boolean;
  generatingStep?: string;
  theme?: any;
  storyboard?: any;
  topic?: string;
  showControls?: boolean;
  onRetry?: () => void;
  errorMessage?: string | null;
  onReady?: () => void;
  onError?: (message: string) => void;
  onExportMP4?: () => void;
  onTimeUpdate?: (time: number, isPlaying: boolean) => void;
  transparent?: boolean;
  playbackTime?: number;
  playbackIsPlaying?: boolean;
  onTogglePlay?: () => void;
  onPlayStateChange?: (playing: boolean) => void;
}

export default function SparkLiveRunner({
  code,
  duration = 10,
  aspectRatio = "9/16",
  previewCropRatio = "9:16",
  className = "",
  replayKey = 0,
  isGenerating = false,
  generatingStep = "",
  theme,
  storyboard,
  topic = "",
  showControls = true,
  onRetry,
  errorMessage = null,
  onReady,
  onError,
  onExportMP4,
  onTimeUpdate,
  transparent = false,
  playbackTime,
  playbackIsPlaying,
  onTogglePlay,
  onPlayStateChange,
}: SparkLiveRunnerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoAreaRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const callbacksRef = useRef({ onReady, onError, onTimeUpdate });
  callbacksRef.current = { onReady, onError, onTimeUpdate };
  const instanceId = useId();
  const [isLoaded, setIsLoaded] = useState(false);
  const [isPlaying, setIsPlaying] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [landscapeCropInset, setLandscapeCropInset] = useState(0);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isLayerEditMode, setIsLayerEditMode] = useState(false);
  const layerEditModeRef = useRef(false);
  const layerPositionsRef = useRef<Record<string, { x: number; y: number }>>({});
  const deletedLayersRef = useRef<Record<string, boolean>>({});
  const [selectedLayerKey, setSelectedLayerKey] = useState<string | null>(null);
  const [selectedLayerText, setSelectedLayerText] = useState<string>("");
  const [hasModifications, setHasModifications] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const totalVideoDuration = Number.isFinite(duration) && duration > 0 ? duration : 10;
  const background = transparent ? "transparent" : String(theme?.bg || storyboard?.theme?.bg || "#0B0C10");
  const ink = String(theme?.ink || storyboard?.theme?.ink || "#FFFFFF");
  const previewId = useMemo(() => {
    let hash = 2166136261;
    for (const character of code) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
    return `${instanceId}-${hash >>> 0}-${replayKey}-${reloadKey}-${totalVideoDuration}`;
  }, [instanceId, code, replayKey, reloadKey, totalVideoDuration]);
  const layerEditKey = useMemo(() => {
    let hash = 2166136261;
    for (const character of code) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
    return `muse-spark-layer-positions-${hash >>> 0}`;
  }, [code]);
  const srcDoc = useMemo(() => createSparkPreviewDocument({
    code, duration: totalVideoDuration, background, ink, previewId, fps: 60,
  }), [code, totalVideoDuration, background, ink, previewId]);
  const visibleError = errorMessage || renderError;

  useEffect(() => {
    if (previewCropRatio !== "16:9" || !videoAreaRef.current) return;
    const area = videoAreaRef.current;
    const updateCrop = () => {
      const bandHeight = Math.min(area.clientHeight, area.clientWidth * 9 / 16);
      setLandscapeCropInset(Math.max(0, (area.clientHeight - bandHeight) / 2));
    };
    updateCrop();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", updateCrop);
      return () => window.removeEventListener("resize", updateCrop);
    }
    const observer = new ResizeObserver(updateCrop);
    observer.observe(area);
    return () => observer.disconnect();
  }, [previewCropRatio]);

  useEffect(() => {
    if (!isLoaded || playbackTime === undefined) return;
    const target = Math.max(0, Math.min(totalVideoDuration, playbackTime));
    iframeRef.current?.contentWindow?.postMessage({ type: "SEEK", previewId, time: target }, "*");
  }, [isLoaded, playbackTime, totalVideoDuration, previewId]);

  useEffect(() => {
    if (typeof playbackIsPlaying === "boolean" && isPlaying !== playbackIsPlaying) {
      setIsPlaying(playbackIsPlaying);
      sendCommand("SET_PLAYING", { isPlaying: playbackIsPlaying });
    }
  }, [playbackIsPlaying]);

  useEffect(() => {
    setIsLoaded(false);
    setIsPlaying(true);
    const initialSeek = typeof playbackTime === "number" && playbackTime > 0 ? playbackTime : 0;
    setCurrentTime(initialSeek);
    setRenderError(null);
    let mounted = false;
    let failed = false;
    const fail = (message: string) => {
      if (failed) return;
      failed = true;
      setRenderError(message);
      callbacksRef.current.onError?.(message);
    };
    const timeout = window.setTimeout(() => {
      if (!mounted && !failed && code && !isGenerating && !errorMessage) {
        fail("The preview took too long to load. Check the connection, then reload the preview.");
      }
    }, 60000);
    const handleMessage = (event: MessageEvent) => {
      if (event.source !== iframeRef.current?.contentWindow || event.data?.previewId !== previewId) return;
      if (event.data.type === "SPARK_MOUNTED" && !failed) {
        mounted = true;
        window.clearTimeout(timeout);
        setIsLoaded(true);
        try {
          const stored = sessionStorage.getItem(layerEditKey);
          if (stored) {
            const parsed = JSON.parse(stored);
            if (parsed.positions || parsed.deletedLayers) {
              layerPositionsRef.current = parsed.positions || {};
              deletedLayersRef.current = parsed.deletedLayers || {};
            } else {
              layerPositionsRef.current = parsed || {};
              deletedLayersRef.current = {};
            }
            setHasModifications(
              Object.keys(layerPositionsRef.current).length > 0 ||
              Object.keys(deletedLayersRef.current).length > 0
            );
          }
        } catch {}
        iframeRef.current?.contentWindow?.postMessage({
          type: "SET_LAYER_POSITIONS",
          previewId,
          positions: layerPositionsRef.current,
          deletedLayers: deletedLayersRef.current,
        }, "*");
        iframeRef.current?.contentWindow?.postMessage({
          type: "EDIT_LAYERS",
          previewId,
          enabled: layerEditModeRef.current,
        }, "*");
        if (typeof playbackTime === "number" && playbackTime > 0) {
          iframeRef.current?.contentWindow?.postMessage({
            type: "SEEK",
            previewId,
            time: Math.min(totalVideoDuration, playbackTime),
          }, "*");
        }
        callbacksRef.current.onReady?.();
      } else if (event.data.type === "SPARK_RENDER_ERROR") {
        window.clearTimeout(timeout);
        fail(typeof event.data.message === "string" ? event.data.message : "The animation failed to render.");
      } else if (event.data.type === "SPARK_TIME_UPDATE" && !failed) {
        if (Number.isFinite(event.data.currentTime)) setCurrentTime(event.data.currentTime);
        if (typeof event.data.isPlaying === "boolean") setIsPlaying(event.data.isPlaying);
        if (Number.isFinite(event.data.currentTime)) {
          callbacksRef.current.onTimeUpdate?.(
            event.data.currentTime,
            event.data.isPlaying !== false
          );
        }
      } else if (event.data.type === "SPARK_LAYER_SELECTED") {
        setSelectedLayerKey(event.data.key || null);
        setSelectedLayerText(event.data.text || "");
      } else if (event.data.type === "SPARK_LAYER_DELETED") {
        if (event.data.deletedLayers) {
          deletedLayersRef.current = event.data.deletedLayers;
          setHasModifications(true);
          try {
            sessionStorage.setItem(
              layerEditKey,
              JSON.stringify({ positions: layerPositionsRef.current, deletedLayers: event.data.deletedLayers })
            );
          } catch {}
        }
        setSelectedLayerKey(null);
        setSelectedLayerText("");
      } else if (event.data.type === "SPARK_LAYER_POSITIONS") {
        if (event.data.positions) {
          layerPositionsRef.current = event.data.positions;
          if (event.data.deletedLayers) {
            deletedLayersRef.current = event.data.deletedLayers;
          }
          setHasModifications(
            Object.keys(event.data.positions || {}).length > 0 ||
            Object.keys(deletedLayersRef.current || {}).length > 0
          );
          try {
            sessionStorage.setItem(
              layerEditKey,
              JSON.stringify({ positions: event.data.positions, deletedLayers: deletedLayersRef.current })
            );
          } catch {}
        }
      }
    };
    window.addEventListener("message", handleMessage);
    return () => {
      window.clearTimeout(timeout);
      window.removeEventListener("message", handleMessage);
    };
  }, [srcDoc, previewId, code, isGenerating, errorMessage, layerEditKey]);

  useEffect(() => {
    try {
      const stored = sessionStorage.getItem(layerEditKey);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed.positions || parsed.deletedLayers) {
          layerPositionsRef.current = parsed.positions || {};
          deletedLayersRef.current = parsed.deletedLayers || {};
        } else {
          layerPositionsRef.current = parsed || {};
          deletedLayersRef.current = {};
        }
        setHasModifications(
          Object.keys(layerPositionsRef.current).length > 0 ||
          Object.keys(deletedLayersRef.current).length > 0
        );
      } else {
        layerPositionsRef.current = {};
        deletedLayersRef.current = {};
        setHasModifications(false);
      }
    } catch {
      layerPositionsRef.current = {};
      deletedLayersRef.current = {};
      setHasModifications(false);
    }
    layerEditModeRef.current = false;
    setIsLayerEditMode(false);
    setSelectedLayerKey(null);
    setSelectedLayerText("");
  }, [code, layerEditKey]);

  useEffect(() => {
    const syncFullscreen = () => setIsFullscreen(document.fullscreenElement === containerRef.current);
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () => document.removeEventListener("fullscreenchange", syncFullscreen);
  }, []);

  const sendCommand = (type: string, data: Record<string, unknown> = {}) => {
    iframeRef.current?.contentWindow?.postMessage({ type, previewId, ...data }, "*");
  };
  const handleTogglePlay = () => {
    const nextState = !isPlaying;
    setIsPlaying(nextState);
    sendCommand("SET_PLAYING", { isPlaying: nextState });
    onPlayStateChange?.(nextState);
    onTogglePlay?.();
  };
  const handleSeek = (time: number) => {
    const target = Math.max(0, Math.min(totalVideoDuration, time));
    setCurrentTime(target);
    sendCommand("SEEK", { time: target });
  };
  const handleReplay = () => {
    handleSeek(0);
    setIsPlaying(true);
    sendCommand("SET_PLAYING", { isPlaying: true });
    onPlayStateChange?.(true);
    if (typeof playbackIsPlaying === "boolean" && !playbackIsPlaying) {
      onTogglePlay?.();
    }
  };
  const handleFullscreen = async () => {
    if (!containerRef.current) return;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await containerRef.current.requestFullscreen();
    } catch {}
  };
  const toggleLayerEditMode = () => {
    const enabled = !isLayerEditMode;
    layerEditModeRef.current = enabled;
    setIsLayerEditMode(enabled);
    if (!enabled) {
      setSelectedLayerKey(null);
      setSelectedLayerText("");
    }
    iframeRef.current?.contentWindow?.postMessage({ type: "EDIT_LAYERS", previewId, enabled }, "*");
  };

  const handleDeleteSelected = () => {
    iframeRef.current?.contentWindow?.postMessage({ type: "DELETE_SELECTED_LAYER", previewId }, "*");
  };

  const handleResetLayers = () => {
    layerPositionsRef.current = {};
    deletedLayersRef.current = {};
    setHasModifications(false);
    setSelectedLayerKey(null);
    setSelectedLayerText("");
    try { sessionStorage.removeItem(layerEditKey); } catch {}
    iframeRef.current?.contentWindow?.postMessage({ type: "RESTORE_ALL_LAYERS", previewId }, "*");
  };

  useEffect(() => {
    if (!isLayerEditMode) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedLayerKey) {
          e.preventDefault();
          handleDeleteSelected();
        }
      } else if (e.key === "Escape") {
        iframeRef.current?.contentWindow?.postMessage({ type: "DESELECT_LAYER", previewId }, "*");
        setSelectedLayerKey(null);
        setSelectedLayerText("");
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isLayerEditMode, selectedLayerKey, previewId]);

  return (
    <div
      ref={containerRef}
      className={`group relative w-full h-full flex flex-col overflow-hidden rounded-[22px] ${
        transparent
          ? "bg-transparent border-0 shadow-none"
          : "bg-[#0B0C10]"
      } text-white ${className}`}
      style={{ aspectRatio }}
    >
      {showControls && (
        <>
          {/* Normal Mode Controls: Clean, Unobtrusive (No Spark 1.3 · Live badge) */}
          {!isLayerEditMode && (
            <div className="absolute top-3 inset-x-3 z-30 flex items-center justify-between pointer-events-none">
              <div className="pointer-events-auto">
                {visibleError && (
                  <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30 text-[9.5px] font-mono backdrop-blur-md">
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
                    <span>Attention needed</span>
                  </div>
                )}
              </div>
              <div className="pointer-events-auto flex items-center gap-1.5">
                {code && !isGenerating && !visibleError && (
                  <button
                    type="button"
                    onClick={toggleLayerEditMode}
                    aria-pressed={false}
                    aria-label="Edit preview layers"
                    title="Click to select, move, or delete words and layers"
                    className="h-8 px-3 rounded-full flex items-center gap-1.5 bg-black/60 hover:bg-black/85 text-white border border-white/15 text-[11px] font-semibold backdrop-blur-md transition shadow-sm hover:border-[#D5FF40]/60 active:scale-95"
                  >
                    <Pencil size={12} className="text-[#D5FF40]" /> Edit layers
                  </button>
                )}
                <button
                  onClick={handleFullscreen}
                  aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen preview"}
                  className="w-8 h-8 rounded-full grid place-items-center bg-black/60 hover:bg-black/85 backdrop-blur-md text-white border border-white/15 transition shadow-sm active:scale-95"
                >
                  {isFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
                </button>
              </div>
            </div>
          )}

          {/* Expandable Upper Motion Editor Panel: Smoothly expands with zero overlap */}
          {isLayerEditMode && isLoaded && !visibleError && (
            <div className="absolute top-0 inset-x-0 z-40 bg-gradient-to-b from-[#0B0C10]/98 via-[#0B0C10]/95 to-[#0B0C10]/85 px-3 pt-3 pb-3 backdrop-blur-xl border-b border-white/15 shadow-2xl transition-all animate-in slide-in-from-top-3 duration-200">
              {/* Row 1: Header & Primary Actions */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#D5FF40]/15 text-[#D5FF40] border border-[#D5FF40]/30 text-[10.5px] font-bold tracking-wide shrink-0">
                    <Pencil size={11} /> Layer Editor
                  </span>
                  {hasModifications && (
                    <button
                      type="button"
                      onClick={handleResetLayers}
                      title="Reset moved positions and restore deleted items"
                      className="px-2 py-0.5 rounded-full bg-white/10 hover:bg-white/20 text-white/80 hover:text-white border border-white/15 text-[9.5px] font-medium flex items-center gap-1 transition shrink-0"
                    >
                      <RotateCcw size={10} /> Reset
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={toggleLayerEditMode}
                    className="h-7 px-3.5 rounded-full flex items-center gap-1.5 bg-[#D5FF40] hover:bg-[#C0EC2B] text-black text-[11px] font-bold shadow-md transition active:scale-95"
                  >
                    <Check size={12} /> Done
                  </button>
                  <button
                    onClick={handleFullscreen}
                    aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen preview"}
                    className="w-7 h-7 rounded-full grid place-items-center bg-white/10 hover:bg-white/20 text-white border border-white/15 transition active:scale-95"
                  >
                    {isFullscreen ? <Minimize2 size={12} /> : <Maximize2 size={12} />}
                  </button>
                </div>
              </div>

              {/* Row 2: Selected Item & Delete Action */}
              <div className="mt-2 pt-2 border-t border-white/10 flex items-center justify-between gap-2 text-[11px]">
                {selectedLayerKey ? (
                  <div className="flex items-center justify-between w-full gap-2">
                    <div className="flex items-center gap-1.5 text-white/90 truncate min-w-0">
                      <span className="text-[#00F0FF] font-semibold text-[10px] uppercase tracking-wider shrink-0">Selected:</span>
                      <span className="font-mono text-[11px] text-white truncate max-w-[140px] bg-white/10 px-2 py-0.5 rounded border border-white/15">
                        "{selectedLayerText || "item"}"
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleDeleteSelected}
                      className="shrink-0 px-2.5 py-1 rounded-lg bg-rose-500/25 hover:bg-rose-500/40 text-rose-200 border border-rose-500/50 text-[11px] font-semibold flex items-center gap-1.5 transition active:scale-95 shadow-sm"
                      title="Delete selected item (or press Delete / Backspace key on keyboard)"
                    >
                      <Trash2 size={12} /> Delete <span className="text-[9px] opacity-80 bg-rose-950/80 px-1 py-0.5 rounded border border-rose-500/40 font-mono">Del</span>
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 text-white/70 text-[10px] font-medium leading-tight">
                    <Move size={11} className="text-[#D5FF40] shrink-0" />
                    <span>Click any word, text or item to select & delete · Drag to move</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}

      <div ref={videoAreaRef} className="absolute inset-0 w-full h-full overflow-hidden">
        {!visibleError && code && !isGenerating && (
          <iframe
            key={previewId}
            ref={iframeRef}
            srcDoc={srcDoc}
            sandbox="allow-scripts"
            allowTransparency={true}
            className="absolute inset-0 w-full h-full border-none bg-transparent"
            style={{
              backgroundColor: "transparent",
              opacity: isLoaded ? 1 : 0,
              transition: "opacity 0.25s ease-out",
              pointerEvents: transparent ? (isLayerEditMode ? "auto" : "none") : undefined,
              ...(previewCropRatio === "16:9" ? { clipPath: `inset(${landscapeCropInset}px 0)` } : {}),
            }}
            title="Live Animation Preview"
          />
        )}
        {previewCropRatio === "16:9" && isLoaded && !visibleError && (
          <div
            className="pointer-events-none absolute inset-x-0 border-y border-white/30 z-10"
            style={{ top: landscapeCropInset, bottom: landscapeCropInset }}
            aria-hidden="true"
          />
        )}
        {visibleError ? (
          transparent ? (
            <div className="absolute top-2 inset-x-2 z-30 pointer-events-none flex items-center justify-center">
              <div className="bg-rose-950/90 border border-rose-500/60 rounded-xl px-3 py-1.5 text-white text-[11px] flex items-center gap-2 shadow-lg backdrop-blur-sm pointer-events-auto">
                <AlertCircle size={13} className="text-rose-400 shrink-0" />
                <span className="truncate max-w-[240px]">{visibleError}</span>
                <button
                  type="button"
                  onClick={() => {
                    setRenderError(null);
                    setReloadKey((previous) => previous + 1);
                  }}
                  className="text-white/70 hover:text-white text-[10px] underline ml-1 cursor-pointer"
                >
                  Reload
                </button>
              </div>
            </div>
          ) : (
            <div className="absolute inset-0 z-20 bg-[#12141C] text-white px-5 pt-14 pb-5 flex flex-col items-center justify-center text-center" role="alert">
              <AlertCircle size={28} className="text-rose-500 mb-3 shrink-0" />
              <h3 className="serif text-[22px] mb-2 text-white">Preview couldn’t finish</h3>
              <p className="text-[12px] text-white/60 max-w-[300px] leading-relaxed max-h-40 overflow-y-auto break-words">{visibleError}</p>
              <div className="flex flex-wrap justify-center gap-2 mt-4">
                <button
                  onClick={() => {
                    setRenderError(null);
                    setReloadKey((previous) => previous + 1);
                  }}
                  className="px-3.5 py-2 rounded-full bg-[#D5FF40] hover:bg-[#C0EC2B] text-[#0A0B0E] font-bold text-[11px] flex items-center gap-1.5 shadow-xs transition cursor-pointer"
                >
                  <RotateCcw size={12} /> Reload preview
                </button>
                {onRetry && (
                  <button
                    onClick={onRetry}
                    title="Discard this JSX code and generate fresh code with AI"
                    className="px-3 py-2 rounded-full bg-[#14161D]/20 hover:bg-[#14161D]/40 border border-white/15 text-white/70 hover:text-white text-[11px] flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <RefreshCw size={12} /> Rebuild code with AI
                  </button>
                )}
              </div>
            </div>
          )
        ) : !transparent && (isGenerating || !isLoaded) && (
          <div className="absolute inset-0 z-20 bg-[#0B0C10] text-white flex flex-col items-center justify-center p-6 text-center select-none" role="status">
            {/* Ambient Dark Glow Background */}
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(213,255,64,0.14)_0%,transparent_65%)] pointer-events-none" />
            <div className="absolute inset-0 opacity-[0.035] pointer-events-none bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:16px_16px]" />

            <div className="w-full max-w-[270px] flex flex-col items-center relative z-10">
              <Pip
                mood={inferPipMoodFromContext(generatingStep, "thinking")}
                size={80}
                showDialogue={true}
                userInstruction={topic}
                dialogue={cleanZeeDialogue(generatingStep, inferPipMoodFromContext(generatingStep, "thinking"), false)}
              />
            </div>

            {/* Subtle Progress Bar */}
            <div className="absolute bottom-3.5 inset-x-5 flex items-center justify-center z-10">
              <div className="w-24 h-1 bg-[#14161D]/10 rounded-full overflow-hidden">
                <div className="h-full bg-gradient-to-r from-transparent via-[#D5FF40] to-transparent w-full animate-pulse" />
              </div>
            </div>
          </div>
        )}
      </div>

      {showControls && (
        <div className="absolute bottom-0 inset-x-0 z-30 bg-gradient-to-t from-black/90 via-black/70 to-transparent pt-6 pb-2.5 px-3 flex flex-col gap-1.5">
          <input type="range" min={0} max={totalVideoDuration} step={0.05} value={currentTime} onChange={(event) => handleSeek(Number(event.target.value))} disabled={!isLoaded || !!visibleError} className="w-full h-1.5 accent-[#D5FF40] disabled:opacity-40 cursor-pointer" aria-label="Seek animation" />
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button onClick={handleTogglePlay} disabled={!isLoaded || !!visibleError} aria-label={isPlaying ? "Pause" : "Play"} className="w-8 h-8 rounded-full bg-[#14161D]/20 text-white grid place-items-center disabled:opacity-40">
                {isPlaying ? <Pause size={14} /> : <Play size={14} />}
              </button>
              <button onClick={handleReplay} disabled={!isLoaded || !!visibleError} aria-label="Replay from start" className="w-8 h-8 rounded-full bg-[#14161D]/10 text-white grid place-items-center disabled:opacity-40">
                <RotateCcw size={13} />
              </button>
              <span className="mono text-[10px] text-white/90 tabular-nums">{currentTime.toFixed(1)} / {totalVideoDuration.toFixed(1)}s</span>
              <div className="ml-1.5 shrink-0" title={isPlaying ? "Zee is watching" : "Paused"}>
                <Pip mood={isPlaying ? "happy" : "idle"} size={22} interactive={false} />
              </div>
            </div>
            {onExportMP4 ? (
              <button
                onClick={onExportMP4}
                disabled={!isLoaded || !!visibleError}
                className="px-2.5 py-1 rounded-full bg-[#D5FF40] hover:bg-[#C0EC2B] text-[#0A0B0E] mono text-[9.5px] font-semibold flex items-center gap-1 transition shadow-xs active:scale-95 disabled:opacity-40"
                title="Download 1080x1920 60fps MP4 Reel"
              >
                <Download size={11} /> Download MP4
              </button>
            ) : (
              <button disabled className="text-[9px] text-white/40 flex items-center gap-1 cursor-not-allowed" title="Video export is not available yet">
                <Download size={12} /> MP4 soon
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
