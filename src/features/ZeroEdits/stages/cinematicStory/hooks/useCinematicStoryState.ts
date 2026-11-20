import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import {
  CinematicStoryScene,
  CinematicWordItem,
  SpokenClauseItem,
} from "../cinematicStoryTypes";
import {
  buildClausesFromWords,
  drawSceneImageWithCamera,
  drawForegroundCutoutLayer,
  drawSceneVisualEffects,
  drawLightingAndAtmosphere,
  easeInOutSine,
} from "../utils/cinematicCanvasUtils";
import { useAppStore } from "../../../../../store";

// Logged-in user id for per-user R2 export paths (users/<id>/zeroedits/...).
function userIdHeaders(): Record<string, string> {
  try {
    const id = (useAppStore as any).getState?.()?.userProfile?.id;
    return id ? { "x-user-id": String(id) } : {};
  } catch {
    return {};
  }
}

interface UseCinematicStoryParams {
  audioUrl?: string;
  finalVideoUrl?: string;
  scenes?: CinematicStoryScene[];
  words?: CinematicWordItem[];
  duration?: number;
  topic?: string;
  style?: string;
  runId?: string;
  aspectRatio?: "9:16" | "16:9";
}

function drawClayStopMotionOverlay(
  ctx: CanvasRenderingContext2D,
  scene: CinematicStoryScene,
  sceneIndex: number,
  t: number,
  W: number,
  H: number
) {
  ctx.save();
  // 12fps stepped stop-motion time quantization so it feels authentically handmade
  const steppedT = Math.floor(t * 12) / 12;
  const bouncePhase = steppedT * 5.2 + sceneIndex * 1.1;
  const bounceY = Math.abs(Math.sin(bouncePhase)) * -26;
  const squashX = 1 + Math.cos(bouncePhase * 2) * 0.065;
  const stretchY = 1 - Math.cos(bouncePhase * 2) * 0.065;
  const tiltRad = Math.sin(steppedT * 2.8 + sceneIndex) * 0.07;

  const palettes = [
    { body: "#F59E0B", hi: "#FDE68A", shade: "#B45309", cheek: "#FB7185", prop: "#34D399" },
    { body: "#FB7185", hi: "#FECDD3", shade: "#BE123C", cheek: "#FBBF24", prop: "#60A5FA" },
    { body: "#34D399", hi: "#A7F3D0", shade: "#047857", cheek: "#F472B6", prop: "#FBBF24" },
    { body: "#60A5FA", hi: "#BFDBFE", shade: "#1D4ED8", cheek: "#FB7185", prop: "#F59E0B" },
  ];
  const pal = palettes[sceneIndex % palettes.length];

  // Position character in lower-right or lower-left stage so both the Nano Banana 2 scene image and Clay 3D animation shine
  const baseX = sceneIndex % 2 === 0 ? W * 0.76 : W * 0.24;
  const baseY = H * 0.68;

  // Floating clay props (plasticine stars & spheres) around the stage
  for (let i = 0; i < 4; i++) {
    const angle = steppedT * 1.4 + i * 1.57 + sceneIndex;
    const px = W * (0.18 + i * 0.21) + Math.cos(angle) * 28;
    const py = H * (0.22 + (i % 2) * 0.14) + Math.sin(angle * 1.3) * 22;
    const r = 18 + (i % 2) * 8;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(Math.sin(angle) * 0.25);
    const propGrad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
    propGrad.addColorStop(0, pal.hi);
    propGrad.addColorStop(0.65, i % 2 === 0 ? pal.prop : pal.body);
    propGrad.addColorStop(1, pal.shade);
    ctx.shadowColor = "rgba(0,0,0,0.45)";
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = propGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Contact shadow on ground
  ctx.save();
  ctx.fillStyle = "rgba(0, 0, 0, 0.42)";
  ctx.beginPath();
  const shadowScale = 1 - Math.abs(bounceY) / 95;
  ctx.ellipse(baseX, baseY + 88, 72 * shadowScale, 20 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Clay 3D Stop-Motion Hero Character
  ctx.translate(baseX, baseY + bounceY);
  ctx.rotate(tiltRad);
  ctx.scale(squashX, stretchY);

  const bodyR = 76;
  const bodyGrad = ctx.createRadialGradient(-bodyR * 0.32, -bodyR * 0.35, bodyR * 0.12, 0, 0, bodyR * 1.05);
  bodyGrad.addColorStop(0, pal.hi);
  bodyGrad.addColorStop(0.55, pal.body);
  bodyGrad.addColorStop(1, pal.shade);

  ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.roundRect(-bodyR, -bodyR * 0.95, bodyR * 2, bodyR * 1.9, 52);
  ctx.fill();

  // Clay specular thumbprint highlight
  ctx.shadowColor = "transparent";
  ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
  ctx.beginPath();
  ctx.ellipse(-bodyR * 0.36, -bodyR * 0.46, 22, 12, -0.45, 0, Math.PI * 2);
  ctx.fill();

  // Waving clay arms
  const armWave = Math.sin(steppedT * 8) * 0.45;
  ctx.save();
  ctx.translate(-bodyR * 0.95, -8);
  ctx.rotate(-0.4 + armWave);
  ctx.fillStyle = pal.body;
  ctx.beginPath();
  ctx.roundRect(-28, -12, 34, 24, 12);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(bodyR * 0.95, -8);
  ctx.rotate(0.4 - armWave);
  ctx.fillStyle = pal.body;
  ctx.beginPath();
  ctx.roundRect(-6, -12, 34, 24, 12);
  ctx.fill();
  ctx.restore();

  // Glossy bead eyes (with periodic blink)
  const isBlinking = Math.floor(steppedT * 2.5) % 7 === 0;
  const eyeY = -16;
  [-26, 26].forEach((ex) => {
    ctx.fillStyle = "#1C1917";
    ctx.beginPath();
    if (isBlinking) {
      ctx.roundRect(ex - 11, eyeY - 2, 22, 5, 3);
    } else {
      ctx.arc(ex, eyeY, 11, 0, Math.PI * 2);
    }
    ctx.fill();
    if (!isBlinking) {
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.arc(ex - 3.5, eyeY - 3.5, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // Rosy plasticine cheeks
  ctx.fillStyle = pal.cheek;
  ctx.globalAlpha = 0.65;
  ctx.beginPath();
  ctx.ellipse(-42, 4, 12, 7, 0, 0, Math.PI * 2);
  ctx.ellipse(42, 4, 12, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Animated talking clay mouth
  const mouthOpen = 6 + Math.abs(Math.sin(steppedT * 9.5)) * 14;
  ctx.fillStyle = "#451A03";
  ctx.beginPath();
  ctx.roundRect(-18, 12, 36, mouthOpen, 10);
  ctx.fill();

  ctx.restore();

  // Headline Clay Plaque at top of frame if scene has headline
  if (scene.headline) {
    ctx.save();
    const plaqueW = Math.min(W - 120, 680);
    const plaqueH = 74;
    const px = (W - plaqueW) / 2;
    const py = 86 + Math.sin(steppedT * 3.2) * 5;
    const plaqueGrad = ctx.createLinearGradient(px, py, px, py + plaqueH);
    plaqueGrad.addColorStop(0, "#FEF3C7");
    plaqueGrad.addColorStop(1, "#FDE68A");
    ctx.shadowColor = "rgba(0, 0, 0, 0.45)";
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 8;
    ctx.fillStyle = plaqueGrad;
    ctx.strokeStyle = "#F59E0B";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(px, py, plaqueW, plaqueH, 24);
    ctx.fill();
    ctx.stroke();

    ctx.shadowColor = "transparent";
    ctx.fillStyle = "#451A03";
    ctx.font = "800 28px 'Plus Jakarta Sans', 'Montserrat', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(scene.headline.slice(0, 34).toUpperCase(), W / 2, py + plaqueH / 2);
    ctx.restore();
  }
}

export function useCinematicStoryState({
  audioUrl,
  finalVideoUrl,
  scenes = [],
  words = [],
  duration = 15,
  topic = "Cinematic Anime Story",
  style = "",
  runId,
  aspectRatio = "9:16",
}: UseCinematicStoryParams) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);

  const [isPlaying, setIsPlaying] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [showSubtitles, setShowSubtitles] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);

  const imagesMapRef = useRef<Record<string, HTMLImageElement>>({});
  const fgImagesMapRef = useRef<Record<string, HTMLImageElement>>({});

  const totalDuration = useMemo(() => {
    if (duration > 0) return duration;
    if (scenes.length > 0) return scenes[scenes.length - 1].end;
    return 15;
  }, [duration, scenes]);

  const frameWidth = aspectRatio === "16:9" ? 1920 : 1080;
  const frameHeight = aspectRatio === "16:9" ? 1080 : 1920;
  const frameLabel = `${frameWidth}×${frameHeight}`;

  const clauses = useMemo(() => buildClausesFromWords(words, 6), [words]);

  // Preload all 9:16 scene images
  useEffect(() => {
    let mounted = true;
    const loadedImages: Record<string, HTMLImageElement> = {};

    scenes.forEach((sc) => {
      const bgSrc = sc.backgroundAssetUrl || sc.assetUrl;
      if (bgSrc) {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
          if (!mounted) return;
          loadedImages[sc.id] = img;
          imagesMapRef.current = { ...imagesMapRef.current, [sc.id]: img };
        };
        img.src = bgSrc;
      }
      if (sc.foregroundAssetUrl) {
        const fgImg = new Image();
        fgImg.crossOrigin = "anonymous";
        fgImg.onload = () => {
          if (!mounted) return;
          fgImagesMapRef.current = { ...fgImagesMapRef.current, [sc.id]: fgImg };
        };
        fgImg.src = sc.foregroundAssetUrl;
      }
    });

    return () => {
      mounted = false;
    };
  }, [scenes]);

  // Auto-play audio when loaded
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !audioUrl) return;
    audio.currentTime = 0;
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    }
  }, [audioUrl]);

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      if (audio.currentTime >= totalDuration - 0.15) {
        audio.currentTime = 0;
      }
      audio.play().catch(console.warn);
      setIsPlaying(true);
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  }, [totalDuration]);

  const handleReplay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = 0;
    audio.play().catch(console.warn);
    setIsPlaying(true);
  }, []);

  const handleSeek = useCallback(
    (newTime: number) => {
      const clamped = Math.max(0, Math.min(totalDuration, newTime));
      setCurrentTime(clamped);
      if (audioRef.current) {
        audioRef.current.currentTime = clamped;
      }
    },
    [totalDuration]
  );

  const handleFullscreen = useCallback(async () => {
    if (!containerRef.current) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        setIsFullscreen(false);
      } else {
        await containerRef.current.requestFullscreen();
        setIsFullscreen(true);
      }
    } catch {}
  }, []);

  const renderFrameToContext = useCallback(
    (ctx: CanvasRenderingContext2D, W: number, H: number, t: number) => {
      // 1. Clear base with deep cinema black
      ctx.fillStyle = "#08090E";
      ctx.fillRect(0, 0, W, H);

      if (scenes.length === 0) return;

      // 2. Find active scene & previous scene for smooth 0.65s cross-dissolve
      let activeIdx = scenes.findIndex((sc) => t >= sc.start && t <= sc.end);
      if (activeIdx < 0) {
        activeIdx = Math.min(
          scenes.length - 1,
          Math.max(0, Math.floor((t / Math.max(0.1, totalDuration)) * scenes.length))
        );
      }
      const activeScene = scenes[activeIdx] || scenes[0];
      const prevScene = activeIdx > 0 ? scenes[activeIdx - 1] : null;

      const dissolveWindow = 0.65;
      const timeIntoScene = Math.max(0, t - activeScene.start);
      const isDissolving = prevScene !== null && timeIntoScene < dissolveWindow;

      if (isDissolving && prevScene) {
        drawSceneImageWithCamera(
          ctx,
          prevScene,
          imagesMapRef.current[prevScene.id],
          t,
          W,
          H,
          1.0
        );
        drawForegroundCutoutLayer(
          ctx,
          prevScene,
          fgImagesMapRef.current[prevScene.id],
          t,
          W,
          H,
          1.0
        );
        const fadeAlpha = easeInOutSine(timeIntoScene / dissolveWindow);
        drawSceneImageWithCamera(
          ctx,
          activeScene,
          imagesMapRef.current[activeScene.id],
          t,
          W,
          H,
          fadeAlpha
        );
        drawForegroundCutoutLayer(
          ctx,
          activeScene,
          fgImagesMapRef.current[activeScene.id],
          t,
          W,
          H,
          fadeAlpha
        );
      } else {
        drawSceneImageWithCamera(
          ctx,
          activeScene,
          imagesMapRef.current[activeScene.id],
          t,
          W,
          H,
          1.0
        );
        drawForegroundCutoutLayer(
          ctx,
          activeScene,
          fgImagesMapRef.current[activeScene.id],
          t,
          W,
          H,
          1.0
        );
      }

      // 3. Atmospheric Particles, Volumetric Lighting Bloom & Dynamic Scene VFX
      drawLightingAndAtmosphere(ctx, activeScene, t, W, H);
      drawSceneVisualEffects(ctx, activeScene, t, W, H);

      // 3b. Clay 3D Stop-Motion Character & Plasticine World Layer (plays alongside the Nano Banana 2 scene image!)
      const isClayMode =
        /clay|plasticine|stop[\s-]?motion/i.test(String(style || "")) ||
        /clay|plasticine|stop[\s-]?motion/i.test(String(topic || "")) ||
        /clay|plasticine/i.test(String(activeScene.visualPrompt || ""));
      if (isClayMode) {
        drawClayStopMotionOverlay(ctx, activeScene, activeIdx, t, W, H);
      }

      // 4. Soft Theatrical Vignette
      const vigGrad = ctx.createRadialGradient(
        W / 2,
        H / 2,
        H * 0.36,
        W / 2,
        H / 2,
        H * 0.78
      );
      vigGrad.addColorStop(0, "rgba(0, 0, 0, 0)");
      vigGrad.addColorStop(1, "rgba(0, 0, 0, 0.52)");
      ctx.fillStyle = vigGrad;
      ctx.fillRect(0, 0, W, H);

      // 5. Optional Clean Cinema Subtitles
      if (showSubtitles) {
        const subGrad = ctx.createLinearGradient(0, H - 360, 0, H);
        subGrad.addColorStop(0, "rgba(0, 0, 0, 0)");
        subGrad.addColorStop(0.65, "rgba(0, 0, 0, 0.38)");
        subGrad.addColorStop(1, "rgba(0, 0, 0, 0.72)");
        ctx.fillStyle = subGrad;
        ctx.fillRect(0, H - 360, W, 360);

        const activeClause =
          clauses.find((c) => t >= c.start - 0.12 && t <= c.end + 0.18) ||
          clauses.find(
            (c) =>
              c.start >= activeScene.start - 0.1 && c.end <= activeScene.end + 0.1
          );

        ctx.save();
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = "700 38px 'Montserrat', 'Plus Jakarta Sans', sans-serif";

        const maxLineWidth = W - 150;
        const subtitleY = H - 175;

        if (activeClause && activeClause.words.length > 0) {
          const lines: CinematicWordItem[][] = [];
          let currentLine: CinematicWordItem[] = [];
          let currentLineW = 0;
          const spaceW = ctx.measureText(" ").width;

          for (const w of activeClause.words) {
            const wWidth = ctx.measureText(w.word).width;
            if (currentLine.length > 0 && currentLineW + spaceW + wWidth > maxLineWidth) {
              lines.push(currentLine);
              currentLine = [w];
              currentLineW = wWidth;
            } else {
              currentLine.push(w);
              currentLineW += (currentLine.length > 1 ? spaceW : 0) + wWidth;
            }
          }
          if (currentLine.length > 0) lines.push(currentLine);

          const lineHeight = 52;
          const startY =
            lines.length === 1 ? subtitleY : subtitleY - ((lines.length - 1) * lineHeight) / 2;

          lines.forEach((lineWords, lineIdx) => {
            const lineY = startY + lineIdx * lineHeight;
            const totalLineW = lineWords.reduce((acc, w, idx) => {
              return acc + ctx.measureText(w.word).width + (idx > 0 ? spaceW : 0);
            }, 0);

            let cursorX = (W - totalLineW) / 2;
            ctx.textAlign = "left";

            for (const w of lineWords) {
              const isSpokenNow = t >= w.start - 0.06 && t <= w.end + 0.08;
              const isAlreadySpoken = t > w.end + 0.08;
              const wordW = ctx.measureText(w.word).width;

              ctx.lineJoin = "round";
              ctx.lineWidth = 7;
              ctx.strokeStyle = "rgba(0, 0, 0, 0.88)";
              ctx.shadowColor = "rgba(0, 0, 0, 0.85)";
              ctx.shadowBlur = 12;
              ctx.shadowOffsetY = 3;
              ctx.strokeText(w.word, cursorX, lineY);

              ctx.shadowColor = isSpokenNow ? "rgba(213, 255, 64, 0.55)" : "transparent";
              ctx.shadowBlur = isSpokenNow ? 16 : 0;
              ctx.fillStyle = isSpokenNow
                ? "#D5FF40"
                : isAlreadySpoken
                ? "#FFFFFF"
                : "rgba(255, 255, 255, 0.86)";
              ctx.fillText(w.word, cursorX, lineY);

              cursorX += wordW + spaceW;
            }
          });
        } else if (activeScene.spokenText) {
          const rawWords = activeScene.spokenText.split(/\s+/).filter(Boolean).slice(0, 12);
          const line1 = rawWords.slice(0, 6).join(" ");
          const line2 = rawWords.slice(6, 12).join(" ");

          ctx.lineJoin = "round";
          ctx.lineWidth = 7;
          ctx.strokeStyle = "rgba(0, 0, 0, 0.88)";
          ctx.shadowColor = "rgba(0, 0, 0, 0.85)";
          ctx.shadowBlur = 12;
          ctx.fillStyle = "#FFFFFF";

          if (line2) {
            ctx.strokeText(line1, W / 2, subtitleY - 26);
            ctx.fillText(line1, W / 2, subtitleY - 26);
            ctx.strokeText(line2, W / 2, subtitleY + 26);
            ctx.fillText(line2, W / 2, subtitleY + 26);
          } else {
            ctx.strokeText(line1, W / 2, subtitleY);
            ctx.fillText(line1, W / 2, subtitleY);
          }
        }

        ctx.restore();
      }
    },
    [scenes, clauses, totalDuration, showSubtitles, style, topic]
  );

  // 60fps Live Canvas Animation Loop synced to audio
  useEffect(() => {
    let animId: number;
    const loop = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext("2d");
        if (ctx) {
          const audio = audioRef.current;
          const t = audio && !audio.paused ? audio.currentTime : currentTime;
          renderFrameToContext(ctx, canvas.width, canvas.height, t);
        }
      }
      animId = requestAnimationFrame(loop);
    };
    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [renderFrameToContext, currentTime]);

  const handleExportMP4 = useCallback(async () => {
    if (isExporting) return;
    setIsExporting(true);
    setExportProgress(4);

    try {
      await Promise.all(
        scenes.map(
          (sc) =>
            new Promise<void>((resolve) => {
              if (!sc.assetUrl) return resolve();
              if (imagesMapRef.current[sc.id]?.complete) return resolve();
              const img = new Image();
              img.crossOrigin = "anonymous";
              img.onload = () => {
                imagesMapRef.current[sc.id] = img;
                resolve();
              };
              img.onerror = () => resolve();
              img.src = sc.assetUrl;
            })
        )
      );

      const fps = 30;
      const totalFrames = Math.max(1, Math.round(totalDuration * fps));
      const offCanvas = document.createElement("canvas");
      offCanvas.width = frameWidth;
      offCanvas.height = frameHeight;
      const offCtx = offCanvas.getContext("2d", { willReadFrequently: true });
      if (!offCtx) throw new Error(`Could not initialize ${frameLabel} export canvas`);

      let encoder: any = null;
      const chunks: Uint8Array[] = [];
      let hasWebCodecs = false;

      if (typeof window !== "undefined" && typeof (window as any).VideoEncoder === "function") {
        try {
          const VideoEncoderClass = (window as any).VideoEncoder;
          const isSupported = await VideoEncoderClass.isConfigSupported({
            codec: "avc1.640028",
            width: frameWidth,
            height: frameHeight,
            bitrate: 10_000_000,
            framerate: fps,
            avc: { format: "annexb" },
          })
            .then((r: any) => r.supported)
            .catch(() => false);

          if (isSupported) {
            encoder = new VideoEncoderClass({
              output: (chunk: any) => {
                const buf = new Uint8Array(chunk.byteLength);
                chunk.copyTo(buf);
                chunks.push(buf);
              },
              error: (e: any) => console.warn("[AudioStory WebCodecs]:", e),
            });
            encoder.configure({
              codec: "avc1.640028",
              width: frameWidth,
              height: frameHeight,
              bitrate: 10_000_000,
              framerate: fps,
              avc: { format: "annexb" },
            });
            hasWebCodecs = true;
          }
        } catch {
          hasWebCodecs = false;
          encoder = null;
        }
      }

      const formData = !hasWebCodecs ? new FormData() : null;

      for (let f = 0; f < totalFrames; f++) {
        const t = Math.min(totalDuration - 0.02, +(f / fps).toFixed(4));
        renderFrameToContext(offCtx, frameWidth, frameHeight, t);

        if (hasWebCodecs && encoder && encoder.state === "configured") {
          const VideoFrameClass = (window as any).VideoFrame;
          const vFrame = new VideoFrameClass(offCanvas, {
            timestamp: Math.round((f * 1_000_000) / fps),
            duration: Math.round(1_000_000 / fps),
          });
          encoder.encode(vFrame, { keyFrame: f % (fps * 2) === 0 });
          vFrame.close();
        } else if (formData) {
          const blob = await new Promise<Blob | null>((res) =>
            offCanvas.toBlob((b) => res(b), "image/jpeg", 0.9)
          );
          if (blob) formData.append(`frame_${f}`, blob, `frame_${f}.jpg`);
        }

        if (f % 5 === 0 || f === totalFrames - 1) {
          setExportProgress(Math.min(88, 6 + Math.round((f / totalFrames) * 82)));
          await new Promise((r) => setTimeout(r, 0));
        }
      }

      if (hasWebCodecs && encoder) {
        await encoder.flush();
        encoder.close();
      }

      setExportProgress(92);

      if (runId) {
        const qs = new URLSearchParams({ runId });
        let remuxResp: Response | null = null;

        if (hasWebCodecs && chunks.length > 0) {
          const totalLen = chunks.reduce((acc, c) => acc + c.byteLength, 0);
          const combined = new Uint8Array(totalLen);
          let offset = 0;
          for (const c of chunks) {
            combined.set(c, offset);
            offset += c.byteLength;
          }
          remuxResp = await fetch(`/api/remux-mp4?${qs.toString()}`, {
            method: "POST",
            headers: { "Content-Type": "application/octet-stream", ...userIdHeaders() },
            body: combined.buffer,
          });
        } else if (formData) {
          remuxResp = await fetch(`/api/remux-mp4?${qs.toString()}`, {
            method: "POST",
            headers: userIdHeaders(),
            body: formData,
          });
        }

        if (remuxResp && remuxResp.ok) {
          const mp4Buf = await remuxResp.arrayBuffer();
          const mp4Blob = new Blob([mp4Buf], { type: "video/mp4" });
          const downloadUrl = URL.createObjectURL(mp4Blob);
          const safeTitle = (topic || "cinematic_anime_story")
            .replace(/[^a-zA-Z0-9_-]/g, "_")
            .slice(0, 36);
          const filename = `${safeTitle}_${Math.round(totalDuration)}s.mp4`;
          const isMobile =
            typeof navigator !== "undefined" &&
            (/iPhone|iPad|iPod|Android|Mobile/i.test(navigator.userAgent) ||
              (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));
          if (isMobile) {
            window.dispatchEvent(
              new CustomEvent("zeroedits-media-ready-for-gallery", {
                detail: { url: downloadUrl, blob: mp4Blob, filename, title: topic || "Cinematic Story" },
              })
            );
          } else {
            const a = document.createElement("a");
            a.href = downloadUrl;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            setTimeout(() => {
              try { document.body.removeChild(a); } catch {}
              setTimeout(() => { try { URL.revokeObjectURL(downloadUrl); } catch {} }, 60000);
            }, 1000);
          }
          setExportProgress(100);
          setIsExporting(false);
          return;
        }

        const checkServerMp4 = await fetch(`/api/audio-story/media/${runId}?type=final`, {
          method: "HEAD",
        });
        if (checkServerMp4.ok || finalVideoUrl) {
          const mediaHref = `/api/audio-story/media/${runId}?type=final&download=1`;
          const filename = `cinematic_story_${runId}.mp4`;
          const isMobile =
            typeof navigator !== "undefined" &&
            (/iPhone|iPad|iPod|Android|Mobile/i.test(navigator.userAgent) ||
              (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));
          if (isMobile) {
            window.dispatchEvent(
              new CustomEvent("zeroedits-media-ready-for-gallery", {
                detail: { url: mediaHref, filename, title: topic || "Cinematic Story" },
              })
            );
          } else {
            const a = document.createElement("a");
            a.href = mediaHref;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
          }
          setExportProgress(100);
          setIsExporting(false);
          return;
        }
      }

      throw new Error("Could not mux MP4 video file.");
    } catch (err: any) {
      console.error("MP4 Export error:", err);
      if (runId) {
        window.location.href = `/api/audio-story/media/${runId}?type=final&download=1`;
      }
    } finally {
      setIsExporting(false);
    }
  }, [isExporting, scenes, totalDuration, renderFrameToContext, runId, topic, finalVideoUrl, frameWidth, frameHeight, frameLabel]);

  useEffect(() => {
    const onTriggerExport = () => {
      handleExportMP4();
    };
    window.addEventListener("export-audio-story-mp4", onTriggerExport);
    return () => {
      window.removeEventListener("export-audio-story-mp4", onTriggerExport);
    };
  }, [handleExportMP4]);

  return {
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
  };
}

