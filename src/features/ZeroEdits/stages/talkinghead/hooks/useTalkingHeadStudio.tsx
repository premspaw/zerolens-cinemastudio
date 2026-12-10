"use client";

import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import {
  ExplainerLayoutMode,
  PaletteId,
  VisualPalette,
  PALETTES,
  WordItem,
  SpokenStepBeat,
  SpokenContrastPlan,
  FaceSpaceCallout,
  SceneSegment,
  GalleryClipItem,
  buildSceneDialoguePlan,
  resolveActivePalette,
  extractWordsFromPlan,
  buildExplainerScenes,
  preloadExplainerBrollImages,
  ensureExplainerFontsLoaded,
  renderExplainerFrameToCanvas,
  exportExactExplainerMp4,
  inferIconKey,
  inferStoryVisualArchetype,
} from "@zeroedits/lib/pipeline-b/explainer-canvas-renderer";
import { CaptionStyleId, CAPTION_STYLES, CAPTION_STYLE_LIST } from "@zeroedits/lib/captions/styles";
import { fetchGenerationWithPolling } from "@zeroedits/lib/studio-generators";
import { getApiUrl } from "../../../../../config/apiConfig";
import { canShareVideoFiles, getMobilePlatformInfo } from "../../../utils/mobileGallerySave";
import { planStudioSoundDesign } from "../../../lib/studioSoundDesign";
import { playSceneSound } from "../../../views/script-room/lib/sceneSoundDesign";
import { type TalkingHeadExplainerStageProps } from "../talkingHeadConstants";

export function useTalkingHeadStudio({
  cleanVideoUrl,
  finalVideoUrl,
  runId: propRunId,
  editPlan,
  sparkCode = "",
  beats = [],
  topic = "Personal Story",
  compact = false,
  previewCropRatio = "9:16",
  galleryClips = [],
  soundEffectsUrl,
  soundEffectsEnabled = true,
  externalIsPlaying,
  onExternalTogglePlay,
  onExportMP4,
  onRecreateScene,
}: TalkingHeadExplainerStageProps = {}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const brollImagesRef = useRef<Record<string, HTMLImageElement | HTMLVideoElement>>({});
  const soundEffectsAudioRef = useRef<HTMLAudioElement | null>(null);

  const isCutoutTemplate =
    editPlan?.templateId === "cutout" || editPlan?.templateId === "samCutoutExplainer";

  const [layoutMode, setLayoutMode] = useState<ExplainerLayoutMode>(
    isCutoutTemplate ? "cutout_reel" : "auto_reel"
  );

  useEffect(() => {
    if (isCutoutTemplate) {
      setLayoutMode("cutout_reel");
    } else {
      setLayoutMode("auto_reel");
    }
  }, [editPlan?.templateId, isCutoutTemplate]);
  const [showZaiInstructions, setShowZaiInstructions] = useState(false);
  const [paletteChoice, setPaletteChoice] = useState<PaletteId>("auto");
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const userExplicitlyMutedRef = useRef(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState<number>(editPlan?.cleanDuration || 15);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [isDownloadingMp3, setIsDownloadingMp3] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [downloadModal, setDownloadModal] = useState<{
    isOpen: boolean;
    status: "rendering" | "downloading" | "ready" | "error";
    progress: number;
    stepMessage: string;
    blobUrl?: string;
    blob?: Blob | null;
    directUrl?: string;
    filename: string;
    error?: string;
  } | null>(null);

  // =========================================================================
  // INTERACTIVE EDITING STATE
  // =========================================================================
  const [isEditMode, setIsEditMode] = useState(false);

  useEffect(() => {
    if (isEditMode && videoRef.current && !videoRef.current.paused) {
      videoRef.current.pause();
    }
  }, [isEditMode]);
  const [hiddenCalloutIds, setHiddenCalloutIds] = useState<Set<string>>(new Set());
  const [captionPosition, setCaptionPosition] = useState<"bottom" | "center" | "top">("bottom");
  const [captionYPercent, setCaptionYPercent] = useState<number>(84.6);
  const [isDraggingCaptions, setIsDraggingCaptions] = useState(false);
  const [captionYOffset, setCaptionYOffset] = useState<number>(0);
  const [hideCaptions, setHideCaptions] = useState(false);

  // CC Subtitles Studio State
  const [captionStyleId, setCaptionStyleId] = useState<CaptionStyleId>("hormozi");
  const [captionSizeScale, setCaptionSizeScale] = useState<number>(1.0);
  const [showCCStudio, setShowCCStudio] = useState<boolean>(false);
  const [customWords, setCustomWords] = useState<WordItem[] | null>(null);
  const [customTranscriptInput, setCustomTranscriptInput] = useState<string>("");
  const [showTranscriptPasteBox, setShowTranscriptPasteBox] = useState<boolean>(false);
  const [recreatingSceneIdx, setRecreatingSceneIdx] = useState<number | null>(null);

  // Cutout Positioning & Scale State (25% bigger base, corner default, interactive hold-to-move)
  const [cutoutSide, setCutoutSide] = useState<"left" | "right">("left");
  const [isCustomCutoutPos, setIsCustomCutoutPos] = useState<boolean>(false);
  const [cutoutXPercent, setCutoutXPercent] = useState<number>(5.7);
  const [cutoutYPercent, setCutoutYPercent] = useState<number>(86.6);
  const [cutoutScale, setCutoutScale] = useState<number>(1.0);
  const [isDraggingCutout, setIsDraggingCutout] = useState<boolean>(false);
  const cutoutDragStartRef = useRef<{
    clientX: number;
    clientY: number;
    startX: number;
    startY: number;
  } | null>(null);

  // Inline Callout Editor Popover
  const [editingCallout, setEditingCallout] = useState<{
    sceneIdx: number;
    calloutId: string;
    title: string;
    subtitle: string;
  } | null>(null);

  const currentTimeRef = useRef(0);
  const lastUiScrubUpdateRef = useRef(0);
  const hasDraggedRef = useRef(false);
  const sparkSeekRef = useRef<((time: number) => void) | null>(null);
  const activeSparkStartRef = useRef(0);
  const registerSparkSeek = useCallback((fn: ((time: number) => void) | null) => {
    sparkSeekRef.current = fn;
  }, []);

  const palette = useMemo(
    () => resolveActivePalette(paletteChoice, topic, editPlan),
    [paletteChoice, topic, editPlan]
  );

  const runId =
    propRunId ||
    editPlan?.runId ||
    (cleanVideoUrl ? cleanVideoUrl.match(/run-b-[^/?#&]+/)?.[0] : undefined) ||
    (finalVideoUrl ? finalVideoUrl.match(/run-b-[^/?#&]+/)?.[0] : undefined);

  const serverFinalUrl = runId ? getApiUrl(`/api/pipeline-b/media/${runId}/final`) : (finalVideoUrl?.startsWith("/api/") ? getApiUrl(finalVideoUrl) : finalVideoUrl);
  const rawCleanSource = cleanVideoUrl || (editPlan as any)?.cleanVideoUrl;
  const isLocalBlobSource = Boolean(
    rawCleanSource && (rawCleanSource.startsWith("blob:") || rawCleanSource.startsWith("data:"))
  );
  const normalizedCleanUrl = rawCleanSource
    ? rawCleanSource.replace(/\/final(\?.*)?$/, "/clean$1")
    : undefined;
  const resolvedCleanUrl = normalizedCleanUrl?.startsWith("/api/") ? getApiUrl(normalizedCleanUrl) : normalizedCleanUrl;
  // Always route server runs through our same-origin media proxy first so <video crossOrigin="anonymous"> + <canvas> never hit third-party CORS blocks
  const serverCleanUrl = runId
    ? getApiUrl(`/api/pipeline-b/media/${runId}/clean`)
    : resolvedCleanUrl;

  // Always use the clean cut video as the source for the unified template + live CC canvas stage
  const activeVideoSrc = isLocalBlobSource ? rawCleanSource : (serverCleanUrl || resolvedCleanUrl || serverFinalUrl || finalVideoUrl);
  const videoFallbackSources = useMemo(() => {
    const rawList = isLocalBlobSource
      ? [rawCleanSource, serverCleanUrl, resolvedCleanUrl, serverFinalUrl, finalVideoUrl]
      : [serverCleanUrl, resolvedCleanUrl, serverFinalUrl, finalVideoUrl];
    const seen = new Set<string>();
    const out: string[] = [];
    for (const url of rawList) {
      if (typeof url === "string" && url.trim() && !seen.has(url.trim())) {
        seen.add(url.trim());
        out.push(url.trim());
      }
    }
    return out;
  }, [isLocalBlobSource, rawCleanSource, serverCleanUrl, resolvedCleanUrl, serverFinalUrl, finalVideoUrl]);

  const effectiveSfxUrl = soundEffectsEnabled
    ? (soundEffectsUrl ||
        (editPlan as any)?.soundEffectsTrack?.url ||
        (editPlan as any)?.soundEffectsUrl ||
        (runId ? `/api/pipeline-b/media/${runId}/sfx` : undefined))
    : undefined;
  const sfxReadyRef = useRef(false);
  const firedWebSfxRef = useRef<Set<number>>(new Set());
  const lastWebSfxTimeRef = useRef(0);

  // 1. Extract word-by-word timestamps
  useEffect(() => {
    setCustomWords(null);
    setExportError(null);
    setHiddenCalloutIds(new Set());
  }, [propRunId, cleanVideoUrl]);

  const words: WordItem[] = useMemo(() => {
    return extractWordsFromPlan(editPlan, beats);
  }, [editPlan, beats]);

  const effectiveWords = useMemo(() => {
    return customWords && customWords.length > 0 ? customWords : words;
  }, [customWords, words]);

  // 2. Build Base Dialogue-Synced Story Explainer Timeline (with Personal Gallery B-Roll matching)
  const initialScenes: SceneSegment[] = useMemo(() => {
    return buildExplainerScenes(duration, editPlan, effectiveWords, beats, topic, galleryClips);
  }, [duration, editPlan, effectiveWords, beats, topic, galleryClips]);

  // 3. Mutable user scene segments (allows modifying headlineText, callouts, etc.)
  const [userScenes, setUserScenes] = useState<SceneSegment[]>([]);

  useEffect(() => {
    setUserScenes((prev) => {
      if (!prev.length) return initialScenes;
      return initialScenes.map((scene, idx) => {
        const prevOverride =
          prev.find((p) => p.manualShotOverride && (p.id === scene.id || Math.abs(p.start - scene.start) < 0.25)) ||
          (prev[idx]?.manualShotOverride ? prev[idx] : undefined);
        return prevOverride
          ? {
              ...scene,
              shotType: prevOverride.shotType,
              manualShotOverride: true,
              animationLeadInSec: prevOverride.animationLeadInSec,
            }
          : scene;
      });
    });
  }, [initialScenes]);

  const activeScenes = userScenes.length > 0 ? userScenes : initialScenes;

  // Derive current scene index based on currentTime
  const activeSceneIndex = useMemo(() => {
    if (activeScenes.length === 0) return 0;
    const idx = activeScenes.findIndex(
      (s, i) =>
        currentTime >= s.start &&
        (i === activeScenes.length - 1 ? currentTime <= s.end + 0.5 : currentTime < s.end)
    );
    if (idx !== -1) return idx;
    for (let i = 0; i < activeScenes.length; i++) {
      if (
        currentTime >= activeScenes[i].start &&
        (i === activeScenes.length - 1 || currentTime < activeScenes[i + 1].start)
      ) {
        return i;
      }
    }
    return currentTime < activeScenes[0].start ? 0 : activeScenes.length - 1;
  }, [currentTime, activeScenes]);

  const activeScene = activeScenes[activeSceneIndex] || activeScenes[0];
  const activeVisualSegment = (editPlan?.visualSegments || []).find(
    (segment: any, index: number) => currentTime >= Number(segment.start || 0) &&
      (index === (editPlan?.visualSegments?.length || 0) - 1
        ? currentTime <= Number(segment.end || 0) + 0.05
        : currentTime < Number(segment.end || 0))
  );
  const activeCameraZoom = (() => {
    const pacing = Array.isArray(activeVisualSegment?.cameraPacing)
      ? activeVisualSegment.cameraPacing
      : [];
    const localTime = Math.max(0, currentTime - Number(activeVisualSegment?.start || 0));
    let zoom = Number(activeVisualSegment?.cameraZoom) || 1;
    for (const beat of pacing) {
      if (Number(beat.time) > localTime) break;
      if (Number.isFinite(Number(beat.zoom))) zoom = Number(beat.zoom);
    }
    return Math.min(1.28, Math.max(1, zoom));
  })();
  const activeSceneSparkCode = typeof activeVisualSegment?.sparkCode === "string"
    ? activeVisualSegment.sparkCode
    : "";
  const hasExplicitSceneSpark = activeSceneSparkCode.trim().length > 30;
  // Detect animated beat windows in Hydrogen's MasterReel (supports optional eventId prefix before start/end/tier)
  const sparkCoveredWindows = useMemo(() => {
    if (!sparkCode || sparkCode.trim().length <= 30) return [];
    const matches = [
      ...sparkCode.matchAll(/\{[^}]*?\bstart:\s*([0-9.]+)\s*,\s*end:\s*([0-9.]+)\s*,\s*tier:\s*['"]([^'"]+)['"]/g),
    ];
    return matches
      .filter((m) => m[3] !== "tier1_rhythm")
      .map((m) => ({ start: Number(m[1]), end: Number(m[2]) }));
  }, [sparkCode]);
  const hasMasterSpark = sparkCode.trim().length > 30;
  const [sparkOverlayReady, setSparkOverlayReady] = useState(false);
  const [sparkOverlayFailed, setSparkOverlayFailed] = useState(false);

  const isUserSpeakerOverride = Boolean(
    activeScene?.manualShotOverride && activeScene?.shotType === "fullscreen_speaker"
  );
  const isUserAnimOverride = Boolean(
    activeScene?.manualShotOverride &&
      (activeScene?.shotType === "fullscreen_animation" || activeScene?.shotType === "sam_cutout")
  );

  const rawActiveSparkCode = hasExplicitSceneSpark
    ? activeSceneSparkCode
    : (hasMasterSpark ? sparkCode : "");
  // If user toggled this scene to SPEAKER in the timeline, hide the Spark overlay for this beat
  const activeSparkCode = isUserSpeakerOverride ? "" : rawActiveSparkCode;

  useEffect(() => {
    setSparkOverlayReady(false);
    setSparkOverlayFailed(false);
  }, [activeSparkCode]);

  const onSparkReady = useCallback(() => {
    setSparkOverlayReady(true);
    setSparkOverlayFailed(false);
    const seekT = Math.max(0, currentTimeRef.current - activeSparkStartRef.current);
    sparkSeekRef.current?.(seekT);
  }, []);

  const onSparkError = useCallback(() => {
    setSparkOverlayFailed(true);
  }, []);
  const activeSparkStart = hasExplicitSceneSpark ? Number(activeVisualSegment?.start || 0) : 0;
  activeSparkStartRef.current = activeSparkStart;
  const activeSparkDuration = hasExplicitSceneSpark
    ? Math.max(0.5, Number(activeVisualSegment?.end || 0) - activeSparkStart)
    : duration;
  const hasSparkAtCurrentTime = useMemo(() => {
    if (isUserSpeakerOverride) return false;
    if (hasExplicitSceneSpark) return true;
    if (!hasMasterSpark) return false;
    if (sparkCoveredWindows.length === 0) return !activeVideoSrc;
    return sparkCoveredWindows.some((w) => currentTime >= w.start && currentTime < w.end);
  }, [isUserSpeakerOverride, hasExplicitSceneSpark, hasMasterSpark, sparkCoveredWindows, activeVideoSrc, currentTime]);

  // Derive active callout within current scene
  const activeFaceCallout = useMemo(() => {
    if (!activeScene || !activeScene.faceCallouts || activeScene.faceCallouts.length === 0) {
      return null;
    }
    const visible = activeScene.faceCallouts.filter((c) => !hiddenCalloutIds.has(c.id));
    let match: FaceSpaceCallout | null = null;
    for (const c of visible) {
      if (currentTime >= c.triggerTime - 0.08) {
        match = c;
      }
    }
    return match || visible[0] || null;
  }, [activeScene, currentTime, hiddenCalloutIds]);

  // Preload fonts
  useEffect(() => {
    ensureExplainerFontsLoaded();
  }, []);

  // Preload scene B-roll images
  useEffect(() => {
    let cancelled = false;
    preloadExplainerBrollImages(activeScenes).then((map) => {
      if (!cancelled) {
        brollImagesRef.current = map;
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activeScenes]);

  // Smooth mouse pointer drag tracking for CC Titles across Top, Center, Bottom
  useEffect(() => {
    if (!isDraggingCaptions) return;

    const handlePointerMove = (e: PointerEvent) => {
      if (!containerRef.current) return;
      hasDraggedRef.current = true;
      const rect = containerRef.current.getBoundingClientRect();
      let pct = ((e.clientY - rect.top) / rect.height) * 100;
      pct = Math.max(12, Math.min(88, pct));

      // Magnetic snap targets: Top (14.5%), Center (50.0%), Bottom (84.6%)
      const SNAP_THRESH = 3.8;
      if (Math.abs(pct - 14.5) < SNAP_THRESH) {
        pct = 14.5;
        setCaptionPosition("top");
      } else if (Math.abs(pct - 50.0) < SNAP_THRESH) {
        pct = 50.0;
        setCaptionPosition("center");
      } else if (Math.abs(pct - 84.6) < SNAP_THRESH) {
        pct = 84.6;
        setCaptionPosition("bottom");
      } else {
        if (pct < 32) setCaptionPosition("top");
        else if (pct < 68) setCaptionPosition("center");
        else setCaptionPosition("bottom");
      }

      setCaptionYPercent(pct);
      setCaptionYOffset(0);
    };

    const handlePointerUp = () => {
      setIsDraggingCaptions(false);
      setTimeout(() => {
        hasDraggedRef.current = false;
      }, 200);
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
    };
  }, [isDraggingCaptions]);

  // Base cutout size is 450x575 (25% bigger than previous 360x460 base)
  const baseCutW = 450;
  const baseCutH = 575;
  const effectiveCutW = Math.round(baseCutW * cutoutScale);
  const effectiveCutH = Math.round(baseCutH * cutoutScale);

  const { computedCutX, computedCutY } = useMemo(() => {
    let cutX = 36;
    let cutY = 1920 - effectiveCutH - 180;

    if (isCustomCutoutPos) {
      cutX = Math.round((cutoutXPercent / 100) * (1080 - effectiveCutW));
      cutY = Math.round((cutoutYPercent / 100) * (1920 - effectiveCutH));
    } else if (cutoutSide === "right") {
      cutX = 1080 - effectiveCutW - 36;
      cutY = 1920 - effectiveCutH - 180;
    } else {
      cutX = 36;
      cutY = 1920 - effectiveCutH - 180;
    }

    cutX = Math.max(16, Math.min(1080 - effectiveCutW - 16, cutX));
    cutY = Math.max(80, Math.min(1920 - effectiveCutH - 40, cutY));

    return { computedCutX: cutX, computedCutY: cutY };
  }, [isCustomCutoutPos, cutoutSide, cutoutXPercent, cutoutYPercent, effectiveCutW, effectiveCutH]);

  const hotspotLeftPct = (computedCutX / 1080) * 100;
  const hotspotTopPct = (computedCutY / 1920) * 100;
  const hotspotWidthPct = (effectiveCutW / 1080) * 100;
  const hotspotHeightPct = (effectiveCutH / 1920) * 100;

  const handleCutoutPointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    hasDraggedRef.current = false;
    cutoutDragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      startX: computedCutX,
      startY: computedCutY,
    };
    setIsDraggingCutout(true);
    setIsCustomCutoutPos(true);
  };

  // Interactive Cutout Dragging (hold-to-move anywhere in preview player)
  useEffect(() => {
    if (!isDraggingCutout) return;

    const handlePointerMove = (e: PointerEvent) => {
      if (!containerRef.current || !cutoutDragStartRef.current) return;
      hasDraggedRef.current = true;
      const rect = containerRef.current.getBoundingClientRect();
      const scaleX = 1080 / rect.width;
      const scaleY = 1920 / rect.height;

      const dx = (e.clientX - cutoutDragStartRef.current.clientX) * scaleX;
      const dy = (e.clientY - cutoutDragStartRef.current.clientY) * scaleY;

      let newX = cutoutDragStartRef.current.startX + dx;
      let newY = cutoutDragStartRef.current.startY + dy;

      const maxMoveX = 1080 - effectiveCutW;
      const maxMoveY = 1920 - effectiveCutH;

      // Magnetic Snapping to Corners
      if (newX < 90 && newY > maxMoveY - 260) {
        newX = 36;
        newY = 1920 - effectiveCutH - 180;
        setCutoutSide("left");
        setIsCustomCutoutPos(false);
      } else if (newX > maxMoveX - 90 && newY > maxMoveY - 260) {
        newX = 1080 - effectiveCutW - 36;
        newY = 1920 - effectiveCutH - 180;
        setCutoutSide("right");
        setIsCustomCutoutPos(false);
      } else {
        setIsCustomCutoutPos(true);
      }

      newX = Math.max(16, Math.min(maxMoveX - 16, newX));
      newY = Math.max(80, Math.min(maxMoveY - 40, newY));

      const pctX = maxMoveX > 0 ? (newX / maxMoveX) * 100 : 0;
      const pctY = maxMoveY > 0 ? (newY / maxMoveY) * 100 : 0;

      setCutoutXPercent(pctX);
      setCutoutYPercent(pctY);
    };

    const handlePointerUp = () => {
      setIsDraggingCutout(false);
      cutoutDragStartRef.current = null;
      setTimeout(() => {
        hasDraggedRef.current = false;
      }, 200);
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
    };
  }, [isDraggingCutout, effectiveCutW, effectiveCutH]);

  const drawSingleFrame = useCallback(
    (overrideTime?: number) => {
      const v = videoRef.current;
      const c = canvasRef.current;
      if (!c) return;
      const ctx = c.getContext("2d");
      if (!ctx) return;
      const t =
        typeof overrideTime === "number"
          ? overrideTime
          : v && !v.paused
          ? v.currentTime
          : currentTimeRef.current;
      currentTimeRef.current = t;
      sparkSeekRef.current?.(Math.max(0, t - activeSparkStartRef.current));
      renderExplainerFrameToCanvas(ctx, v, t, {
        scenes: activeScenes,
        words: effectiveWords,
        duration: Math.max(duration, 0.5),
        palette,
        layoutMode,
        brollImages: brollImagesRef.current,
        captionPosition,
        captionYOffset,
        captionYPercent,
        captionStyleId,
        captionSizeScale,
        hideCaptions: true,
        // Prefer the generated Spark layer when it has mounted. Keep the spoken-word
        // story graphics visible as a useful fallback when no code layer exists or
        // Hydrogen's layer fails to load.
        hideStoryVisuals: hasSparkAtCurrentTime && sparkOverlayReady && !sparkOverlayFailed,
        hiddenCalloutIds,
        cutoutPosition: isCustomCutoutPos
          ? { xPercent: cutoutXPercent, yPercent: cutoutYPercent }
          : cutoutSide === "right"
          ? "bottom-right"
          : "bottom-left",
        cutoutScale,
      });
    },
    [
      activeScenes,
      effectiveWords,
      duration,
      palette,
      hasSparkAtCurrentTime,
      isUserSpeakerOverride,
      isUserAnimOverride,
      sparkOverlayReady,
      sparkOverlayFailed,
      layoutMode,
      captionPosition,
      captionYOffset,
      captionYPercent,
      captionStyleId,
      captionSizeScale,
      hiddenCalloutIds,
      isCustomCutoutPos,
      cutoutXPercent,
      cutoutYPercent,
      cutoutSide,
      cutoutScale,
    ]
  );

  // Redraw immediately when paused and any visual setting changes
  useEffect(() => {
    if (!isPlaying) {
      drawSingleFrame();
    }
  }, [isPlaying, currentTime, drawSingleFrame]);

  // Preload SFX track & planned cue timeline for live Web Audio fallback
  const plannedSfxCues = useMemo(
    () => planStudioSoundDesign(activeScenes.length ? activeScenes : beats),
    [activeScenes, beats]
  );

  // Continuous 60fps RAF loop ONLY while video is playing or user is actively dragging
  useEffect(() => {
    if (!isPlaying && !isDraggingCaptions && !isDraggingCutout) {
      if (soundEffectsAudioRef.current && !soundEffectsAudioRef.current.paused) {
        soundEffectsAudioRef.current.pause();
      }
      drawSingleFrame();
      return;
    }

    let rafId: number;
    let vfcHandle: number | null = null;
    const vForVfc = videoRef.current as any;
    let cancelled = false;

    const syncAudioDuringPlayback = (t: number) => {
      const v = videoRef.current;
      if (!v || v.paused || !soundEffectsEnabled || v.muted || compact) return;
      if (t + 0.15 < lastWebSfxTimeRef.current) {
        firedWebSfxRef.current.clear();
      }
      lastWebSfxTimeRef.current = t;

      const sfx = soundEffectsAudioRef.current;
      if (sfx && sfxReadyRef.current) {
        const sfxMax = Number.isFinite(sfx.duration) ? Math.max(0, sfx.duration - 0.05) : Infinity;
        if (t < sfxMax && Math.abs(sfx.currentTime - t) > 0.35) {
          try {
            sfx.currentTime = Math.max(0, t);
          } catch {}
        }
        if (sfx.paused && t < sfxMax) {
          void sfx.play().catch(() => {});
        }
      } else if (plannedSfxCues.length > 0) {
        for (const cue of plannedSfxCues) {
          const cueT = cue.startSec + cue.offsetSec;
          if (!firedWebSfxRef.current.has(cue.beatIndex) && t >= cueT && t <= cueT + 0.38) {
            firedWebSfxRef.current.add(cue.beatIndex);
            playSceneSound(cue.kind, cue.intensity);
          }
        }
      }
    };

    const syncFrame = (t: number) => {
      currentTimeRef.current = t;
      sparkSeekRef.current?.(Math.max(0, t - activeSparkStartRef.current));
      drawSingleFrame(t);
    };

    const scheduleVideoFrame = () => {
      if (cancelled || !vForVfc || typeof vForVfc.requestVideoFrameCallback !== "function") return;
      vfcHandle = vForVfc.requestVideoFrameCallback((_now: number, meta: any) => {
        if (cancelled) return;
        const frameTime = Number.isFinite(meta?.mediaTime) ? meta.mediaTime : vForVfc.currentTime;
        syncFrame(frameTime);
        scheduleVideoFrame();
      });
    };
    scheduleVideoFrame();

    const renderLoop = () => {
      if (cancelled) return;
      const v = videoRef.current;
      const t = v && !v.paused ? v.currentTime : currentTimeRef.current;

      if (v && !v.paused) {
        const now = performance.now();
        if (now - lastUiScrubUpdateRef.current > 33) {
          lastUiScrubUpdateRef.current = now;
          setCurrentTime(t);
          syncAudioDuringPlayback(t);
        }
      }

      syncFrame(t);
      rafId = requestAnimationFrame(renderLoop);
    };

    rafId = requestAnimationFrame(renderLoop);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      if (vfcHandle !== null && vForVfc && typeof vForVfc.cancelVideoFrameCallback === "function") {
        try { vForVfc.cancelVideoFrameCallback(vfcHandle); } catch {}
      }
    };
  }, [
    isPlaying,
    isDraggingCaptions,
    isDraggingCutout,
    drawSingleFrame,
    soundEffectsEnabled,
    compact,
    plannedSfxCues,
  ]);

  // Keep sound effects audio element synced with video playback
  useEffect(() => {
    sfxReadyRef.current = false;
    firedWebSfxRef.current.clear();
    if (!effectiveSfxUrl || !soundEffectsEnabled) {
      if (soundEffectsAudioRef.current) {
        soundEffectsAudioRef.current.pause();
        soundEffectsAudioRef.current = null;
      }
      return;
    }
    const cdnMatch = effectiveSfxUrl.match(/\/pipeline-b\/([^/?#]+)\/sfx\.wav/i);
    const normalizedSfxPath = cdnMatch
      ? `/api/pipeline-b/media/${cdnMatch[1]}/sfx?download=1`
      : effectiveSfxUrl;
    const resolvedSfxUrl = normalizedSfxPath.startsWith("/api/")
      ? getApiUrl(normalizedSfxPath)
      : normalizedSfxPath;

    let cancelled = false;
    let objectUrl: string | null = null;
    const audio = new Audio();
    audio.preload = "auto";
    audio.loop = false;
    audio.volume = 0.95; // Balanced to match exported MP4 SFX mix
    audio.muted = isMuted;
    soundEffectsAudioRef.current = audio;

    // Fetch with cache: "no-store" into a Blob URL to prevent Chrome's <audio> range cache bug (ERR_CACHE_OPERATION_NOT_SUPPORTED)
    void (async () => {
      try {
        const res = await fetch(resolvedSfxUrl, { cache: "no-store" });
        if (!res.ok || cancelled) return;
        const blob = await res.blob();
        if (cancelled || !blob.size) return;
        objectUrl = URL.createObjectURL(blob);
        audio.oncanplaythrough = () => {
          if (!cancelled) sfxReadyRef.current = true;
        };
        audio.src = objectUrl;
        sfxReadyRef.current = true;
        const v = videoRef.current;
        if (v && !v.paused && !compact) {
          audio.currentTime = v.currentTime;
          void audio.play().catch(() => {});
        }
      } catch {
        sfxReadyRef.current = false;
      }
    })();

    return () => {
      cancelled = true;
      sfxReadyRef.current = false;
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      if (objectUrl) {
        try { URL.revokeObjectURL(objectUrl); } catch {}
      }
      if (soundEffectsAudioRef.current === audio) soundEffectsAudioRef.current = null;
    };
  }, [effectiveSfxUrl, soundEffectsEnabled, compact]);

  const togglePlay = useCallback(() => {
    if (hasDraggedRef.current) {
      hasDraggedRef.current = false;
      return;
    }
    const v = videoRef.current;
    if (!v) return;
    if (v.paused || v.ended) {
      // Rewind cleanly to 0 when replaying after video finished so second/third plays never freeze at the end!
      const isAtEnd =
        v.ended ||
        (Number.isFinite(v.duration) && v.duration > 0 && v.currentTime >= v.duration - 0.08);
      if (isAtEnd) {
        try {
          v.currentTime = 0;
        } catch {}
        currentTimeRef.current = 0;
        lastWebSfxTimeRef.current = 0;
        firedWebSfxRef.current.clear();
        setCurrentTime(0);
        sparkSeekRef.current?.(0);
      }
      // Unless user explicitly clicked Mute, always ensure audio is unmuted & full volume on user-initiated Play
      if (!userExplicitlyMutedRef.current) {
        v.muted = false;
        v.volume = 1;
        setIsMuted(false);
      }
      // Start SFX synchronously inside the user click gesture so Chrome/iOS Safari autoplay policies never block SFX
      const sfx = soundEffectsAudioRef.current;
      if (sfx && soundEffectsEnabled && sfxReadyRef.current) {
        sfx.muted = v.muted;
        sfx.volume = 1;
        try { sfx.currentTime = isAtEnd ? 0 : v.currentTime; } catch {}
        void sfx.play().catch(() => {});
      }
      const playPromise = v.play();
      if (playPromise !== undefined) {
        playPromise
          .then(() => {
            setIsPlaying(true);
            if (soundEffectsAudioRef.current && soundEffectsEnabled && sfxReadyRef.current) {
              soundEffectsAudioRef.current.muted = v.muted;
              soundEffectsAudioRef.current.volume = 1;
              if (Math.abs(soundEffectsAudioRef.current.currentTime - v.currentTime) > 0.25) {
                try { soundEffectsAudioRef.current.currentTime = v.currentTime; } catch {}
              }
              if (soundEffectsAudioRef.current.paused) {
                void soundEffectsAudioRef.current.play().catch(() => {});
              }
            }
          })
          .catch((err) => {
            // Only fall back to muted playback on genuine autoplay policy NotAllowedError (never mute on AbortError/loading!)
            if (err?.name === "NotAllowedError") {
              console.warn("[VIDEO-PLAY] Unmuted playback blocked by browser, attempting muted playback:", err);
              v.muted = true;
              setIsMuted(true);
              v.play()
                .then(() => {
                  setIsPlaying(true);
                })
                .catch((err2) => {
                  console.error("[VIDEO-PLAY] Muted playback also failed:", err2);
                  setIsPlaying(false);
                });
            } else {
              console.warn("[VIDEO-PLAY] Play interrupted while loading:", err?.message || err);
              setIsPlaying(false);
            }
          });
      }
    } else {
      v.pause();
      setIsPlaying(false);
      if (soundEffectsAudioRef.current) {
        soundEffectsAudioRef.current.pause();
      }
    }
  }, [soundEffectsEnabled]);

  // Sync external Play/Pause button (e.g. mobile Preview tab bar) with the video player
  const prevExternalPlayRef = useRef<boolean | undefined>(externalIsPlaying);
  useEffect(() => {
    if (externalIsPlaying === undefined || prevExternalPlayRef.current === externalIsPlaying) return;
    prevExternalPlayRef.current = externalIsPlaying;
    const v = videoRef.current;
    if (!v) return;
    if (externalIsPlaying && v.paused) {
      togglePlay();
    } else if (!externalIsPlaying && !v.paused) {
      v.pause();
      setIsPlaying(false);
      if (soundEffectsAudioRef.current) {
        soundEffectsAudioRef.current.pause();
      }
    }
  }, [externalIsPlaying, togglePlay]);

  const handleRestart = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = 0;
    currentTimeRef.current = 0;
    lastWebSfxTimeRef.current = 0;
    firedWebSfxRef.current.clear();
    setCurrentTime(0);
    v.muted = false;
    setIsMuted(false);
    v.play().catch(() => {});
    setIsPlaying(true);
    if (soundEffectsAudioRef.current && soundEffectsEnabled && sfxReadyRef.current) {
      soundEffectsAudioRef.current.currentTime = 0;
      soundEffectsAudioRef.current.muted = false;
      void soundEffectsAudioRef.current.play().catch(() => {});
    }
  }, [soundEffectsEnabled]);

  // Top-level external-control handlers (also returned to consumers).
  // These were previously declared inside useEffect scopes but referenced
  // in the return object below -> ReferenceError on every render.
  const handleSeek = useCallback(
    (time: number) => {
      if (!Number.isFinite(time)) return;
      if (videoRef.current) videoRef.current.currentTime = time;
      if (soundEffectsAudioRef.current) {
        try {
          soundEffectsAudioRef.current.currentTime = time;
        } catch {}
      }
      currentTimeRef.current = time;
      setCurrentTime(time);
      drawSingleFrame(time);
    },
    [drawSingleFrame]
  );
  const handleExtTogglePlay = useCallback(() => togglePlay(), [togglePlay]);
  const handleExtRestart = useCallback(() => handleRestart(), [handleRestart]);

  // Handle external seek & playback events from parent header buttons
  useEffect(() => {
    const handleSeekEvent = (e: Event) => {
      const custom = e as CustomEvent<{ time: number }>;
      if (custom.detail && typeof custom.detail.time === "number") {
        handleSeek(custom.detail.time);
      }
    };
    window.addEventListener("seek-pipeline-b", handleSeekEvent);
    window.addEventListener("toggle-play-pipeline-b", handleExtTogglePlay);
    window.addEventListener("restart-pipeline-b", handleExtRestart);
    return () => {
      window.removeEventListener("seek-pipeline-b", handleSeekEvent);
      window.removeEventListener("toggle-play-pipeline-b", handleExtTogglePlay);
      window.removeEventListener("restart-pipeline-b", handleExtRestart);
    };
  }, [handleSeek, handleExtTogglePlay, handleExtRestart]);

  const toggleMute = () => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    userExplicitlyMutedRef.current = v.muted;
    setIsMuted(v.muted);
    if (soundEffectsAudioRef.current) {
      soundEffectsAudioRef.current.muted = v.muted;
    }
  };

  // Jump directly to exact scene
  const handleSeekScene = (idx: number) => {
    const target = activeScenes[idx];
    if (!target) return;
    const v = videoRef.current;
    const seekT = Math.max(0, target.start + 0.05);
    if (v) {
      v.pause();
      setIsPlaying(false);
      v.currentTime = seekT;
    }
    currentTimeRef.current = seekT;
    setCurrentTime(seekT);
  };

  // Delete/hide an overlay element with mouse click
  const handleDeleteElement = (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setHiddenCalloutIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

  // Restore deleted elements
  const handleRestoreAll = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setHiddenCalloutIds(new Set());
    setHideCaptions(false);
  };

  // Save edited callout
  const handleSaveCallout = () => {
    if (!editingCallout) return;
    setUserScenes((prev) =>
      prev.map((sc, i) => {
        if (i !== editingCallout.sceneIdx) return sc;
        return {
          ...sc,
          faceCallouts: sc.faceCallouts.map((fc) =>
            fc.id === editingCallout.calloutId
              ? {
                  ...fc,
                  title: editingCallout.title,
                  subtitle: editingCallout.subtitle,
                }
              : fc
          ),
        };
      })
    );
    setEditingCallout(null);
  };

  // Exact 1080×1920 Frame-by-Frame MP4 Exporter (100% Shared Canvas Parity)
  const handleDownloadMp4 = useCallback(async () => {
    if (!activeVideoSrc && sparkCode.trim().length > 30 && onExportMP4) {
      onExportMP4();
      return;
    }
    if (!activeVideoSrc || isDownloading) return;
    setIsDownloading(true);
    setDownloadProgress(2);
    setExportError(null);

    const cleanName = (topic || "Zee_Story_Explainer")
      .replace(/[^a-zA-Z0-9_-]/g, "_")
      .slice(0, 36)
      .replace(/_+/g, "_")
      .replace(/^_|_$/g, "");
    const filename = `${cleanName || "Zee_Reel"}_1080x1920.mp4`;
    const effectiveRunId =
      runId ||
      editPlan?.runId ||
      editPlan?.planId ||
      activeVideoSrc?.match(/\/api\/pipeline-b\/media\/([^/?#]+)/)?.[1] ||
      undefined;
    const serverDirectUrl = effectiveRunId
      ? getApiUrl(`/api/pipeline-b/media/${effectiveRunId}/final?download=1&filename=${encodeURIComponent(filename)}`)
      : activeVideoSrc || null;

    setDownloadModal({
      isOpen: true,
      status: "rendering",
      progress: 4,
      stepMessage: "Rendering your exact template & CC subtitles (1080×1920)...",
      filename,
    });

    try {
      if (videoRef.current && !videoRef.current.paused) {
        videoRef.current.pause();
        setIsPlaying(false);
      }

      const isMobileBrowser =
        getMobilePlatformInfo().isMobile ||
        (typeof navigator !== "undefined" &&
          /iPhone|iPad|iPod|Android|Mobile/i.test(navigator.userAgent));

      const exportWords: WordItem[] = effectiveWords.length > 0
        ? effectiveWords
        : activeScenes.flatMap((sc) => {
            const tokens = String(sc.spokenReference || "").trim().split(/\s+/).filter(Boolean);
            const dur = Math.max(0.2, (sc.end || 1) - (sc.start || 0));
            const step = tokens.length ? dur / tokens.length : dur;
            return tokens.map((w, idx) => ({
              word: w,
              start: +(sc.start + idx * step).toFixed(2),
              end: +(sc.start + (idx + 1) * step).toFixed(2),
            }));
          });

      const prefetchMobileBlob = async (url: string): Promise<{ blob: Blob | null; blobUrl?: string }> => {
        if (!isMobileBrowser || !url) return { blob: null };
        try {
          setDownloadModal((prev) =>
            prev ? { ...prev, progress: 92, stepMessage: "Preparing video for Photos / Gallery..." } : null
          );
          const res = await fetch(url, { cache: "no-store" });
          const ctype = (res.headers.get("content-type") || "").toLowerCase();
          if (res.ok && !ctype.includes("text/html") && !ctype.includes("application/json")) {
            const b = await res.blob();
            if (b && b.size >= 4096) {
              return { blob: b, blobUrl: URL.createObjectURL(b) };
            }
          }
        } catch {}
        return { blob: null };
      };

      const triggerServerExport = async () => {
        if (!effectiveRunId && !activeVideoSrc) {
          throw new Error("Server export unavailable without video source.");
        }
        setDownloadProgress(20);
        setDownloadModal((prev) =>
          prev
            ? {
                ...prev,
                progress: 20,
                stepMessage: "Compositing 1080×1920 master MP4 on GPU...",
              }
            : null
        );
        if (effectiveRunId) {
          // Sync preview overlay/SFX edits back to timeline.json before export (no caption edits — Caption Studio owns captions)
          const editedSfxList =
            (editPlan as any)?.timeline?.sfxCues ||
            (editPlan as any)?.soundEffectsTrack?.cues;
          const editedOverlays = Array.isArray(activeScenes) && activeScenes.length > 0
            ? activeScenes.map((sc: any, idx: number) => ({
                eventId: sc.eventId || `ov-${idx + 1}`,
                start: Number(sc.start) || 0,
                end: Number(sc.end) || 0,
                enabled: sc.enabled !== false && sc.skipped !== true,
                skipped: Boolean(sc.skipped),
              }))
            : undefined;
          if (editedOverlays || (Array.isArray(editedSfxList) && editedSfxList.length > 0)) {
            await fetch(getApiUrl(`/api/pipeline-b/timeline/${effectiveRunId}`), {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                ...(editedOverlays ? { overlays: editedOverlays } : {}),
                ...(Array.isArray(editedSfxList) && editedSfxList.length > 0
                  ? {
                      sfxCues: editedSfxList.map((c: any, idx: number) => ({
                        id: c.id || `sfx-${idx + 1}`,
                        eventId: c.eventId || `ov-${(Number(c.beatIndex ?? c.segIdx) || idx) + 1}`,
                        time: Number(c.time ?? c.moment_s) || 0,
                        kind: c.kind || c.role || "pop",
                        description: c.description || c.sound || "",
                        enabled: c.enabled !== false,
                      })),
                    }
                  : {}),
              }),
            }).catch(() => {});
          }
          const shouldBurnCaptions = !hideCaptions && exportWords.length > 0;
          const exportResult: any = await fetchGenerationWithPolling(
            "/api/pipeline-b/export",
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                runId: effectiveRunId,
                burnCaptions: shouldBurnCaptions,
                hideCaptions: !shouldBurnCaptions,
                ...(shouldBurnCaptions
                  ? {
                      words: exportWords,
                      captionStyleId,
                      captionSizeScale,
                      captionYPercent,
                      accentColor: palette?.accent,
                    }
                  : {}),
              }),
            },
            "Zee Editor Export",
            "/api/pipeline-b/jobs"
          );
          const directR2Url =
            typeof exportResult?.r2Url === "string" && /^https?:\/\//i.test(exportResult.r2Url)
              ? exportResult.r2Url
              : "";
          if (directR2Url) {
            setDownloadProgress(90);
          }

          const candidateUrls = [
            ...(effectiveRunId
              ? [
                  getApiUrl(`/api/pipeline-b/media/${effectiveRunId}/final?download=1&filename=${encodeURIComponent(filename)}&t=${Date.now()}`),
                ]
              : []),
            ...(directR2Url ? [directR2Url] : []),
            ...(activeVideoSrc
              ? [
                  activeVideoSrc.startsWith("/api/")
                    ? getApiUrl(activeVideoSrc)
                    : activeVideoSrc,
                ]
              : []),
          ];

          let readyUrl = "";
          for (const cand of candidateUrls) {
            try {
              const probe = await fetch(cand, { method: "HEAD", cache: "no-store" });
              const ctype = (probe.headers.get("content-type") || "").toLowerCase();
              const clen = Number(probe.headers.get("content-length") || 0);
              if (
                probe.ok &&
                !ctype.includes("text/html") &&
                !ctype.includes("application/json") &&
                (clen === 0 || clen >= 4096)
              ) {
                readyUrl = cand;
                break;
              }
            } catch {}
          }

          if (!readyUrl && directR2Url) {
            readyUrl = directR2Url;
          }
          if (!readyUrl) {
            throw new Error("Exported MP4 is not ready on server.");
          }
          const { blob: prefetchedBlob, blobUrl: prefetchedBlobUrl } = await prefetchMobileBlob(readyUrl);
          setDownloadProgress(100);
          if (!isMobileBrowser) {
            try {
              const a = document.createElement("a");
              a.href = readyUrl;
              a.download = filename;
              document.body.appendChild(a);
              a.click();
              setTimeout(() => { try { document.body.removeChild(a); } catch {} }, 1000);
            } catch {}
          }
          setDownloadModal({
            isOpen: true,
            status: "ready",
            progress: 100,
            stepMessage: isMobileBrowser
              ? 'Ready! Tap "Save to Photos / Gallery" below.'
              : "Your 1080×1920 reel is ready!",
            blob: prefetchedBlob,
            blobUrl: prefetchedBlobUrl,
            directUrl: readyUrl,
            filename,
          });
          return;
        }

        const candidateUrls = [
          ...(activeVideoSrc
            ? [
                activeVideoSrc.startsWith("/api/")
                  ? getApiUrl(activeVideoSrc)
                  : activeVideoSrc,
              ]
            : []),
        ];

        let readyUrl = "";
        for (const cand of candidateUrls) {
          try {
            const probe = await fetch(cand, { method: "HEAD", cache: "no-store" });
            const ctype = (probe.headers.get("content-type") || "").toLowerCase();
            const clen = Number(probe.headers.get("content-length") || 0);
            if (
              probe.ok &&
              !ctype.includes("text/html") &&
              !ctype.includes("application/json") &&
              (clen === 0 || clen >= 4096)
            ) {
              readyUrl = cand;
              break;
            }
          } catch {}
        }

        if (!readyUrl) {
          throw new Error("Exported MP4 is not ready on server.");
        }
        const { blob: prefetchedBlob, blobUrl: prefetchedBlobUrl } = await prefetchMobileBlob(readyUrl);
        setDownloadProgress(100);
        if (!isMobileBrowser) {
          try {
            const a = document.createElement("a");
            a.href = readyUrl;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            setTimeout(() => { try { document.body.removeChild(a); } catch {} }, 1000);
          } catch {}
        }
        setDownloadModal({
          isOpen: true,
          status: "ready",
          progress: 100,
          stepMessage: isMobileBrowser
            ? 'Ready! Tap "Save to Photos / Gallery" below.'
            : "Your 1080×1920 reel is ready!",
          blob: prefetchedBlob,
          blobUrl: prefetchedBlobUrl,
          directUrl: readyUrl,
          filename,
        });
      };

      // On mobile (all durations) or long desktop videos (>35s), composite on the Modal NVIDIA T4 GPU
      // instead of slow phone-CPU frame-by-frame canvas rendering.
      if (effectiveRunId && (isMobileBrowser || duration > 35)) {
        await triggerServerExport();
        return;
      }

      // Desktop short clips: deterministic 1080x1920 (9:16) canvas + animation + caption exporter
      let mp4Blob: Blob | null = null;
      try {
        mp4Blob = await exportExactExplainerMp4({
          cleanVideoUrl: activeVideoSrc,
          sfxUrl: effectiveSfxUrl,
          runId: effectiveRunId,
          sparkCode: hasMasterSpark ? sparkCode : activeSparkCode,
          sparkStart: hasMasterSpark ? 0 : activeSparkStart,
          scenes: activeScenes,
          words: exportWords,
          captionStyleId,
          captionSizeScale,
          duration: Math.max(duration, 0.5),
          palette,
          layoutMode,
          brollImages: brollImagesRef.current,
          captionPosition,
          captionYOffset,
          captionYPercent,
          hideCaptions,
          hiddenCalloutIds,
          cutoutPosition: isCustomCutoutPos
            ? { xPercent: cutoutXPercent, yPercent: cutoutYPercent }
            : (cutoutSide === "right" ? "bottom-right" : "bottom-left"),
          cutoutScale,
          onProgress: (pct) => {
            setDownloadProgress(pct);
            setDownloadModal((prev) =>
              prev
                ? {
                    ...prev,
                    progress: pct,
                    stepMessage:
                      pct < 85
                        ? `Rendering frames (${pct}%)...`
                        : pct < 95
                        ? "Muxing synced audio & encoding H.264..."
                        : "Finalizing video download...",
                  }
                : null
            );
          },
        });
      } catch (renderErr) {
        console.warn("[Export] Canvas rendering failed, attempting server export fallback:", renderErr);
        if (effectiveRunId || activeVideoSrc) {
          await triggerServerExport();
          return;
        }
        throw renderErr;
      }

      const blobUrl = URL.createObjectURL(mp4Blob);
      const isMobileDevice = getMobilePlatformInfo().isMobile;

      if (!isMobileDevice) {
        try {
          const a = document.createElement("a");
          a.href = blobUrl;
          a.download = filename;
          document.body.appendChild(a);
          a.click();
          setTimeout(() => { try { document.body.removeChild(a); } catch {} }, 1000);
        } catch {}
      }

      // Keep downloadModal OPEN so mobile users can tap "Save to Photos / Gallery" or "Save to Files"
      setDownloadModal({
        isOpen: true,
        status: "ready",
        progress: 100,
        stepMessage: isMobileDevice
          ? 'Ready! Tap "Save to Photos / Gallery" below.'
          : "Your 1080×1920 reel is ready!",
        blob: mp4Blob,
        blobUrl,
        directUrl: blobUrl,
        filename,
      });
    } catch (err: any) {
      console.error("Exact MP4 export error:", err);
      setExportError(err?.message || "Failed to render exact MP4 reel.");
      setDownloadModal({
        isOpen: true,
        status: "error",
        progress: 0,
        stepMessage: "Export failed",
        filename,
        error: err?.message || "Could not generate MP4 file.",
      });
    } finally {
      setIsDownloading(false);
      setDownloadProgress(0);
    }
  }, [
    activeVideoSrc,
    effectiveSfxUrl,
    runId,
    activeScenes,
    effectiveWords,
    captionStyleId,
    captionSizeScale,
    duration,
    palette,
    layoutMode,
    captionPosition,
    captionYOffset,
    captionYPercent,
    hideCaptions,
    hiddenCalloutIds,
    isCustomCutoutPos,
    cutoutSide,
    cutoutXPercent,
    cutoutYPercent,
    cutoutScale,
    topic,
    isDownloading,
    hasMasterSpark,
    sparkCode,
    activeSparkCode,
    activeSparkStart,
    onExportMP4,
  ]);

  // Extract and download clean audio from active video
  const handleDownloadMp3 = useCallback(async () => {
    if (!activeVideoSrc || isDownloadingMp3) return;
    setIsDownloadingMp3(true);
    setExportError(null);

    try {
      const res = await fetch(activeVideoSrc);
      if (!res.ok) throw new Error("Could not fetch media source for audio.");
      const arrayBuffer = await res.arrayBuffer();

      const AudioContextClass =
        window.AudioContext || (window as any).webkitAudioContext;
      const audioCtx = new AudioContextClass();
      const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);

      // Convert audio buffer to WAV Blob
      const numOfChan = audioBuffer.numberOfChannels;
      const length = audioBuffer.length * numOfChan * 2 + 44;
      const out = new DataView(new ArrayBuffer(length));
      let pos = 0;
      const setUint16 = (data: number) => { out.setUint16(pos, data, true); pos += 2; };
      const setUint32 = (data: number) => { out.setUint32(pos, data, true); pos += 4; };
      setUint32(0x46464952); // "RIFF"
      setUint32(length - 8);
      setUint32(0x45564157); // "WAVE"
      setUint32(0x20746d66); // "fmt "
      setUint32(16);
      setUint16(1);
      setUint16(numOfChan);
      setUint32(audioBuffer.sampleRate);
      setUint32(audioBuffer.sampleRate * 2 * numOfChan);
      setUint16(numOfChan * 2);
      setUint16(16);
      setUint32(0x61746164); // "data"
      setUint32(length - pos - 4);
      const channels: Float32Array[] = [];
      for (let i = 0; i < numOfChan; i++) channels.push(audioBuffer.getChannelData(i));
      for (let offset = 0; offset < audioBuffer.length; offset++) {
        for (let ch = 0; ch < numOfChan; ch++) {
          const sample = Math.max(-1, Math.min(1, channels[ch][offset]));
          const intSample = sample < 0 ? sample * 32768 : sample * 32767;
          out.setInt16(pos, intSample, true);
          pos += 2;
        }
      }
      const mp3Blob = new Blob([out], { type: "audio/wav" });
      const blobUrl = URL.createObjectURL(mp3Blob);

      const cleanName = (topic || "Zee_Story_Audio")
        .replace(/[^a-zA-Z0-9_-]/g, "_")
        .slice(0, 36)
        .replace(/_+/g, "_")
        .replace(/^_|_$/g, "");

      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = `${cleanName || "Zee_Audio"}.mp3`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 20000);
    } catch (err: any) {
      console.error("MP3 export error:", err);
      setExportError(err?.message || "Failed to download MP3 audio.");
    } finally {
      setIsDownloadingMp3(false);
    }
  }, [activeVideoSrc, isDownloadingMp3, topic]);

  const handleGlobalExport = useCallback(
    (e?: Event) => {
      const ce = e as CustomEvent<{ runId?: string; handled?: boolean }> | undefined;
      const requestedRunId = ce?.detail?.runId;
      if (requestedRunId && runId && requestedRunId !== runId && editPlan?.runId !== requestedRunId) {
        return;
      }
      if (ce?.detail && typeof ce.detail === "object") {
        ce.detail.handled = true;
      }
      handleDownloadMp4();
    },
    [handleDownloadMp4, runId, editPlan?.runId]
  );

  // Sync live Subtitle Studio & timeline overrides so VideoExportModal also honors user edits
  useEffect(() => {
    if (typeof window === "undefined") return;
    const store = ((window as any).__ZEROEDITS_TALKING_HEAD_OVERRIDES__ ||= {});
    const overrideKey = runId || editPlan?.runId || editPlan?.planId || "__active__";
    const snapshot = {
      runId: overrideKey,
      words: effectiveWords,
      scenes: activeScenes,
      captionStyleId,
      captionSizeScale,
      captionPosition,
      captionYOffset,
      captionYPercent,
      hideCaptions,
      hiddenCalloutIds,
      palette,
      layoutMode,
      cutoutPosition: isCustomCutoutPos
        ? { xPercent: cutoutXPercent, yPercent: cutoutYPercent }
        : (cutoutSide === "right" ? "bottom-right" : "bottom-left"),
      cutoutScale,
      sfxUrl: soundEffectsUrl,
      brollImages: brollImagesRef.current,
      sparkCode: hasMasterSpark ? sparkCode : activeSparkCode,
      sparkStart: hasMasterSpark ? 0 : activeSparkStart,
    };
    store[overrideKey] = snapshot;
    store["__active__"] = snapshot;
    return () => {
      if (store[overrideKey] === snapshot) delete store[overrideKey];
      if (store["__active__"] === snapshot) delete store["__active__"];
    };
  }, [
    runId,
    editPlan?.runId,
    editPlan?.planId,
    effectiveWords,
    activeScenes,
    captionStyleId,
    captionSizeScale,
    captionPosition,
    captionYOffset,
    captionYPercent,
    hideCaptions,
    hiddenCalloutIds,
    palette,
    layoutMode,
    isCustomCutoutPos,
    cutoutXPercent,
    cutoutYPercent,
    cutoutSide,
    cutoutScale,
    soundEffectsUrl,
    hasMasterSpark,
    sparkCode,
    activeSparkCode,
    activeSparkStart,
  ]);

  // Listen for global export trigger
  useEffect(() => {
    window.addEventListener("export-pipeline-b-mp4", handleGlobalExport);
    return () => window.removeEventListener("export-pipeline-b-mp4", handleGlobalExport);
  }, [handleGlobalExport]);


  return {
    activeFaceCallout,
    activeSceneIndex,
    activeScenes,
    activeCameraZoom,
    activeSparkCode,
    activeSparkDuration,
    activeSparkStart,
    activeVisualSegment,
    activeVideoSrc,
    beats,
    brollImagesRef,
    canvasRef,
    captionPosition,
    captionSizeScale,
    captionStyleId,
    captionYOffset,
    captionYPercent,
    cleanVideoUrl,
    compact,
    containerRef,
    currentTime,
    currentTimeRef,
    customTranscriptInput,
    customWords,
    cutoutDragStartRef,
    cutoutScale,
    cutoutSide,
    cutoutXPercent,
    cutoutYPercent,
    downloadModal,
    downloadProgress,
    drawSingleFrame,
    duration,
    editPlan,
    editingCallout,
    effectiveWords,
    exportError,
    finalVideoUrl,
    galleryClips,
    handleCutoutPointerDown,
    handleDeleteElement,
    handleDownloadMp3,
    handleDownloadMp4,
    handleExtRestart,
    handleExtTogglePlay,
    handleGlobalExport,
    handleRestart,
    handleRestoreAll,
    handleSaveCallout,
    handleSeek,
    handleSeekScene,
    hasDraggedRef,
    hiddenCalloutIds,
    hideCaptions,
    hotspotHeightPct,
    hotspotLeftPct,
    hotspotTopPct,
    hotspotWidthPct,
    isCustomCutoutPos,
    isCutoutTemplate,
    isDownloading,
    isDownloadingMp3,
    isDraggingCaptions,
    isDraggingCutout,
    isEditMode,
    isMuted,
    isPlaying,
    lastUiScrubUpdateRef,
    layoutMode,
    externalIsPlaying,
    onExternalTogglePlay,
    onExportMP4,
    onRecreateScene,
    onSparkError,
    onSparkReady,
    palette,
    paletteChoice,
    previewCropRatio,
    propRunId,
    recreatingSceneIdx,
    registerSparkSeek,
    setCaptionPosition,
    setCaptionSizeScale,
    setCaptionStyleId,
    setCaptionYOffset,
    setCaptionYPercent,
    setCurrentTime,
    setCustomTranscriptInput,
    setCustomWords,
    setCutoutScale,
    setCutoutSide,
    setCutoutXPercent,
    setCutoutYPercent,
    setDownloadModal,
    setDownloadProgress,
    setDuration,
    setEditingCallout,
    setExportError,
    setHiddenCalloutIds,
    setHideCaptions,
    setIsCustomCutoutPos,
    setIsDownloading,
    setIsDownloadingMp3,
    setIsDraggingCaptions,
    setIsDraggingCutout,
    setIsEditMode,
    setIsMuted,
    setIsPlaying,
    setLayoutMode,
    setPaletteChoice,
    setRecreatingSceneIdx,
    setShowCCStudio,
    setShowTranscriptPasteBox,
    setShowZaiInstructions,
    setUserScenes,
    showCCStudio,
    showTranscriptPasteBox,
    showZaiInstructions,
    sparkCode,
    effectiveSfxUrl,
    soundEffectsUrl,
    soundEffectsAudioRef,
    soundEffectsEnabled,
    soundEffectsTrack: effectiveSfxUrl ? { url: effectiveSfxUrl } : undefined,
    toggleMute,
    togglePlay,
    topic,
    userScenes,
    videoFallbackSources,
    videoRef
  };
}

export type TalkingHeadStudio = ReturnType<typeof useTalkingHeadStudio>;
