import { createSparkPreviewDocument } from '@zeroedits/components/spark-preview-document';
import { getApiUrl } from '@/config/apiConfig';
import type { CaptionStyleId } from '@zeroedits/lib/captions/styles';
import type { ExplainerLayoutMode, PaletteId, SceneSegment, VisualPalette, WordItem } from './explainerTypesAndPalettes';
import { extractWordsFromPlan } from './explainerScenePlanner';
import { SAM_TRACKS_CACHE, type SamMaskTrack } from './explainerSamCutout';
import { renderExplainerFrameToCanvas } from './explainerFrameRenderer';

export async function preloadExplainerBrollImages(
  scenes: SceneSegment[]
): Promise<Record<string, HTMLImageElement | HTMLVideoElement>> {
  const map: Record<string, HTMLImageElement | HTMLVideoElement> = {};
  if (typeof window === "undefined") return map;

  const tasks: Promise<void>[] = [];
  let samLoaded = false;

  for (const s of scenes) {
    if (s.assetUrl) {
      const isVideoAsset =
        s.galleryClipKind === "video" ||
        /\.(mp4|mov|webm|m4v)(\?|#|$)/i.test(s.assetUrl) ||
        s.assetUrl.includes("#gallery-video");

      if (isVideoAsset) {
        tasks.push(
          new Promise<void>((resolve) => {
            const vid = document.createElement("video");
            vid.crossOrigin = "anonymous";
            vid.muted = true;
            vid.loop = true;
            vid.playsInline = true;
            vid.preload = "auto";
            vid.playsInline = true;
            let settled = false;
            const finish = () => {
              if (settled) return;
              settled = true;
              map[s.id] = vid;
              vid.play().catch(() => {});
              resolve();
            };
            const timer = setTimeout(finish, 1200);
            vid.onloadeddata = () => {
              clearTimeout(timer);
              if (typeof s.assetStart === "number") {
                try { vid.currentTime = s.assetStart; } catch {}
              }
              finish();
            };
            vid.onerror = () => {
              clearTimeout(timer);
              resolve();
            };
            vid.src = s.assetUrl!;
            vid.load();
          })
        );
      } else {
        tasks.push(
          new Promise<void>((resolve) => {
            const img = new Image();
            img.crossOrigin = "anonymous";
            img.onload = () => {
              map[s.id] = img;
              resolve();
            };
            img.onerror = () => resolve();
            img.src = s.assetUrl!;
          })
        );
      }
    }
    if (s.samCutoutUrl && !samLoaded) {
      samLoaded = true;
      tasks.push(
        new Promise<void>((resolve) => {
          const img = new Image();
          img.crossOrigin = "anonymous";
          img.onload = () => {
            map["__sam_cutout__"] = img;
            resolve();
          };
          img.onerror = () => resolve();
          img.src = s.samCutoutUrl!;
        })
      );
    }
    const trackUrl = s.samBox?.trackUrl || s.samTrackUrl;
    if (trackUrl && !SAM_TRACKS_CACHE.has(trackUrl)) {
      tasks.push(
        fetch(trackUrl)
          .then((r) => (r.ok ? r.json() : null))
          .then((data: any) => {
            if (data && Array.isArray(data.frames)) {
              SAM_TRACKS_CACHE.set(trackUrl, data as SamMaskTrack);
            }
          })
          .catch(() => {})
      );
    }
  }

  await Promise.all(tasks);
  return map;
}

/**
 * Forces the browser to preload and rasterize all Google Fonts needed by the canvas compositor,
 * guaranteeing identical text dimensions, kerning, and pill metrics between preview and export.
 */
export async function ensureExplainerFontsLoaded(): Promise<void> {
  if (typeof document === "undefined" || !(document as any).fonts) return;
  const fontSpecs = [
    "900 42px 'Plus Jakarta Sans'",
    "800 38px 'Plus Jakarta Sans'",
    "700 25px 'Plus Jakarta Sans'",
    "900 48px 'Montserrat'",
    "400 80px 'Luckiest Guy'",
    "400 50px 'DM Serif Display'",
    "800 42px 'Poppins'",
    "400 64px 'Bebas Neue'",
    "700 44px 'Cinzel'",
    "500 54px 'Bodoni Moda'",
    "400 76px 'Anton'",
    "500 36px 'Inter'",
    "300 38px 'Jost'",
    "700 25px 'JetBrains Mono'",
    "800 28px 'JetBrains Mono'",
    "700 54px 'Instrument Serif'",
  ];
  try {
    await Promise.all(
      fontSpecs.map((spec) => (document as any).fonts.load(spec).catch(() => null))
    );
    await (document as any).fonts.ready;
  } catch (err) {
    console.warn("[Fonts] Explainer font preloader warning:", err);
  }
}

/**
 * Deterministically seeks an attached video element to targetTime and resolves only after
 * the GPU/browser decoder presents the decoded video frame.
 */
async function seekVideoAndWait(video: HTMLVideoElement, targetTime: number): Promise<void> {
  const safeTime = Math.max(0, Math.min((video.duration || targetTime) - 0.02, targetTime));
  if (Math.abs(video.currentTime - safeTime) < 0.002 && video.readyState >= 2) {
    return;
  }

  await new Promise<void>((resolve, reject) => {
    let done = false;
    const finish = () => {
      if (!done) {
        done = true;
        clearTimeout(timer);
        video.removeEventListener("seeked", handleSeeked);
        video.removeEventListener("error", handleError);
        resolve();
      }
    };
    const handleError = () => {
      if (!done) {
        done = true;
        clearTimeout(timer);
        video.removeEventListener("seeked", handleSeeked);
        reject(new Error(`Video decoder failed while seeking to ${safeTime.toFixed(3)}s (media error ${video.error?.code || "unknown"}).`));
      }
    };
    const handleSeeked = () => {
      if (video.readyState >= 2) {
        finish();
        return;
      }
      if ("requestVideoFrameCallback" in video) {
        try {
          (video as any).requestVideoFrameCallback(() => finish());
          return;
        } catch {}
      }
      const waitForData = () => {
        if (done) return;
        if (video.readyState >= 2) {
          finish();
          return;
        }
        setTimeout(waitForData, 16);
      };
      waitForData();
    };
    // A missing decoded frame should fail the export instead of silently encoding
    // an empty canvas. 10 seconds allows slower long-GOP source videos to seek.
    const timer = window.setTimeout(() => {
      if (!done) {
        done = true;
        video.removeEventListener("seeked", handleSeeked);
        video.removeEventListener("error", handleError);
        reject(new Error(`Timed out waiting for decoded source video at ${safeTime.toFixed(3)}s; no blank MP4 frame was written.`));
      }
    }, 10_000);
    video.addEventListener("seeked", handleSeeked, { once: true });
    video.addEventListener("error", handleError, { once: true });
    video.currentTime = safeTime;
  });
}

async function createSparkOverlayCaptureBridge(
  sparkCode: string,
  duration: number,
  fps: number
): Promise<{
  captureFrame: (timeSec: number, frameIdx: number) => Promise<HTMLImageElement | null>;
  dispose: () => void;
} | null> {
  if (typeof document === "undefined" || !document.body || sparkCode.trim().length <= 30) {
    return null;
  }

  const previewId = `exp-overlay-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const iframe = document.createElement("iframe");
  iframe.setAttribute("sandbox", "allow-scripts");
  iframe.style.position = "fixed";
  iframe.style.left = "-99999px";
  iframe.style.top = "-99999px";
  iframe.style.width = "1080px";
  iframe.style.height = "1920px";
  iframe.style.border = "0";
  iframe.style.opacity = "0";
  iframe.style.pointerEvents = "none";

  let pendingCaptureResolve: ((dataUrl: string) => void) | null = null;
  let cleanupMsgListener: ((ev: MessageEvent) => void) | null = null;

  const mountPromise = new Promise<boolean>((resolve) => {
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(mountTimer);
      resolve(ok);
    };
    const mountTimer = window.setTimeout(() => finish(false), 12000);

    const onMessage = (ev: MessageEvent) => {
      if (ev.source !== iframe.contentWindow || ev.data?.previewId !== previewId) return;
      if (ev.data.type === "SPARK_MOUNTED") {
        finish(true);
      } else if (ev.data.type === "SPARK_RENDER_ERROR") {
        finish(false);
        if (pendingCaptureResolve) {
          const r = pendingCaptureResolve;
          pendingCaptureResolve = null;
          r("");
        }
      } else if (ev.data.type === "SPARK_FRAME_CAPTURED") {
        if (pendingCaptureResolve) {
          const r = pendingCaptureResolve;
          pendingCaptureResolve = null;
          r(typeof ev.data.svgDataUrl === "string" ? ev.data.svgDataUrl : "");
        }
      }
    };
    cleanupMsgListener = onMessage;
    window.addEventListener("message", onMessage);
  });

  iframe.srcdoc = createSparkPreviewDocument({
    code: sparkCode,
    duration,
    background: "transparent",
    ink: "#FFFFFF",
    previewId,
    fps,
    externalSync: true,
    stageWidth: 1080,
    stageHeight: 1920,
  });
  document.body.appendChild(iframe);

  const mounted = await mountPromise;
  if (!mounted) {
    try {
      if (cleanupMsgListener) window.removeEventListener("message", cleanupMsgListener);
      if (iframe.parentElement) iframe.parentElement.removeChild(iframe);
    } catch {}
    return null;
  }

  return {
    captureFrame: async (timeSec: number, frameIdx: number) => {
      const svgDataUrl = await new Promise<string>((resolve) => {
        const timer = window.setTimeout(() => {
          pendingCaptureResolve = null;
          resolve("");
        }, 1500);
        pendingCaptureResolve = (url: string) => {
          window.clearTimeout(timer);
          resolve(url);
        };
        iframe.contentWindow?.postMessage(
          { type: "CAPTURE_FRAME", previewId, time: Math.max(0, timeSec), frame: frameIdx },
          "*"
        );
      });

      if (!svgDataUrl) return null;
      return new Promise<HTMLImageElement | null>((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = svgDataUrl;
      });
    },
    dispose: () => {
      try {
        if (cleanupMsgListener) window.removeEventListener("message", cleanupMsgListener);
        if (iframe.parentElement) iframe.parentElement.removeChild(iframe);
      } catch {}
    },
  };
}

/**
 * Deterministically exports the exact 1080×1920 Story Explainer frames across the video timeline
 * at fixed timestamps t = f / fps, guaranteeing identical visuals between live preview and exported MP4.
 */
export async function exportExactExplainerMp4(params: {
  cleanVideoUrl: string;
  sfxUrl?: string;
  runId?: string;
  sparkCode?: string;
  sparkStart?: number;
  scenes: SceneSegment[];
  words: WordItem[];
  duration: number;
  palette: VisualPalette;
  layoutMode: ExplainerLayoutMode;
  brollImages?: Record<string, HTMLImageElement | HTMLVideoElement>;
  captionStyleId?: CaptionStyleId;
  captionSizeScale?: number;
  captionPosition?: "bottom" | "center" | "top";
  captionYOffset?: number;
  captionYPercent?: number;
  hideCaptions?: boolean;
  hiddenCalloutIds?: string[] | Set<string>;
  cutoutPosition?: { xPercent: number; yPercent: number } | "bottom-left" | "bottom-right";
  cutoutScale?: number;
  onProgress?: (pct: number) => void;
}): Promise<Blob> {
  const {
    cleanVideoUrl,
    sfxUrl,
    runId,
    scenes,
    words,
    duration,
    palette,
    layoutMode,
    captionPosition,
    captionYOffset,
    captionYPercent,
    hideCaptions,
    hiddenCalloutIds,
    cutoutPosition,
    cutoutScale,
    onProgress,
  } = params;

  onProgress?.(2);
  const brollImages =
    params.brollImages || (await preloadExplainerBrollImages(scenes));

  await ensureExplainerFontsLoaded();

  // 1080×1920 compositing canvas
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not initialize 1080×1920 2D canvas context.");
  }

  // Preload video into local in-memory blob URL so seeking has zero network delay and zero buffering stalls
  onProgress?.(4);
  const derivedRunId =
    runId ||
    cleanVideoUrl?.match(/\/api\/pipeline-b\/media\/([^/?#]+)/)?.[1] ||
    cleanVideoUrl?.match(/(run-b-[^/?#&]+)/)?.[1] ||
    sfxUrl?.match(/\/api\/pipeline-b\/media\/([^/?#]+)/)?.[1] ||
    undefined;
  // Prefer same-origin Pipeline B clean proxy when external URL might taint mobile WebGL/Canvas
  const preferredCleanUrl =
    derivedRunId && cleanVideoUrl && !cleanVideoUrl.startsWith("blob:") && !cleanVideoUrl.startsWith("/api/")
      ? `/api/pipeline-b/media/${derivedRunId}/clean`
      : cleanVideoUrl;
  const resolvedSourceUrl =
    preferredCleanUrl && preferredCleanUrl.startsWith("/api/")
      ? getApiUrl(preferredCleanUrl)
      : preferredCleanUrl;
  let localBlobUrl = resolvedSourceUrl;
  let createdBlobUrl = false;
  let preloadedSourceBlob: Blob | null = null;
  if (resolvedSourceUrl && !resolvedSourceUrl.startsWith("blob:")) {
    try {
      const fetchUrl = resolvedSourceUrl.includes("/api/pipeline-b/media/") && !resolvedSourceUrl.includes("download=")
        ? `${resolvedSourceUrl}${resolvedSourceUrl.includes("?") ? "&" : "?"}download=1`
        : resolvedSourceUrl;
      const resp = await fetch(fetchUrl);
      if (resp.ok) {
        const vidBlob = await resp.blob();
        preloadedSourceBlob = vidBlob;
        localBlobUrl = URL.createObjectURL(vidBlob);
        createdBlobUrl = true;
      }
    } catch (fetchErr) {
      console.warn("[Export] Could not preload video blob, falling back to direct URL:", fetchErr);
    }
  } else if (resolvedSourceUrl && resolvedSourceUrl.startsWith("blob:")) {
    try {
      const blobResp = await fetch(resolvedSourceUrl);
      if (blobResp.ok) {
        preloadedSourceBlob = await blobResp.blob();
      }
    } catch {}
  }

  // Dedicated decoder video element (placed within viewport at bottom-right with tiny opacity so GPU decoding stays active)
  const video = document.createElement("video");
  video.crossOrigin = "anonymous";
  video.playsInline = true;
  video.muted = true;
  video.preload = "auto";
  video.style.position = "fixed";
  video.style.bottom = "0px";
  video.style.right = "0px";
  video.style.width = "320px";
  video.style.height = "180px";
  video.style.opacity = "0.02";
  video.style.zIndex = "-1";
  video.style.pointerEvents = "none";
  if (typeof document !== "undefined" && document.body) {
    document.body.appendChild(video);
  }
  video.src = localBlobUrl;

  try {
    await new Promise<void>((resolve, reject) => {
      const onLoaded = () => {
        cleanup();
        resolve();
      };
      const onErr = () => {
        cleanup();
        reject(new Error("Failed to load source video for deterministic export."));
      };
      const cleanup = () => {
        video.removeEventListener("loadeddata", onLoaded);
        video.removeEventListener("error", onErr);
      };
      if (video.readyState >= 2) {
        resolve();
        return;
      }
      video.addEventListener("loadeddata", onLoaded);
      video.addEventListener("error", onErr);
      video.load();
    });

    const totalDur =
      video.duration && Number.isFinite(video.duration) && video.duration > 0
        ? video.duration
        : duration;

    const fps = 30;
    const totalFrames = Math.max(1, Math.round(totalDur * fps));
    const sparkStartOffset = Number(params.sparkStart) || 0;
    const sparkCoveredWindows =
      params.sparkCode && params.sparkCode.trim().length > 30
        ? [
            ...params.sparkCode.matchAll(
              /\{[^}]*?\bstart:\s*([0-9.]+)\s*,\s*end:\s*([0-9.]+)\s*,\s*tier:\s*['"]([^'"]+)['"]/g
            ),
          ]
            .filter((m) => m[3] !== "tier1_rhythm")
            .map((m) => ({ start: Number(m[1]), end: Number(m[2]) }))
        : [];
    const overlayBridge = params.sparkCode && params.sparkCode.trim().length > 30
      ? await createSparkOverlayCaptureBridge(params.sparkCode, totalDur, fps)
      : null;
    let frameError: Error | null = null;

    // Initialize WebCodecs VideoEncoder with multiple fallback codecs (H.264 Annex-B, standard AVC, VP8, VP9)
    let encoder: any = null;
    let encoderFailure: Error | null = null;
    let encodingFailed = false;
    let lastEncodedTimestamp = -1;
    const chunks: Uint8Array[] = [];
    let frameFormData: FormData | null = null;
    let hasWebCodecs = false;

    if (typeof window !== "undefined" && typeof (window as any).VideoEncoder === "function") {
      const VideoEncoderClass = (window as any).VideoEncoder;
      // Only Annex-B H.264 is accepted: the server muxes it into MP4. Other codecs (AVCC/VP8/VP9)
      // produce raw chunks that cannot be remuxed and gave unplayable downloads.
      const candidateConfigs: any[] = [
        { codec: "avc1.640028", width: 1080, height: 1920, bitrate: 10_000_000, framerate: fps, avc: { format: "annexb" } },
        { codec: "avc1.64002A", width: 1080, height: 1920, bitrate: 10_000_000, framerate: fps, avc: { format: "annexb" } },
        { codec: "avc1.4D0028", width: 1080, height: 1920, bitrate: 8_000_000, framerate: fps, avc: { format: "annexb" } },
        { codec: "avc1.4D0029", width: 1080, height: 1920, bitrate: 8_000_000, framerate: fps, avc: { format: "annexb" } },
        { codec: "avc1.42E028", width: 1080, height: 1920, bitrate: 6_000_000, framerate: fps, avc: { format: "annexb" } },
        { codec: "avc1.420028", width: 1080, height: 1920, bitrate: 6_000_000, framerate: fps, avc: { format: "annexb" } },
        { codec: "avc1.640028", width: 1080, height: 1920, bitrate: 6_000_000, framerate: fps, hardwareAcceleration: "prefer-software", avc: { format: "annexb" } },
        { codec: "avc1.420028", width: 1080, height: 1920, bitrate: 5_000_000, framerate: fps, hardwareAcceleration: "prefer-software", avc: { format: "annexb" } },
      ];

      for (const cfg of candidateConfigs) {
        try {
          const support = await VideoEncoderClass.isConfigSupported(cfg).catch(() => null);
          if (support && support.supported) {
            encoder = new VideoEncoderClass({
              output: (chunk: any) => {
                const buf = new Uint8Array(chunk.byteLength);
                chunk.copyTo(buf);
                chunks.push(buf);
              },
              error: (err: any) => {
                encodingFailed = true;
                encoderFailure = err instanceof Error ? err : new Error(String(err));
                if (frameError) {
                  frameError = new Error(`${frameError.message}; encoder: ${encoderFailure.message}`);
                }
                console.error("[WebCodecs] Encoding failed:", err);
              },
            });
            encoder.configure(cfg);
            hasWebCodecs = true;
            break;
          }
        } catch {}
      }
    }

    // Firefox and Safari may not expose WebCodecs. Record the same rendered canvas
    // frames and let the existing FFmpeg endpoint encode them into MP4.
    if (!hasWebCodecs) {
      frameFormData = new FormData();
    }

    try {
    // Deterministic frame-by-frame seek and render loop
    for (let f = 0; f < totalFrames; f++) {
      const t = Math.min(totalDur - 0.033, +(f / fps).toFixed(4));
      await seekVideoAndWait(video, t);
      const localSparkT = Math.max(0, t - sparkStartOffset);
      const isSparkWindowActive =
        Boolean(overlayBridge) &&
        (sparkCoveredWindows.length === 0 ||
          sparkCoveredWindows.some((w) => localSparkT >= w.start && localSparkT < w.end));
      const overlayDrawable = isSparkWindowActive && overlayBridge
        ? await overlayBridge.captureFrame(localSparkT, f)
        : null;
      try {
      frameError = null;
      renderExplainerFrameToCanvas(ctx, video, t, {
        scenes,
        words,
        duration: totalDur,
        palette,
        layoutMode,
        brollImages,
        captionStyleId: params.captionStyleId,
        captionSizeScale: params.captionSizeScale,
        captionPosition,
        captionYOffset,
        captionYPercent,
        hideCaptions,
        hideStoryVisuals: Boolean(overlayDrawable),
        overlayDrawable,
        hiddenCalloutIds,
        cutoutPosition,
        cutoutScale,
      });
      if (hasWebCodecs && encoder && encoder.state === "configured") {
        const VideoFrameClass = (window as any).VideoFrame;
        if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
          throw new Error(`Source video is not decoded for frame ${f} at ${t.toFixed(3)}s.`);
        }
        const vFrame = new VideoFrameClass(canvas, {
          timestamp: Math.round((f * 1_000_000) / fps),
          duration: Math.round(1_000_000 / fps),
        });
        encoder.encode(vFrame, { keyFrame: f % (fps * 2) === 0 });
        vFrame.close();
        lastEncodedTimestamp = Math.round((f * 1_000_000) / fps);
      }

      if (frameFormData) {
        const frameBlob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.96));
        if (!frameBlob) throw new Error(`Could not encode fallback frame ${f}.`);
        frameFormData.append(`frame_${f}`, frameBlob, `frame_${f}.jpg`);
      }

      onProgress?.(Math.min(88, 6 + Math.round((f / totalFrames) * 82)));
      if (frameError) throw frameError;
      } catch (frameErr) {
        if (frameErr instanceof Error) {
          throw new Error(`MP4 export stopped at frame ${f}/${totalFrames} (${t.toFixed(3)}s): ${frameErr.message}`);
        }
        throw frameErr;
      }
    }

    } finally {
      overlayBridge?.dispose();
    }
    if (hasWebCodecs && encoder && encoder.state === "configured") {
      try {
        await encoder.flush();
      } catch (flushErr) {
        encodingFailed = true;
        encoderFailure = flushErr instanceof Error ? flushErr : new Error(String(flushErr));
      }
      try {
        encoder.close();
      } catch {}
    }
    if (encodingFailed) {
      throw new Error(`WebCodecs could not encode the complete video (last submitted frame ${lastEncodedTimestamp / 1_000_000}s): ${encoderFailure?.message || "unknown encoder error"}`);
    }

    onProgress?.(90);

    const qs = new URLSearchParams();
    if (derivedRunId) qs.set("runId", derivedRunId);
    if (cleanVideoUrl) {
      const serverReachableCleanUrl = cleanVideoUrl.startsWith("/api/")
        ? getApiUrl(cleanVideoUrl)
        : cleanVideoUrl;
      if (!serverReachableCleanUrl.startsWith("blob:")) {
        qs.set("cleanVideoUrl", serverReachableCleanUrl);
      }
    }
    if (sfxUrl) qs.set("sfxUrl", sfxUrl.startsWith("/api/") ? getApiUrl(sfxUrl) : sfxUrl);

    // Always attach preloadedSourceBlob when <= 24MB so multi-instance Cloud Run NEVER loses the speaker's voice track during remux!
    const needsClientAudioUpload =
      Boolean(
        preloadedSourceBlob &&
        preloadedSourceBlob.size > 256 &&
        preloadedSourceBlob.size <= 24 * 1024 * 1024
      );

    let remuxResp: Response;

    if (chunks.length > 0) {
      const totalByteLen = chunks.reduce((acc, c) => acc + c.byteLength, 0);
      const combined = new Uint8Array(totalByteLen);
      let offset = 0;
      for (const c of chunks) {
        combined.set(c, offset);
        offset += c.byteLength;
      }

      if (needsClientAudioUpload && preloadedSourceBlob) {
        const muxForm = new FormData();
        muxForm.append("video", new Blob([combined.buffer], { type: "video/h264" }), "video.h264");
        muxForm.append("audioSource", preloadedSourceBlob, "source.mp4");
        remuxResp = await fetch(getApiUrl(`/api/remux-mp4?${qs.toString()}`), {
          method: "POST",
          body: muxForm,
        });
      } else {
        remuxResp = await fetch(getApiUrl(`/api/remux-mp4?${qs.toString()}`), {
          method: "POST",
          headers: { "Content-Type": "application/octet-stream" },
          body: combined.buffer,
        });
      }
    } else if (frameFormData) {
      if (needsClientAudioUpload && preloadedSourceBlob) {
        frameFormData.append("audioSource", preloadedSourceBlob, "source.mp4");
      }
      remuxResp = await fetch(getApiUrl(`/api/remux-mp4?${qs.toString()}`), {
        method: "POST",
        body: frameFormData,
      });
    } else {
      throw new Error("No rendered video frames were generated during export.");
    }

    const remuxCtype = (remuxResp.headers.get("content-type") || "").toLowerCase();
    if (!remuxResp.ok || remuxCtype.includes("text/html") || remuxCtype.includes("application/json")) {
      const errJson = remuxCtype.includes("application/json") ? await remuxResp.json().catch(() => ({})) : {};
      throw new Error(errJson.error || `MP4 remux returned invalid response (HTTP ${remuxResp.status}, ${remuxCtype || "unknown"}).`);
    }

    const mp4ArrayBuffer = await remuxResp.arrayBuffer();
    if (!mp4ArrayBuffer || mp4ArrayBuffer.byteLength < 4096) {
      throw new Error("Muxed MP4 buffer was empty or corrupted.");
    }

    onProgress?.(100);
    return new Blob([mp4ArrayBuffer], { type: "video/mp4" });
  } finally {
    try {
      if (video.parentElement) video.parentElement.removeChild(video);
      if (createdBlobUrl) URL.revokeObjectURL(localBlobUrl);
    } catch {}
  }
}


