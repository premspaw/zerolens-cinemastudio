import { useState, useRef, useEffect, useCallback } from "react";
import { StoryboardBeat, VoiceTrackInfo, GalleryBrollSegment } from "../videoExportTypes";
import { renderFrameToCanvas } from "../utils/canvasRenderer";
import { useAppStore } from "../../../../../store";
import { fetchGenerationWithPolling } from "@zeroedits/lib/studio-generators";
import { getApiUrl } from "../../../../../config/apiConfig";
import { canShareVideoFiles, getMobilePlatformInfo } from "../../../utils/mobileGallerySave";
import {
  exportExactExplainerMp4,
  buildExplainerScenes,
  extractWordsFromPlan,
  resolveActivePalette,
} from "@zeroedits/lib/pipeline-b/explainer-canvas-renderer";

function isInvalidMediaResponse(res: Response): boolean {
  const ctype = (res.headers.get("content-type") || "").toLowerCase();
  return ctype.includes("text/html") || ctype.includes("application/json");
}

// Logged-in user id for per-user R2 export paths (users/<id>/zeroedits/...).
function userIdHeaders(): Record<string, string> {
  try {
    const id = (useAppStore as any).getState?.()?.userProfile?.id;
    return id ? { "x-user-id": String(id) } : {};
  } catch {
    return {};
  }
}

interface UseVideoExportParams {
  isOpen: boolean;
  onClose: () => void;
  aspectRatio: "9:16" | "16:9";
  beats: StoryboardBeat[];
  duration: number;
  timing: string;
  theme?: any;
  topic: string;
  format: string;
  storyboard?: any;
  sparkCode: string;
  renderedVideoUrl?: string;
  onVideoFinalized?: (url: string) => void;
  voiceTracks: VoiceTrackInfo[];
  soundEffectsUrl?: string;
  soundEffectsEnabled?: boolean;
  pipelineBRunId?: string;
  regeneratedSceneCode?: string;
  regeneratedSceneDuration?: number;
  pipelineBVideoUrl?: string;
  editPlan?: any;
  regeneratedSceneStart?: number;
  regeneratedSceneCameraPacing?: Array<{ time: number; zoom: number }>;
  galleryBrollSegments?: GalleryBrollSegment[];
}

export const useVideoExportState = ({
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
  soundEffectsEnabled = true,
  pipelineBRunId,
  regeneratedSceneCode,
  regeneratedSceneDuration,
  pipelineBVideoUrl,
  editPlan,
  regeneratedSceneStart,
  regeneratedSceneCameraPacing,
  galleryBrollSegments = [],
}: UseVideoExportParams) => {
  const [localSparkCode, setLocalSparkCode] = useState("");
  const [phase, setPhase] = useState<"idle" | "composing" | "rendering">("idle");
  const [usedFallback, setUsedFallback] = useState(false);
  const [renderedFps, setRenderedFps] = useState(60);
  const effectiveSparkCode = regeneratedSceneCode ? sparkCode : (localSparkCode || sparkCode);
  const hasSparkCode = effectiveSparkCode.trim().length > 30;

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const portraitCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [queuePosition, setQueuePosition] = useState<number | null>(null);
  const [hasMeasuredRemotionProgress, setHasMeasuredRemotionProgress] = useState(false);
  const [currentFrame, setCurrentFrame] = useState(0);
  const [totalFrames, setTotalFrames] = useState(0);
  const [exportComplete, setExportComplete] = useState(false);
  const previousExport = useRef<{ body: string; blob: Blob } | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [exportedBlob, setExportedBlob] = useState<Blob | null>(null);
  const [exportedFilename, setExportedFilename] = useState<string>("");
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportFormat, setExportFormat] = useState<"mp4" | "webm">("mp4");
  const [isMinimized, setIsMinimized] = useState(false);
  const exportAbortControllerRef = useRef<AbortController | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);

  const activeBeatsList: StoryboardBeat[] =
    beats && beats.length > 0
      ? beats
      : storyboard?.beats && storyboard.beats.length > 0
      ? storyboard.beats
      : [];

  const beatsEnd = activeBeatsList.reduce(
    (m, b) => Math.max(m, typeof b.end === "number" ? b.end : 0),
    0
  );
  const uploadedDuration = voiceTracks.find((track) => String(track.id).startsWith("upload-"))?.duration || 0;
  const totalDuration = Math.max(beatsEnd, Number(storyboard?.duration) || 0, uploadedDuration)
    || Number(timing.replace("s", "")) || duration || 15;
  const fps = 60;
  const totalFramesCount = Math.max(60, Math.round(totalDuration * fps));
  const outputResolution = aspectRatio === "16:9" ? "1920×1080" : "1080×1920";

  // Clean up URL on unmount
  useEffect(() => {
    return () => {
      if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    };
  }, [downloadUrl]);

  const renderOutputFrame = useCallback((ctx: CanvasRenderingContext2D, time: number) => {
    try {
      if (aspectRatio !== "16:9") {
        renderFrameToCanvas(ctx, time, { activeBeatsList, totalDuration, format, theme, topic, soundEffectsEnabled });
        return;
      }
      let portrait = portraitCanvasRef.current;
      if (!portrait) {
        portrait = document.createElement("canvas");
        portrait.width = 1080;
        portrait.height = 1920;
        portraitCanvasRef.current = portrait;
      }
      const portraitCtx = portrait.getContext("2d");
      if (!portraitCtx) return;
      renderFrameToCanvas(portraitCtx, time, { activeBeatsList, totalDuration, format, theme, topic, soundEffectsEnabled });
      ctx.fillStyle = "#0B0C10";
      ctx.fillRect(0, 0, 1920, 1080);
      ctx.drawImage(portrait, (1920 - 607.5) / 2, 0, 607.5, 1080);
    } catch (err) {
      console.warn("[renderOutputFrame] Frame render error:", err);
    }
  }, [aspectRatio, activeBeatsList, totalDuration, format, theme, topic, soundEffectsEnabled]);

  // Render initial frame on canvas immediately when modal opens
  useEffect(() => {
    if (isOpen && canvasRef.current) {
      const ctx = canvasRef.current.getContext("2d");
      if (ctx) {
        try {
          renderOutputFrame(ctx, 0);
        } catch (err) {
          console.warn("[VideoExportModal] Initial frame render error:", err);
        }
      }
    }
  }, [isOpen, renderOutputFrame]);

  // Reset state when opened
  useEffect(() => {
    if (isOpen) {
      setProgress(0);
      setCurrentFrame(0);
      setTotalFrames(totalFramesCount);
      setExportComplete(false);
      setExportError(null);
      setExportedBlob(null);
      setExportedFilename("");
      setIsExporting(false);
      setLocalSparkCode("");
      setUsedFallback(false);
      setPhase("idle");
      setIsMinimized(false);
    }
  }, [isOpen, totalFramesCount]);

  const synthesizeSparkCode = async (signal?: AbortSignal): Promise<string> => {
    const n = Math.max(1, activeBeatsList.length);
    const step = totalDuration / n;
    const normalizedBeats = activeBeatsList.map((b, i) => ({
      id: typeof b.id === "number" ? b.id : i + 1,
      role: b.role || b.label || `SCENE ${i + 1}`,
      start: +(i * step).toFixed(2),
      end: +((i + 1) * step).toFixed(2),
      duration: +step.toFixed(2),
      text: b.script || b.headline || b.text || topic,
      voiceover: b.voiceover || "",
      visualDesc: b.visualDesc || "",
      motion: b.motion || "",
      camera: b.camera || "",
      lighting: b.lighting || "",
      sound: b.sound || "",
    }));
    const data = await fetchGenerationWithPolling(
      "/api/code",
      {
        method: "POST",
        headers: { "Content-Type": "application/json", ...userIdHeaders() },
        signal,
        body: JSON.stringify({
          beats: normalizedBeats,
          theme: theme || storyboard?.theme || null,
          topic,
          duration: totalDuration,
          timing,
          format,
        }),
      },
      "Animation Compose"
    );
    if (
      !data?.success ||
      typeof data?.data?.code !== "string" ||
      data.data.code.trim().length <= 30
    ) {
      throw new Error(data?.error || "Could not compose the full animation.");
    }
    return data.data.code;
  };

  const startExport = async () => {
    const abortController = new AbortController();
    exportAbortControllerRef.current = abortController;
    setIsExporting(true);
    setProgress(0);
    setQueuePosition(null);
    setHasMeasuredRemotionProgress(false);
    setCurrentFrame(0);
    setExportError(null);
    setExportComplete(false);

    // PATH Pipeline B (unless the user explicitly regenerated custom Spark scene code)
    if ((pipelineBRunId || pipelineBVideoUrl) && !regeneratedSceneCode) {
      setPhase("rendering");
      const cleanName = topic.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 30).replace(/_+/g, "_").replace(/^_|_$/g, "");
      const fileName = `${cleanName || "Zee"}_1080x1920.mp4`;
      const rawSource =
        (editPlan as any)?.cleanVideoUrl ||
        pipelineBVideoUrl ||
        (pipelineBRunId ? `/api/pipeline-b/media/${pipelineBRunId}/clean` : "");
      const cleanSourceUrl = rawSource
        ? (rawSource.startsWith("/api/") ? getApiUrl(rawSource) : rawSource).replace(/\/final(\?.*)?$/, "/clean$1")
        : "";

      try {
        const expDurCheck = Math.max(Number(editPlan?.cleanDuration || totalDuration) || 15, 0.5);
        const isMobileClient =
          getMobilePlatformInfo().isMobile ||
          (typeof navigator !== "undefined" && /iPhone|iPad|iPod|Android|Mobile/i.test(navigator.userAgent));
        // On mobile (all durations) or long desktop videos (>35s), export on the Modal NVIDIA T4 GPU
        // instead of slow phone-CPU frame-by-frame canvas rendering.
        const preferServerComposite = Boolean(pipelineBRunId) && (isMobileClient || expDurCheck > 35);

        // Primary (short clips): Deterministic 1080x1920 (9:16) canvas + Story Explainer + Hydrogen overlay + captions export
        if (cleanSourceUrl && !preferServerComposite) {
          try {
            const thStore =
              typeof window !== "undefined" ? (window as any).__ZEROEDITS_TALKING_HEAD_OVERRIDES__ : undefined;
            const liveOverride =
              (pipelineBRunId && thStore?.[pipelineBRunId]) || thStore?.["__active__"] || undefined;
            const expDur = Math.max(Number(editPlan?.cleanDuration || totalDuration) || 15, 0.5);
            const expWords =
              liveOverride?.words?.length > 0
                ? liveOverride.words
                : extractWordsFromPlan(editPlan, activeBeatsList as any);
            const expPalette = liveOverride?.palette || resolveActivePalette("auto", topic, editPlan);
            const expScenes =
              liveOverride?.scenes?.length > 0
                ? liveOverride.scenes
                : buildExplainerScenes(expDur, editPlan, expWords, activeBeatsList as any, topic, []);
            const isCutout = editPlan?.templateId === "cutout" || editPlan?.templateId === "samCutoutExplainer";
            const resolvedSfxUrl =
              soundEffectsEnabled
                ? (liveOverride?.sfxUrl ||
                    soundEffectsUrl ||
                    (editPlan as any)?.soundEffectsUrl ||
                    (pipelineBRunId ? `/api/pipeline-b/media/${pipelineBRunId}/sfx` : undefined))
                : undefined;
            const mp4Blob = await exportExactExplainerMp4({
              cleanVideoUrl: cleanSourceUrl,
              sfxUrl: resolvedSfxUrl,
              runId: pipelineBRunId,
              sparkCode: liveOverride?.sparkCode ?? effectiveSparkCode,
              sparkStart: liveOverride?.sparkStart ?? 0,
              scenes: expScenes,
              words: expWords,
              duration: expDur,
              palette: expPalette,
              layoutMode: liveOverride?.layoutMode || (isCutout ? "cutout_reel" : "auto_reel"),
              brollImages: liveOverride?.brollImages,
              captionStyleId: liveOverride?.captionStyleId || "hormozi",
              captionSizeScale: liveOverride?.captionSizeScale ?? 1.0,
              captionPosition: liveOverride?.captionPosition,
              captionYOffset: liveOverride?.captionYOffset,
              captionYPercent: liveOverride?.captionYPercent,
              hideCaptions: liveOverride?.hideCaptions ?? false,
              hiddenCalloutIds: liveOverride?.hiddenCalloutIds,
              cutoutPosition: liveOverride?.cutoutPosition,
              cutoutScale: liveOverride?.cutoutScale,
              onProgress: (pct) => {
                setProgress(pct);
                setCurrentFrame(Math.round((pct / 100) * totalFrames));
              },
            });
            const blobUrl = URL.createObjectURL(mp4Blob);
            setDownloadUrl(blobUrl);
            setExportedBlob(mp4Blob);
            setExportedFilename(fileName);
            setExportFormat("mp4");
            setRenderedFps(30);
            setProgress(100);
            setExportComplete(true);
            if (!getMobilePlatformInfo().isMobile) {
              const a = document.createElement("a");
              a.href = blobUrl;
              a.download = fileName;
              document.body.appendChild(a);
              a.click();
              setTimeout(() => { try { document.body.removeChild(a); } catch {} }, 1000);
            }
            return;
          } catch (canvasExpErr) {
            console.warn("[VideoExport] Client 1080x1920 explainer export failed, falling back to server composite:", canvasExpErr);
          }
        }

        if (pipelineBRunId) {
          try {
            const thStoreFallback =
              typeof window !== "undefined" ? (window as any).__ZEROEDITS_TALKING_HEAD_OVERRIDES__ : undefined;
            const liveFb =
              thStoreFallback?.[pipelineBRunId] || thStoreFallback?.["__active__"] || undefined;
            await fetchGenerationWithPolling(
              "/api/pipeline-b/export",
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  runId: pipelineBRunId,
                  ...(liveFb
                    ? {
                        burnCaptions: !liveFb.hideCaptions && Array.isArray(liveFb.words) && liveFb.words.length > 0,
                        words: liveFb.words,
                        captionStyleId: liveFb.captionStyleId,
                        captionSizeScale: liveFb.captionSizeScale,
                        captionYPercent: liveFb.captionYPercent,
                        hideCaptions: liveFb.hideCaptions,
                        accentColor: liveFb.palette?.accent,
                      }
                    : {}),
                }),
                signal: abortController.signal,
              },
              "Zee Editor Export",
              "/api/pipeline-b/jobs"
            );
          } catch (exportErr) {
            console.warn("[VideoExport] Pipeline B server composite warning, falling back to media endpoint:", exportErr);
          }
        }

        const resolvedDirectUrl = pipelineBVideoUrl
          ? pipelineBVideoUrl.startsWith("/api/")
            ? getApiUrl(pipelineBVideoUrl)
            : pipelineBVideoUrl
          : "";
        const candidateUrls = [
          ...(pipelineBRunId
            ? [
                getApiUrl(`/api/pipeline-b/media/${pipelineBRunId}/final?download=1&t=${Date.now()}`),
                getApiUrl(`/api/pipeline-b/media/${pipelineBRunId}/clean?download=1&t=${Date.now()}`),
              ]
            : []),
          ...(resolvedDirectUrl
            ? [
                resolvedDirectUrl.includes("download=")
                  ? resolvedDirectUrl
                  : `${resolvedDirectUrl}${resolvedDirectUrl.includes("?") ? "&" : "?"}download=1`,
                resolvedDirectUrl,
              ]
            : []),
        ];
        const isMobileBrowser =
          typeof navigator !== "undefined" &&
          /iPhone|iPad|iPod|Android|Mobile/i.test(navigator.userAgent);

        if (isMobileBrowser) {
          let validMobileUrl = "";
          for (const cand of candidateUrls) {
            try {
              const probe = await fetch(cand, { method: "HEAD", cache: "no-store", signal: abortController.signal });
              const probeLen = Number(probe.headers.get("content-length") || 0);
              if (probe.ok && !isInvalidMediaResponse(probe) && (probeLen === 0 || probeLen >= 4096)) {
                validMobileUrl = cand;
                break;
              }
            } catch {}
          }
          if (!validMobileUrl) {
            throw new Error("Exported MP4 is unavailable on server.");
          }
          let mobileBlob: Blob | null = null;
          try {
            const mobileRes = await fetch(validMobileUrl, { cache: "no-store", signal: abortController.signal });
            if (mobileRes.ok && !isInvalidMediaResponse(mobileRes)) {
              const b = await mobileRes.blob();
              if (b && b.size >= 4096) mobileBlob = b;
            }
          } catch {}
          setDownloadUrl(validMobileUrl);
          setExportedBlob(mobileBlob);
          setExportedFilename(fileName);
          setExportFormat("mp4");
          setRenderedFps(30);
          setProgress(100);
          setExportComplete(true);
          // Never auto-download into Files on mobile — let the user tap "Save to Gallery"
          return;
        }

        let arrayBuf: ArrayBuffer | null = null;
        let lastStatus = 0;
        for (const cand of candidateUrls) {
          try {
            const mediaResp = await fetch(cand, { cache: "no-store", signal: abortController.signal });
            lastStatus = mediaResp.status;
            if (mediaResp.ok && !isInvalidMediaResponse(mediaResp)) {
              const buf = await mediaResp.arrayBuffer();
              if (buf && buf.byteLength >= 4096) {
                arrayBuf = buf;
                break;
              }
            }
          } catch {}
        }
        if (!arrayBuf) {
          throw new Error(`Failed to fetch exported MP4 file (HTTP ${lastStatus || 404}).`);
        }
        const mp4Blob = new Blob([arrayBuf], { type: "video/mp4" });
        const blobUrl = URL.createObjectURL(mp4Blob);
        setDownloadUrl(blobUrl);
        setExportFormat("mp4");
        setRenderedFps(30);
        setProgress(100);
        setExportComplete(true);
        const a = document.createElement("a");
        a.href = blobUrl;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => { try { document.body.removeChild(a); } catch {} }, 1000);
      } catch (err: any) {
        console.error("Pipeline B export failed:", err);
        setExportError(abortController.signal.aborted ? "Export cancelled." : err.message || "Failed to export Pipeline B video.");
      } finally {
        exportAbortControllerRef.current = null;
        setIsExporting(false);
      }
      return;
    }

    // Only export the sound effects track that is actually attached to the preview/reel;
    // never invent new random SFX during download.
    const effectsUrlForExport = soundEffectsEnabled ? soundEffectsUrl : undefined;

    let codeToRender = effectiveSparkCode;
    if (!hasSparkCode) {
      try {
        setPhase("composing");
        setProgress(2);
        codeToRender = await synthesizeSparkCode(abortController.signal);
        setLocalSparkCode(codeToRender);
      } catch (composeErr: any) {
        if (abortController.signal.aborted) {
          setExportError("Export cancelled.");
          setIsExporting(false);
          exportAbortControllerRef.current = null;
          return;
        }
        // No Spark code is fine: the canvas renderer draws from the beats,
        // and voice/SFX are muxed in afterwards by /api/mux-export-audio.
        console.warn("[export] animation compose failed, using canvas fallback:", composeErr);
        setUsedFallback(true);
      }
    }

    // PATH A: Remotion server-side render
    let renderedOk = false;
    if (codeToRender.trim().length > 30) {
      try {
        setPhase("rendering");
        setProgress(0);
        const mobileFriendly = typeof window !== "undefined" && window.innerWidth < 1024;
        const renderBody = JSON.stringify({
            sparkCode: codeToRender,
            storyboard,
            beats: activeBeatsList,
            format,
            theme,
            serverRender: true,
            mobileFriendly,
            sceneOverlayCode: regeneratedSceneCode || undefined,
            sceneOverlayStart: regeneratedSceneCode ? regeneratedSceneStart : undefined,
            sceneOverlayDuration: regeneratedSceneCode ? regeneratedSceneDuration : undefined,
            sceneCameraPacing: regeneratedSceneCode ? regeneratedSceneCameraPacing : undefined,
            galleryBrollSegments: galleryBrollSegments.filter((segment) => segment.assetUrl),
            duration: totalDuration,
            aspectRatio,
            fps: 30,
            soundEffectsEnabled,
            topic,
            backgroundVideoUrl: pipelineBVideoUrl || undefined,
            backgroundVideoStart: 0,
            background: String(theme?.bg || storyboard?.theme?.bg || "#FFF8F0"),
            ink: String(theme?.ink || storyboard?.theme?.ink || "#3D2E22"),
            audioTracks: pipelineBVideoUrl ? [] : (voiceTracks || [])
              .filter((t) => t?.hasAudio && t?.url)
              .map((t) => ({ url: t.url, start: t.start })),
            soundEffectsUrl: (soundEffectsEnabled && !pipelineBVideoUrl) ? effectsUrlForExport : undefined,
          });
        const reuseExport = !pipelineBVideoUrl && !soundEffectsEnabled && !voiceTracks?.some(track => track.hasAudio)
          && !galleryBrollSegments.some(segment => segment.assetUrl);
        const cached = reuseExport && previousExport.current?.body === renderBody ? previousExport.current.blob : null;
        const isMobileBrowser =
          typeof navigator !== "undefined" &&
          /iPhone|iPad|iPod|Android|Mobile/i.test(navigator.userAgent);
        const cleanName = topic
          .replace(/[^a-zA-Z0-9_-]/g, "_")
          .slice(0, 30)
          .replace(/_+/g, "_")
          .replace(/^_|_$/g, "") || "SparkReel";
        const fileName = `${cleanName}_${Math.round(totalDuration)}s_Reel.mp4`;

        const finalizeDownloadedMp4 = (blob: Blob | null, serverDownloadPath?: string | null) => {
          if (reuseExport && blob && blob.size) previousExport.current = { body: renderBody, blob };
          const directServerUrl = serverDownloadPath
            ? (serverDownloadPath.startsWith("http")
                ? serverDownloadPath
                : getApiUrl(`${serverDownloadPath}${serverDownloadPath.includes("?") ? "&" : "?"}filename=${encodeURIComponent(fileName)}`))
            : null;
          const url = (isMobileBrowser && directServerUrl) || (!blob && directServerUrl)
            ? directServerUrl
            : blob
            ? URL.createObjectURL(blob)
            : "";
          setDownloadUrl(url || null);
          setExportedBlob(blob);
          setExportedFilename(fileName);
          setExportFormat("mp4");
          setRenderedFps(30);
          setExportComplete(true);
          setProgress(100);
          renderedOk = true;

          // Desktop auto-downloads; mobile keeps the rendered Blob / direct URL ready for 1-tap Save to Gallery
          if (url && !isMobileBrowser && !getMobilePlatformInfo().isMobile) {
            const a = document.createElement("a");
            a.href = url;
            a.download = fileName;
            document.body.appendChild(a);
            a.click();
            setTimeout(() => {
              try { document.body.removeChild(a); } catch {}
            }, 1000);
          }
        };

        if (cached && cached.size >= 4096) {
          finalizeDownloadedMp4(cached, null);
        } else {
          // Fast path: if this reel was already finalized into a stored MP4 video, download it directly!
          let downloadedFromStored = false;
          if (renderedVideoUrl && !regeneratedSceneCode && !pipelineBVideoUrl) {
            try {
              setHasMeasuredRemotionProgress(true);
              setProgress(75);
              const resolvedStored = renderedVideoUrl.startsWith("/api/")
                ? getApiUrl(renderedVideoUrl)
                : renderedVideoUrl;
              const storedRes = await fetch(resolvedStored, { cache: "no-store", signal: abortController.signal });
              if (storedRes.ok && !isInvalidMediaResponse(storedRes)) {
                const storedBlob = await storedRes.blob();
                if (storedBlob.size >= 4096) {
                  finalizeDownloadedMp4(storedBlob, renderedVideoUrl.startsWith("/api/") ? renderedVideoUrl : null);
                  downloadedFromStored = true;
                }
              }
            } catch (storedErr: any) {
              if (abortController.signal.aborted) throw storedErr;
              console.warn("[VideoExport] Stored finalized MP4 unavailable, re-rendering:", storedErr?.message);
            }
          }

          // Primary Cloudflare-safe async render protocol:
          // POST /api/render-video/prepare (202 + renderHash) -> poll /status/:hash -> GET /file/:hash
          // Never holds a single HTTP socket open for >100s and never restarts on brief network blips.
          let asyncHandled = downloadedFromStored;
          if (!downloadedFromStored) {
          try {
            const prepRes = await fetch(getApiUrl("/api/render-video/prepare"), {
              method: "POST",
              headers: { "Content-Type": "application/json", ...userIdHeaders() },
              body: renderBody,
              signal: abortController.signal,
            });
            const prepJson = prepRes.status !== 404 ? await prepRes.json().catch(() => null) : null;
            if ((prepRes.ok || prepRes.status === 202) && prepJson?.success && prepJson?.renderHash) {
              asyncHandled = true;
              const rHash = String(prepJson.renderHash);
              let dlPath = String(prepJson.downloadPath || `/api/render-video/file/${rHash}`);
              let finalR2Url: string | null = prepJson.r2Url ? String(prepJson.r2Url) : null;
              let ready = prepJson.status === "ready";
              const pollStart = Date.now();
              const maxPollMs = 8 * 60 * 1000;
              let pollErrors = 0;
              let missingCount = 0;

              setHasMeasuredRemotionProgress(true);
              setProgress(Math.max(4, Math.min(92, Math.round(Number(prepJson.progress || 0.04) * 90))));

              while (!ready && Date.now() - pollStart < maxPollMs) {
                if (abortController.signal.aborted) throw new Error("Export cancelled.");
                await new Promise((r) => setTimeout(r, pollErrors > 0 ? 2500 : 1200));
                if (abortController.signal.aborted) throw new Error("Export cancelled.");

                let stRes: Response;
                let stJson: any = null;
                try {
                  stRes = await fetch(getApiUrl(`/api/render-video/status/${encodeURIComponent(rHash)}`), {
                    method: "GET",
                    cache: "no-store",
                    signal: abortController.signal,
                  });
                  stJson = await stRes.json().catch(() => null);
                } catch (netErr: any) {
                  if (abortController.signal.aborted) throw new Error("Export cancelled.");
                  pollErrors += 1;
                  if (pollErrors >= 20) throw netErr;
                  continue;
                }

                if (!stRes.ok || !stJson?.success) {
                  pollErrors += 1;
                  if (pollErrors >= 20) {
                    throw new Error(stJson?.error || `Render status check failed (HTTP ${stRes.status})`);
                  }
                  continue;
                }
                pollErrors = 0;

                if (stJson.downloadPath) dlPath = String(stJson.downloadPath);
                if (stJson.r2Url) finalR2Url = String(stJson.r2Url);
                if (stJson.status === "ready") {
                  ready = true;
                  break;
                }
                if (stJson.status === "failed") {
                  throw new Error(stJson.error || "Server MP4 render failed.");
                }
                if (stJson.status === "missing") {
                  missingCount += 1;
                  // Re-kick prepare once if container restarted mid-render; stop after 3 missing ticks
                  if (missingCount === 2) {
                    await fetch(getApiUrl("/api/render-video/prepare"), {
                      method: "POST",
                      headers: { "Content-Type": "application/json", ...userIdHeaders() },
                      body: renderBody,
                      signal: abortController.signal,
                    }).catch(() => {});
                  } else if (missingCount >= 5) {
                    throw new Error("Render job was interrupted on server. Tap Retry to download.");
                  }
                  continue;
                }
                missingCount = 0;
                if (stJson.status === "queued") {
                  setQueuePosition(Math.max(1, Number(stJson.queuePosition) || 1));
                  continue;
                }
                setQueuePosition(null);
                const p = Number(stJson.progress || 0);
                setProgress((prev) => Math.max(prev, Math.min(94, 4 + Math.round(p * 90))));
              }

              if (!ready) {
                throw new Error("MP4 render timed out. Please retry.");
              }

              // Persist finalized MP4 URL back onto the reel so future revisits & downloads are instant!
              if (!regeneratedSceneCode && !pipelineBVideoUrl) {
                onVideoFinalized?.(finalR2Url || dlPath);
              }

              setProgress(96);
              const fileCandidates = [
                getApiUrl(`${dlPath}?filename=${encodeURIComponent(fileName)}`),
                ...(finalR2Url ? [finalR2Url] : []),
              ];
              let downloadedBlob: Blob | null = null;
              let lastFileErr = "";
              for (let attempt = 0; attempt < 3 && !downloadedBlob; attempt++) {
                if (attempt > 0) {
                  await new Promise((r) => setTimeout(r, 1200 * attempt));
                }
                for (const candUrl of fileCandidates) {
                  if (abortController.signal.aborted) throw new Error("Export cancelled.");
                  try {
                    const fileRes = await fetch(candUrl, {
                      method: "GET",
                      cache: "no-store",
                      signal: abortController.signal,
                    });
                    if (!fileRes.ok || isInvalidMediaResponse(fileRes)) {
                      lastFileErr = `HTTP ${fileRes.status}`;
                      continue;
                    }
                    const b = await fileRes.blob();
                    if (b && b.size >= 4096) {
                      downloadedBlob = b;
                      break;
                    }
                    lastFileErr = "Empty MP4 response";
                  } catch (fetchErr: any) {
                    if (abortController.signal.aborted) throw new Error("Export cancelled.");
                    lastFileErr = fetchErr?.message || "Network load failed";
                  }
                }
              }

              if (downloadedBlob) {
                finalizeDownloadedMp4(downloadedBlob, dlPath || finalR2Url);
              } else if (isMobileBrowser && (finalR2Url || dlPath)) {
                // Mobile Safari/Chrome fallback: hand off the direct ready MP4 URL so user can Save to Files / Gallery
                finalizeDownloadedMp4(null, finalR2Url || dlPath);
              } else {
                throw new Error(`Could not download rendered MP4 (${lastFileErr || "network error"}).`);
              }
            }
          } catch (prepErr: any) {
            if (asyncHandled || abortController.signal.aborted) {
              throw prepErr;
            }
            console.warn("[VideoExport] /render-video/prepare unavailable, using streaming /render-video:", prepErr?.message);
          }
          }

          if (!asyncHandled) {
            const resp = await fetch(getApiUrl("/api/render-video"), {
              method: "POST",
              headers: { "Content-Type": "application/json", ...userIdHeaders() },
              body: renderBody,
              signal: abortController.signal,
            });

            if (!resp.ok || isInvalidMediaResponse(resp)) {
              const errBody = await resp.json().catch(() => null);
              throw new Error(`Server render failed (HTTP ${resp.status})${errBody?.error ? `: ${errBody.error}` : ""}`);
            }
            const contentType = resp.headers.get("content-type") || "";
            const headerDownloadPath = resp.headers.get("x-render-download-path");

            if (contentType.includes("video/mp4")) {
              const blob = await resp.blob();
              if (blob.size < 4096) {
                throw new Error("Server returned an empty or invalid MP4 file.");
              }
              finalizeDownloadedMp4(blob, headerDownloadPath);
            } else {
              // Streaming progress + --VIDEO--\n binary marker protocol
              const reader = resp.body?.getReader();
              if (!reader) throw new Error("The render stream could not be read.");
              const marker = new TextEncoder().encode("--VIDEO--\n");
              let pending = new Uint8Array(0);
              let videoStarted = false;
              let renderFailure: string | null = null;
              let streamDownloadPath: string | null = headerDownloadPath;
              const videoChunks: Uint8Array[] = [];
              const concat = (a: Uint8Array, b: Uint8Array) => {
                const merged = new Uint8Array(a.length + b.length);
                merged.set(a);
                merged.set(b, a.length);
                return merged;
              };

              const markerIndex = (bytes: Uint8Array) => {
                outer: for (let i = 0; i <= bytes.length - marker.length; i++) {
                  for (let j = 0; j < marker.length; j++) if (bytes[i + j] !== marker[j]) continue outer;
                  return i;
                }
                return -1;
              };

              const parseEvents = (bytes: Uint8Array) => {
                const lines = new TextDecoder().decode(bytes).split("\n").filter(Boolean);
                for (const line of lines) {
                  let event: any;
                  try { event = JSON.parse(line); } catch { continue; }
                  if (event.type === "progress") {
                    setPhase("rendering");
                    setHasMeasuredRemotionProgress(true);
                    setProgress(Math.min(88, Math.max(5, 5 + Math.floor(Number(event.progress || 0) * 83))));
                  } else if (event.type === "queue") {
                    setPhase("rendering");
                    setProgress((prev) => Math.max(prev, 3));
                  } else if (event.type === "ready" && typeof event.downloadPath === "string") {
                    streamDownloadPath = event.downloadPath;
                  } else if (event.type === "error" || event.type === "cancelled") {
                    renderFailure = event.error || "Export cancelled.";
                  }
                }
              };

              while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                if (videoStarted) {
                  videoChunks.push(value);
                  continue;
                }
                pending = concat(pending, value);
                const index = markerIndex(pending);
                if (index >= 0) {
                  parseEvents(pending.slice(0, index));
                  const firstVideoBytes = pending.slice(index + marker.length);
                  if (firstVideoBytes.length) videoChunks.push(firstVideoBytes);
                  videoStarted = true;
                  pending = new Uint8Array(0);
                } else {
                  const lastLineEnd = pending.lastIndexOf(10);
                  if (lastLineEnd >= 0) {
                    parseEvents(pending.slice(0, lastLineEnd + 1));
                    pending = pending.slice(lastLineEnd + 1);
                  }
                }
              }

              if (!videoStarted) {
                parseEvents(pending);
                throw new Error(renderFailure || "Video renderer did not return a file. Please try again.");
              }

              const blobParts: BlobPart[] = videoChunks.map((chunk) => {
                const copy = new Uint8Array(chunk.byteLength);
                copy.set(chunk);
                return copy.buffer;
              });
              const blob = new Blob(blobParts, { type: "video/mp4" });
              if (blob.size < 4096) {
                throw new Error("Rendered MP4 stream was empty or incomplete.");
              }
              finalizeDownloadedMp4(blob, streamDownloadPath);
            }
          }
        }
      } catch (err: any) {
        if (!String(err?.message || "").includes("501")) {
          console.warn("[Remotion export] server render notice:", err);
        }
        if (abortController.signal.aborted) {
          setExportError("Export cancelled.");
          setIsExporting(false);
          exportAbortControllerRef.current = null;
          return;
        }
        const renderMessage = String(err?.message || "");
        if (/ENOSPC|no space left|not enough (temporary )?disk space|render drive ran out/i.test(renderMessage)) {
          setExportError(`${renderMessage} The preview is saved; free space on the render drive and retry Download MP4.`);
          setIsExporting(false);
          exportAbortControllerRef.current = null;
          return;
        }
        // Do not silently fall back to the simplified client WebM renderer on Pipeline A server failure:
        // that drops SVG/3D fidelity and SFX and produces generic/WebM files on mobile.
        console.warn("[export] server MP4 bundle failed:", renderMessage);
        setExportError(
          renderMessage
            ? `MP4 bundle could not finish (${renderMessage}). Tap Retry to download the full-quality MP4.`
            : "MP4 bundle could not finish. Tap Retry to download the full-quality MP4."
        );
        setIsExporting(false);
        exportAbortControllerRef.current = null;
        return;
      }

      if (renderedOk) {
        setIsExporting(false);
        return;
      }
      setPhase("rendering");
    }

    // PATH B: Canvas fallback + FFmpeg server H.264 MP4 remux
    const canvas = canvasRef.current;
    if (!canvas) { setIsExporting(false); return; }
    const ctx = canvas.getContext("2d");
    if (!ctx) { setIsExporting(false); return; }

    try {
      const mimeTypes = [
        "video/webm;codecs=vp9",
        "video/webm;codecs=vp8",
        "video/webm",
        "video/mp4;codecs=avc1",
        "video/mp4",
      ];
      let selectedMimeType = "";
      for (const mime of mimeTypes) {
        if (MediaRecorder.isTypeSupported(mime)) { selectedMimeType = mime; break; }
      }
      if (!selectedMimeType) throw new Error("Your browser does not support MediaRecorder video encoding.");

      const fallbackFps = 30;
      const fallbackTotalFrames = Math.max(30, Math.round(totalDuration * fallbackFps));
      setTotalFrames(fallbackTotalFrames);

      const stream = canvas.captureStream(fallbackFps);
      const videoTrack = stream.getVideoTracks()[0] as any;
      const recorder = new MediaRecorder(stream, { mimeType: selectedMimeType, videoBitsPerSecond: 8_000_000 });
      mediaRecorderRef.current = recorder;
      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => { if (e.data && e.data.size > 0) chunks.push(e.data); };

      const renderPromise = new Promise<Blob>((resolve, reject) => {
        recorder.onstop = () => { try { resolve(new Blob(chunks, { type: selectedMimeType })); } catch (err) { reject(err); } };
        recorder.onerror = () => reject(new Error("MediaRecorder error during render"));
      });

      recorder.start(100);
      const frameStepTime = 1 / fallbackFps;
      for (let f = 0; f < fallbackTotalFrames; f++) {
        if (abortController.signal.aborted) {
          if (recorder.state !== "inactive") recorder.stop();
          throw new Error("Export cancelled.");
        }
        renderOutputFrame(ctx, f * frameStepTime);
        if (typeof videoTrack?.requestFrame === "function") {
          try { videoTrack.requestFrame(); } catch {}
        }
        setCurrentFrame(f + 1);
        setProgress(Math.min(88, Math.round(((f + 1) / fallbackTotalFrames) * 88)));
        await new Promise((r) => setTimeout(r, 12));
      }

      recorder.stop();
      const rawVideoBlob = await renderPromise;

      let finalMp4Blob = rawVideoBlob;
      let finalExt: "mp4" | "webm" = selectedMimeType.includes("mp4") ? "mp4" : "webm";
      // The canvas recorder captures picture only. Voice tracks and the SFX
      // bed are muxed into the file server-side — without this step Pipeline A
      // exports were always silent.
      const audioSources: Array<{ url: string; start: number; kind: "voice" | "sfx" }> = [
        ...(voiceTracks || [])
          .filter((t) => t?.hasAudio && t?.url)
          .map((t) => ({ url: t.url, start: Number(t.start) || 0, kind: "voice" as const })),
        ...(soundEffectsEnabled && effectsUrlForExport ? [{ url: effectsUrlForExport, start: 0, kind: "sfx" as const }] : []),
      ];
      let audioMuxed = false;
      if (audioSources.length) {
        try {
          setProgress(90);
          const form = new FormData();
          form.append("video", rawVideoBlob, selectedMimeType.includes("mp4") ? "video.mp4" : "video.webm");
          const starts: number[] = [];
          const kinds: string[] = [];
          for (let i = 0; i < audioSources.length; i++) {
            try {
              const audioResp = await fetch(audioSources[i].url, { signal: abortController.signal });
              if (!audioResp.ok) continue;
              const audioBlob = await audioResp.blob();
              if (!audioBlob.size) continue;
              form.append("audio", audioBlob, `audio-${i}`);
              starts.push(audioSources[i].start);
              kinds.push(audioSources[i].kind);
            } catch { /* skip one missing track, keep the rest */ }
          }
          if (starts.length) {
            form.append("starts", JSON.stringify(starts));
            form.append("kinds", JSON.stringify(kinds));
            form.append("expectAudio", "true");
            const muxResp = await fetch(getApiUrl("/api/mux-export-audio"), { method: "POST", headers: userIdHeaders(), body: form, signal: abortController.signal });
            if (muxResp.ok && !isInvalidMediaResponse(muxResp)) {
              const muxedBuf = await muxResp.arrayBuffer();
              if (muxedBuf && muxedBuf.byteLength >= 4096) {
                finalMp4Blob = new Blob([muxedBuf], { type: "video/mp4" });
                finalExt = "mp4";
                audioMuxed = true;
              }
            }
          }
        } catch (muxErr) {
          console.warn("[VideoExportModal] audio mux warning, exporting video-only:", muxErr);
        }
      }
      // If audio muxing did not produce a combined file (e.g. tracks unavailable or mux error),
      // gracefully transcode via /api/remux-mp4 so the user ALWAYS gets their rendered MP4 reel!
      if (!audioMuxed) {
        if (audioSources.length) {
          console.warn("[VideoExportModal] Audio tracks could not be muxed into the video; falling back to video MP4 transcode.");
        }
        try {
          setProgress(94);
          const remuxResp = await fetch(getApiUrl("/api/remux-mp4"), {
            method: "POST",
            headers: { "Content-Type": "application/octet-stream", ...userIdHeaders() },
            body: await rawVideoBlob.arrayBuffer(),
            signal: abortController.signal,
          });
          if (remuxResp.ok && !isInvalidMediaResponse(remuxResp)) {
            const mp4Buf = await remuxResp.arrayBuffer();
            if (mp4Buf && mp4Buf.byteLength >= 4096) {
              finalMp4Blob = new Blob([mp4Buf], { type: "video/mp4" });
              finalExt = "mp4";
            }
          }
        } catch (remuxErr) {
          console.warn("[VideoExportModal] FFmpeg remux warning, using browser blob:", remuxErr);
        }
      }

      if (!finalMp4Blob || finalMp4Blob.size < 4096) {
        throw new Error("Captured video was empty or corrupted. Please try again.");
      }

      const cleanName = topic.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 30).replace(/_+/g, "_").replace(/^_|_$/g, "");
      const fallbackFileName = `${cleanName || "Zeroedits"}_${totalDuration}s_Reel.${finalExt}`;
      setExportFormat(finalExt);
      const url = URL.createObjectURL(finalMp4Blob);
      setDownloadUrl(url);
      setExportedBlob(finalMp4Blob);
      setExportedFilename(fallbackFileName);
      setRenderedFps(30);
      setProgress(100);
      setExportComplete(true);

      if (!getMobilePlatformInfo().isMobile) {
        const a = document.createElement("a");
        a.href = url;
        a.download = fallbackFileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      }
    } catch (err: any) {
      console.error("Export failed:", err);
      setExportError(abortController.signal.aborted ? "Export cancelled." : err.message || "Failed to render video reel.");
    } finally {
      mediaRecorderRef.current = null;
      exportAbortControllerRef.current = null;
      setIsExporting(false);
    }
  };

  const cancelExport = () => {
    exportAbortControllerRef.current?.abort();
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      try { mediaRecorderRef.current.stop(); } catch {}
    }
    if (!isExporting) onClose();
  };

  return {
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
  };
};

