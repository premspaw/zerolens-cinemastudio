"use client";

import React, { useState, useEffect, useRef, useMemo, useId } from "react";
import { Play, Pause, RotateCcw, Maximize2, Minimize2, Download, Loader2, AlertCircle, RefreshCw, Move, Pencil, Trash2, Check, Subtitles } from "lucide-react";
import { createSparkPreviewDocument } from "@zeroedits/components/spark-preview-document";
import Pip, { inferPipMoodFromContext, cleanZeeDialogue } from "@zeroedits/components/Pip";
import CaptionLayerOverlay, { type RawWord } from "@zeroedits/components/CaptionLayerOverlay";
import { CAPTION_STYLES, type CaptionStyleId, ensureGoogleFontsLoaded } from "@zeroedits/lib/captions/styles";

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
  onRegisterSeek?: (seekFn: ((time: number) => void) | null) => void;
  externalLayerEditMode?: boolean;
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
  onRegisterSeek,
  externalLayerEditMode,
}: SparkLiveRunnerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoAreaRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const isLoadedRef = useRef(false);
  const lastDirectSeekRef = useRef<number>(-1);
  const pendingSeekRef = useRef<number | null>(null);
  const callbacksRef = useRef({ onReady, onError, onTimeUpdate, onRegisterSeek });
  callbacksRef.current = { onReady, onError, onTimeUpdate, onRegisterSeek };
  const instanceId = useId();
  const [isLoaded, setIsLoaded] = useState(false);
  const [isPlaying, setIsPlaying] = useState(
    typeof playbackIsPlaying === "boolean" ? playbackIsPlaying : true
  );
  const isPlayingRef = useRef<boolean>(isPlaying);
  isPlayingRef.current = isPlaying;
  const lastManualToggleAtRef = useRef<number>(0);

  // CC Subtitle Studio state (live word-synced captions for Z-Animator preview)
  const [ccPanelOpen, setCcPanelOpen] = useState(false);
  const [ccEnabled, setCcEnabled] = useState(false);
  const [ccStyleId, setCcStyleId] = useState<CaptionStyleId>("hormozi");
  const [ccSizeScale, setCcSizeScale] = useState(1.0);
  const [ccYPercent, setCcYPercent] = useState(82);

  useEffect(() => {
    if (ccEnabled || ccPanelOpen) {
      ensureGoogleFontsLoaded();
    }
  }, [ccEnabled, ccPanelOpen]);

  const captionWords: RawWord[] = useMemo(() => {
    if (Array.isArray(storyboard?.audioWords) && storyboard.audioWords.length > 0) {
      return storyboard.audioWords;
    }
    const sbBeats = Array.isArray(storyboard?.beats) ? storyboard.beats : [];
    const out: RawWord[] = [];
    for (const b of sbBeats) {
      if (Array.isArray(b?.words) && b.words.length > 0) {
        for (const w of b.words) {
          const txt = String(w?.word || w?.text || "").trim();
          if (txt) out.push({ word: txt, start: Number(w.start) || 0, end: Number(w.end) || (Number(w.start) || 0) + 0.25 });
        }
        continue;
      }
      const scriptText = String(b?.script || b?.text || b?.headline || "").trim();
      if (!scriptText) continue;
      const toks = scriptText.split(/\s+/).filter(Boolean);
      const s0 = Number(b?.start) || 0;
      const s1 = Math.max(s0 + 0.5, Number(b?.end) || s0 + 3);
      const step = (s1 - s0) / Math.max(1, toks.length);
      toks.forEach((tok, idx) => {
        out.push({
          word: tok,
          start: +(s0 + idx * step).toFixed(3),
          end: +(s0 + (idx + 1) * step).toFixed(3),
        });
      });
    }
    return out;
  }, [storyboard]);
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
  const [hideCaptions, setHideCaptions] = useState(false);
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
  const hasExternalClock = playbackTime !== undefined || typeof onRegisterSeek === "function";
  // Live interactive preview runs at 30fps so complex 1080x1920 animations never starve main-thread UI clicks;
  // MP4 export still renders deterministically at full FPS via VideoExportModal.
  const targetFps = 30;
  const srcDoc = useMemo(() => createSparkPreviewDocument({
    code,
    duration: totalVideoDuration,
    background,
    ink,
    previewId,
    fps: targetFps,
    externalSync: hasExternalClock,
    ...(transparent ? { stageWidth: 1080, stageHeight: 1920 } : {}),
  }), [code, totalVideoDuration, background, ink, previewId, targetFps, hasExternalClock, transparent]);

  // Suspend iframe animation loop whenever browser tab is backgrounded so mobile tabs burn 0% CPU
  useEffect(() => {
    if (typeof document === "undefined") return;
    const onVis = () => {
      if (!isLoadedRef.current || !iframeRef.current?.contentWindow) return;
      if (document.hidden) {
        iframeRef.current.contentWindow.postMessage({ type: "SET_PLAYING", previewId, isPlaying: false }, "*");
      } else if (isPlayingRef.current) {
        iframeRef.current.contentWindow.postMessage({ type: "SET_PLAYING", previewId, isPlaying: true }, "*");
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [previewId, playbackIsPlaying]);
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
    isLoadedRef.current = isLoaded;
  }, [isLoaded]);

  useEffect(() => {
    const directSeek = (time: number) => {
      const target = Math.max(0, Math.min(totalVideoDuration, Number(time) || 0));
      pendingSeekRef.current = target;
      if (!isLoadedRef.current) return;
      if (Math.abs(target - lastDirectSeekRef.current) < 0.0008) return;
      lastDirectSeekRef.current = target;
      iframeRef.current?.contentWindow?.postMessage({ type: "SEEK", previewId, time: target }, "*");
    };
    callbacksRef.current.onRegisterSeek?.(directSeek);
    return () => {
      callbacksRef.current.onRegisterSeek?.(null);
    };
  }, [previewId, totalVideoDuration]);

  useEffect(() => {
    if (!isLoaded || playbackTime === undefined) return;
    const target = Math.max(0, Math.min(totalVideoDuration, playbackTime));
    if (Math.abs(target - lastDirectSeekRef.current) < 0.002) return;
    lastDirectSeekRef.current = target;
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
    setIsPlaying(typeof playbackIsPlaying === "boolean" ? playbackIsPlaying : true);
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
        isLoadedRef.current = true;
        lastDirectSeekRef.current = -1;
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
        const initialPlayingState = typeof playbackIsPlaying === "boolean" ? playbackIsPlaying : true;
        setIsPlaying(initialPlayingState);
        iframeRef.current?.contentWindow?.postMessage({
          type: "SET_PLAYING",
          previewId,
          isPlaying: initialPlayingState,
        }, "*");
        const initialSeekTarget = Math.max(
          0,
          Math.min(
            totalVideoDuration,
            pendingSeekRef.current !== null
              ? pendingSeekRef.current
              : typeof playbackTime === "number"
              ? playbackTime
              : 0
          )
        );
        lastDirectSeekRef.current = initialSeekTarget;
        iframeRef.current?.contentWindow?.postMessage({
          type: "SEEK",
          previewId,
          time: initialSeekTarget,
        }, "*");
        callbacksRef.current.onReady?.();
      } else if (event.data.type === "SPARK_RENDER_ERROR") {
        window.clearTimeout(timeout);
        fail(typeof event.data.message === "string" ? event.data.message : "The animation failed to render.");
      } else if (event.data.type === "SPARK_TIME_UPDATE" && !failed) {
        const recentlyToggled = Date.now() - lastManualToggleAtRef.current < 600;
        const desiredPlaying = isPlayingRef.current;
        if (recentlyToggled && !desiredPlaying && event.data.isPlaying === true) {
          // Stale frame queued before iframe processed SET_PLAYING(false); re-assert pause and drop frame
          iframeRef.current?.contentWindow?.postMessage({ type: "SET_PLAYING", previewId, isPlaying: false }, "*");
          return;
        }
        if (Number.isFinite(event.data.currentTime)) {
          setCurrentTime((prev) =>
            Math.abs(prev - event.data.currentTime) >= 0.12 || event.data.currentTime === 0
              ? event.data.currentTime
              : prev
          );
        }
        if (!recentlyToggled && typeof event.data.isPlaying === "boolean") {
          setIsPlaying(event.data.isPlaying);
        }
        if (Number.isFinite(event.data.currentTime)) {
          callbacksRef.current.onTimeUpdate?.(
            event.data.currentTime,
            recentlyToggled ? desiredPlaying : event.data.isPlaying !== false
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
    const nextState = !isPlayingRef.current;
    lastManualToggleAtRef.current = Date.now();
    isPlayingRef.current = nextState;
    setIsPlaying(nextState);
    sendCommand("SET_PLAYING", { isPlaying: nextState });
    callbacksRef.current.onTimeUpdate?.(currentTime, nextState);
    onPlayStateChange?.(nextState);
    // Only invoke blind toggle callback when parent `playbackIsPlaying` actually differs from `nextState`
    // so an out-of-sync parent can NEVER flip false -> true and immediately un-pause the animation!
    if (typeof playbackIsPlaying !== "boolean" || playbackIsPlaying !== nextState) {
      onTogglePlay?.();
    }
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
  useEffect(() => {
    if (typeof externalLayerEditMode !== "boolean") return;
    layerEditModeRef.current = externalLayerEditMode;
    setIsLayerEditMode(externalLayerEditMode);
    if (!externalLayerEditMode) {
      setSelectedLayerKey(null);
      setSelectedLayerText("");
    }
    iframeRef.current?.contentWindow?.postMessage({ type: "EDIT_LAYERS", previewId, enabled: externalLayerEditMode }, "*");
  }, [externalLayerEditMode, previewId]);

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
    setHideCaptions(false);
    setSelectedLayerKey(null);
    setSelectedLayerText("");
    try { sessionStorage.removeItem(layerEditKey); } catch {}
    iframeRef.current?.contentWindow?.postMessage({ type: "RESTORE_ALL_LAYERS", previewId }, "*");
  };

  const handleToggleHideCaptions = () => {
    const next = !hideCaptions;
    setHideCaptions(next);
    if (next) setHasModifications(true);
    iframeRef.current?.contentWindow?.postMessage({ type: "SET_HIDE_CAPTIONS", previewId, hide: next }, "*");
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
      className={`group relative w-full flex flex-col gap-2 ${
        transparent
          ? "h-full bg-transparent border-0 shadow-none"
          : ""
      } text-white ${className}`}
    >
      {/* Pure, Unobstructed 9:16 Video Viewport — sized to fit one screen with bottom controls */}
      <div
        ref={videoAreaRef}
        className={
          transparent
            ? "relative w-full h-full overflow-hidden"
            : "relative mx-auto overflow-hidden rounded-[20px] border-2 border-[#1E2028] bg-[#0B0C10] shadow-[0_18px_50px_-22px_rgba(0,0,0,0.6)]"
        }
        style={
          transparent
            ? undefined
            : {
                aspectRatio,
                width: "min(100%, calc(var(--preview-video-max-h, calc(100dvh - 210px)) * 9 / 16))",
              }
        }
      >
        {showControls && !transparent && (
          <button
            type="button"
            onClick={handleFullscreen}
            aria-label={isFullscreen ? "Exit fullscreen" : "Expand preview"}
            title={isFullscreen ? "Exit fullscreen" : "Expand preview"}
            className="absolute top-2.5 right-2.5 z-30 w-7 h-7 rounded-full grid place-items-center bg-black/55 hover:bg-black/80 backdrop-blur-md text-white/90 hover:text-white border border-white/15 transition active:scale-95 cursor-pointer"
          >
            {isFullscreen ? <Minimize2 size={12} /> : <Maximize2 size={12} />}
          </button>
        )}
        {!visibleError && code && !isGenerating && (
          <iframe
            key={previewId}
            ref={iframeRef}
            srcDoc={srcDoc}
            sandbox="allow-scripts"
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
        {!transparent && ccEnabled && captionWords.length > 0 && !visibleError && !isGenerating && (
          <div className="absolute inset-0 z-[15] pointer-events-none">
            <CaptionLayerOverlay
              words={captionWords}
              currentTime={currentTime}
              styleId={ccStyleId}
              sizeScale={ccSizeScale}
              captionYPercent={ccYPercent}
              hideCaptions={false}
            />
          </div>
        )}
        {visibleError && !isGenerating ? (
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
                {Boolean(code && code.trim().length > 20) && (
                  <button
                    onClick={() => {
                      setRenderError(null);
                      setReloadKey((previous) => previous + 1);
                    }}
                    className="px-3.5 py-2 rounded-full bg-[#D5FF40] hover:bg-[#C0EC2B] text-[#0A0B0E] font-bold text-[11px] flex items-center gap-1.5 shadow-xs transition cursor-pointer"
                  >
                    <RotateCcw size={12} /> Reload preview
                  </button>
                )}
                {onRetry && (
                  <button
                    onClick={onRetry}
                    title="Generate animation with AI"
                    className={`px-3.5 py-2 rounded-full text-[11px] font-bold flex items-center gap-1.5 transition cursor-pointer ${
                      code && code.trim().length > 20
                        ? "bg-[#14161D]/20 hover:bg-[#14161D]/40 border border-white/15 text-white/70 hover:text-white"
                        : "bg-[#D5FF40] hover:bg-[#C0EC2B] text-[#0A0B0E] shadow-xs"
                    }`}
                  >
                    <RefreshCw size={12} /> {code && code.trim().length > 20 ? "Rebuild code with AI" : "Retry animation"}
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
        <div className="w-full rounded-2xl border border-[#2A2E3D] bg-[#12141A] p-2.5 flex flex-col gap-2 shadow-[0_10px_28px_rgba(0,0,0,0.45)] font-['Poppins',sans-serif]">
          {/* Seek Bar */}
          <input
            type="range"
            min={0}
            max={totalVideoDuration}
            step={0.05}
            value={currentTime}
            onChange={(event) => handleSeek(Number(event.target.value))}
            disabled={!isLoaded || !!visibleError}
            className="w-full h-1.5 accent-[#D5FF40] disabled:opacity-40 cursor-pointer"
            aria-label="Seek animation"
          />

          {/* Primary Controls Row — strictly below 9:16 preview */}
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5">
              <button data-zl-action="play"
                onClick={handleTogglePlay}
                disabled={!isLoaded || !!visibleError}
                aria-label={isPlaying ? "Pause" : "Play"}
                className="w-7 h-7 rounded-full bg-[#D5FF40] hover:bg-[#C0EC2B] text-[#0A0B0E] grid place-items-center transition active:scale-95 disabled:opacity-40 cursor-pointer shadow-sm"
              >
                {isPlaying ? <Pause size={13} fill="currentColor" /> : <Play size={13} fill="currentColor" className="ml-0.5" />}
              </button>
              <button
                onClick={handleReplay}
                disabled={!isLoaded || !!visibleError}
                aria-label="Replay from start"
                className="w-6 h-6 rounded-full bg-[#14161D] hover:bg-[#2A2E3D] border border-[#2A2E3D] text-[#C0C2B8] hover:text-white grid place-items-center transition active:scale-95 disabled:opacity-40 cursor-pointer"
              >
                <RotateCcw size={11} />
              </button>
              <span className="mono text-[9.5px] font-semibold text-[#C0C2B8] tabular-nums">
                {currentTime.toFixed(1)} / {totalVideoDuration.toFixed(1)}s
              </span>
              <div className="shrink-0" title={isPlaying ? "Zee is watching" : "Paused"}>
                <Pip mood={isPlaying ? "happy" : "idle"} size={20} interactive={false} />
              </div>
            </div>

            <div className="flex items-center gap-1">
              {code && !isGenerating && !visibleError && (
                <button
                  type="button"
                  onClick={() => {
                    if (!ccPanelOpen && !ccEnabled) setCcEnabled(true);
                    setCcPanelOpen((prev) => !prev);
                  }}
                  aria-pressed={ccEnabled || ccPanelOpen}
                  title="CC Subtitle Studio: Style, size & position captions"
                  className={`h-7 px-2.5 rounded-full flex items-center gap-1 text-[10px] font-semibold border transition active:scale-95 cursor-pointer ${
                    ccEnabled || ccPanelOpen
                      ? "bg-[#D5FF40]/18 text-[#D5FF40] border-[#D5FF40]/50"
                      : "bg-[#14161D] hover:bg-[#1C1F2B] text-[#C0C2B8] hover:text-white border-[#2A2E3D]"
                  }`}
                >
                  <Subtitles size={11} />
                  <span>CC</span>
                </button>
              )}

              {code && !isGenerating && !visibleError && (
                <button
                  type="button"
                  onClick={toggleLayerEditMode}
                  aria-pressed={isLayerEditMode}
                  aria-label={isLayerEditMode ? "Done editing layers" : "Edit preview layers"}
                  title="Select, move, or delete words and layers"
                  className={`h-7 px-2.5 rounded-full flex items-center gap-1 text-[10px] font-semibold border transition active:scale-95 cursor-pointer ${
                    isLayerEditMode
                      ? "bg-sky-500/20 text-sky-200 border-sky-400/50"
                      : "bg-[#14161D] hover:bg-[#1C1F2B] text-[#C0C2B8] hover:text-white border-[#2A2E3D]"
                  }`}
                >
                  {isLayerEditMode ? <Check size={11} className="text-sky-300" /> : <Pencil size={11} className="text-sky-300" />}
                  <span>{isLayerEditMode ? "Done" : "Edit"}</span>
                </button>
              )}

              {onExportMP4 ? (
                <button
                  type="button"
                  onClick={onExportMP4}
                  disabled={!isLoaded || !!visibleError}
                  className="h-7 px-2.5 rounded-full bg-[#D5FF40] hover:bg-[#C0EC2B] text-[#0A0B0E] mono text-[9.5px] font-bold flex items-center gap-1 transition shadow-xs active:scale-95 disabled:opacity-40 cursor-pointer"
                  title="Download 1080x1920 60fps MP4 Reel"
                >
                  <Download size={11} /> MP4
                </button>
              ) : (
                <button disabled className="text-[9px] text-white/40 flex items-center gap-1 cursor-not-allowed px-1.5" title="Video export is not available yet">
                  <Download size={11} /> Soon
                </button>
              )}
            </div>
          </div>

          {ccPanelOpen && (
            <div className="mt-1 rounded-xl border border-[#2A2E3D] bg-[#0B0C0E] p-2.5 flex flex-col gap-2.5 text-white">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Subtitles size={12} className="text-[#D5FF40]" />
                  <span className="text-[11px] font-bold tracking-tight">CC Subtitle Studio</span>
                </div>
                <button
                  type="button"
                  onClick={() => setCcEnabled((v) => !v)}
                  className={`px-2 py-0.5 rounded-full text-[9.5px] font-bold border transition cursor-pointer ${
                    ccEnabled
                      ? "bg-[#D5FF40] text-[#0A0B0E] border-[#D5FF40]"
                      : "bg-[#14161D] text-neutral-400 border-[#2A2E3D]"
                  }`}
                >
                  {ccEnabled ? "ON" : "OFF"}
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1">
                {(Object.keys(CAPTION_STYLES) as CaptionStyleId[]).map((id) => {
                  const st = CAPTION_STYLES[id];
                  const active = ccStyleId === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setCcStyleId(id);
                        setCcEnabled(true);
                      }}
                      className={`px-2 py-1 rounded-lg text-[9.5px] font-semibold border truncate transition cursor-pointer ${
                        active
                          ? "bg-[#D5FF40]/20 text-[#D5FF40] border-[#D5FF40]/60"
                          : "bg-[#14161D] text-neutral-300 border-[#2A2E3D] hover:border-white/25"
                      }`}
                    >
                      {st.label}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-0.5">
                <label className="flex flex-col gap-1 text-[9.5px] text-neutral-400">
                  <span className="flex justify-between">
                    <span>Size</span>
                    <span className="mono text-white">{Math.round(ccSizeScale * 100)}%</span>
                  </span>
                  <input
                    type="range"
                    min={0.7}
                    max={1.5}
                    step={0.05}
                    value={ccSizeScale}
                    onChange={(e) => setCcSizeScale(Number(e.target.value))}
                    className="w-full h-1 accent-[#D5FF40] cursor-pointer"
                  />
                </label>
                <label className="flex flex-col gap-1 text-[9.5px] text-neutral-400">
                  <span className="flex justify-between">
                    <span>Position Y</span>
                    <span className="mono text-white">{ccYPercent}%</span>
                  </span>
                  <input
                    type="range"
                    min={20}
                    max={90}
                    step={1}
                    value={ccYPercent}
                    onChange={(e) => setCcYPercent(Number(e.target.value))}
                    className="w-full h-1 accent-[#D5FF40] cursor-pointer"
                  />
                </label>
              </div>
            </div>
          )}

          {/* Docked Layer Editor Panel — opens BELOW the 9:16 video so the full frame stays 100% visible */}
          {isLayerEditMode && isLoaded && !visibleError && (
            <div className="pt-2 border-t border-[#2A2E3D] flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-300 border border-sky-400/30 text-[9.5px] font-bold tracking-wide shrink-0">
                    <Move size={10} /> Layer Editor
                  </span>
                  {selectedLayerKey ? (
                    <span className="font-mono text-[10px] text-white truncate max-w-[140px] bg-[#0A0B0E] px-2 py-0.5 rounded border border-[#2A2E3D]">
                      &ldquo;{selectedLayerText || "item"}&rdquo;
                    </span>
                  ) : (
                    <span className="text-[10px] text-[#9CA3AF] truncate">
                      Click any word or layer on video to select · Drag to move
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={handleToggleHideCaptions}
                    title={hideCaptions ? "Show captions on this animation" : "Remove captions from this animation"}
                    className={`px-2 py-0.5 rounded-full border text-[9.5px] font-semibold flex items-center gap-1 transition active:scale-95 cursor-pointer ${
                      hideCaptions
                        ? "bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border-emerald-500/45"
                        : "bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 border-amber-500/40"
                    }`}
                  >
                    <Trash2 size={10} /> {hideCaptions ? "Show Captions" : "Remove Captions"}
                  </button>
                  {hasModifications && (
                    <button
                      type="button"
                      onClick={handleResetLayers}
                      title="Reset moved positions and restore deleted items"
                      className="px-2 py-0.5 rounded-full bg-[#14161D] hover:bg-[#2A2E3D] text-[#C0C2B8] hover:text-white border border-[#2A2E3D] text-[9.5px] font-medium flex items-center gap-1 transition cursor-pointer"
                    >
                      <RotateCcw size={10} /> Reset
                    </button>
                  )}
                  {selectedLayerKey && (
                    <button
                      type="button"
                      onClick={handleDeleteSelected}
                      className="px-2 py-0.5 rounded-full bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 border border-rose-500/45 text-[9.5px] font-semibold flex items-center gap-1 transition active:scale-95 cursor-pointer"
                      title="Delete selected item (or press Delete / Backspace)"
                    >
                      <Trash2 size={10} /> Delete
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
