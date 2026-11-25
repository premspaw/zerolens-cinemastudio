import { type CaptionStyleId, CAPTION_STYLES } from '@zeroedits/lib/captions/styles';
import {
  type ExplainerLayoutMode,
  type PaletteId,
  type SceneSegment,
  type VisualPalette,
  type WordItem,
} from './explainerTypesAndPalettes';
import { resolveActivePalette } from './explainerScenePlanner';
import { clamp01, easeOutBack, easeOutCubic, traceCharacterSilhouettePath, drawExactSamCharacterCutout } from './explainerSamCutout';
import {
  pickSpotlightVariant,
  drawVariantBigWords,
  drawVariantStat,
  drawVariantOrbit,
  drawVariantQuote,
  truncateTextToWidth,
  wrapCanvasText,
  drawCanvasIcon,
} from './explainerVisualPrimitives';
import { drawStoryPopUpMotionOnSpeaker, drawWonderVisualRecipe } from './explainerPopupAndRecipes';
import { drawFullScreenStoryAnimation } from './explainerFullScreenScenes';

export interface RenderExplainerFrameOptions {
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
  hideStoryVisuals?: boolean;
  overlayDrawable?: CanvasImageSource | null;
}

/**
 * Renders a single 1080×1920 frame of the Talking-Head Story Explainer onto `ctx`.
 * Used by BOTH the live interactive `<canvas>` preview AND the frame-accurate MP4 exporter
 * so that preview and download are 100% pixel-for-pixel identical.
 */
export function renderExplainerFrameToCanvas(
  ctx: CanvasRenderingContext2D,
  videoEl: HTMLVideoElement | null,
  currentTime: number,
  options: RenderExplainerFrameOptions
) {
  const W = 1080;
  const H = 1920;
  const { scenes, words, duration, palette, layoutMode, brollImages } = options;

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.clearRect(0, 0, W, H);

  const isHidden = (id?: string) => {
    if (!id || !options.hiddenCalloutIds) return false;
    if (Array.isArray(options.hiddenCalloutIds)) return options.hiddenCalloutIds.includes(id);
    if (options.hiddenCalloutIds instanceof Set) return options.hiddenCalloutIds.has(id);
    return false;
  };

  // 1. Resolve Active Scene (robust contiguous boundary matching without random fallback jumps)
  let resolvedIdx = scenes.findIndex(
    (s, i) => currentTime >= s.start && (i === scenes.length - 1 ? currentTime <= s.end + 0.5 : currentTime < s.end)
  );
  if (resolvedIdx === -1) {
    for (let i = 0; i < scenes.length; i++) {
      if (currentTime >= scenes[i].start && (i === scenes.length - 1 || currentTime < scenes[i + 1].start)) {
        resolvedIdx = i;
        break;
      }
    }
  }
  if (resolvedIdx === -1) {
    resolvedIdx = currentTime < scenes[0].start ? 0 : scenes.length - 1;
  }
  const activeScene = scenes[resolvedIdx] || scenes[0];

  // 2. Resolve Active Word & 3-Word Caption Chunk
  let activeWordIndex = words.findIndex(
    (w) => currentTime >= w.start - 0.04 && currentTime <= w.end + 0.08
  );
  if (activeWordIndex === -1) {
    for (let i = 0; i < words.length; i++) {
      if (words[i].start <= currentTime) activeWordIndex = i;
      else break;
    }
  }
  const activeWord = activeWordIndex >= 0 ? words[activeWordIndex] : null;
  const chunkStart = Math.floor(Math.max(0, activeWordIndex) / 3) * 3;
  const currentChunk = words.length > 0 ? words.slice(chunkStart, chunkStart + 3) : [];

  let effectiveShot: SceneSegment["shotType"] = activeScene?.shotType || "fullscreen_speaker";
  // Any legacy "depth_cutout" scene is upgraded to "sam_cutout" so the character is always isolated and placed in the bottom-left corner over the codebase story animation
  if (effectiveShot === "depth_cutout") {
    effectiveShot = "sam_cutout";
  }
  const isWonderRecreatedScene = !options.hideStoryVisuals && Boolean(
    activeScene?.technique === "procedural_graphic" &&
    activeScene?.visualRecipe?.objects?.length
  );
  if (options.hideStoryVisuals) {
    effectiveShot = "fullscreen_speaker";
  } else if (layoutMode === "speaker_only" && !isWonderRecreatedScene) {
    effectiveShot = "fullscreen_speaker";
  } else if (layoutMode === "cutout_reel" && !isWonderRecreatedScene) {
    // When Cutout mode is selected (or in Cutout template scenes), keep the exact SAM 3.1 character cutout in the bottom-left corner over the codebase story animation across scenes!
    effectiveShot = "sam_cutout";
  } else if (layoutMode === "auto_reel") {
    // In Yapping Style mode: NEVER use SAM 3.1 cutouts or overlapping SPLIT cards,
    // and keep the speaker visible unless an explicit media asset, wonder recreated scene, or user timeline override is present!
    if (effectiveShot === "sam_cutout" || effectiveShot === "SPLIT") {
      effectiveShot = activeScene?.assetUrl ? "fullscreen_animation" : "fullscreen_speaker";
    }
    if (effectiveShot === "fullscreen_animation" && activeScene && !activeScene.assetUrl && !isWonderRecreatedScene && !activeScene.manualShotOverride) {
      effectiveShot = "fullscreen_speaker";
    }
  }

  const showFullScreenAnimation =
    effectiveShot === "fullscreen_animation" || effectiveShot === "sam_cutout" || effectiveShot === "SPLIT";

  // =========================================================================
  // BRANCH A: FULL-SCREEN SPEAKER
  // =========================================================================
  if (!showFullScreenAnimation) {
    // Fill black base only if video is not yet ready to prevent covering the underlying player
    // (No opaque fill: the underlying <video> element stays visible until the first frame is drawn.)

    // Draw Speaker Video Frame with snappy MrBeast / Yapping punch-in cameraZoom
    if (videoEl && videoEl.readyState >= 2 && videoEl.videoWidth > 0 && videoEl.videoHeight > 0) {
      const sceneElapsed = Math.max(0, currentTime - (activeScene?.start || 0));
      const sceneDur = Math.max(0.4, (activeScene?.end || currentTime + 1) - (activeScene?.start || 0));
      const sceneStartPrevZoom = resolvedIdx > 0 ? scenes[resolvedIdx - 1]?.cameraZoom || 1.0 : 1.0;
      let stepFromZoom = sceneStartPrevZoom;
      let targetZoom = activeScene?.cameraZoom || 1.0;
      let stepElapsed = sceneElapsed;
      const pacing = Array.isArray(activeScene?.cameraPacing) ? activeScene.cameraPacing : [];
      for (let pIdx = 0; pIdx < pacing.length; pIdx++) {
        const beat = pacing[pIdx];
        const beatTime = Number(beat.time) || 0;
        if (beatTime > sceneElapsed) break;
        if (Number.isFinite(Number(beat.zoom))) {
          stepFromZoom = pIdx === 0 ? sceneStartPrevZoom : targetZoom;
          targetZoom = Number(beat.zoom);
          stepElapsed = Math.max(0, sceneElapsed - beatTime);
        }
      }
      // Snappy 0.14s zoom-in AND zoom-out cubic snap on every cut & intra-beat pacing keyframe + subtle motion drift
      const zoomProgress = easeOutCubic(stepElapsed / 0.14);
      const subtleDrift = targetZoom > 1.03 ? 0.018 * clamp01(sceneElapsed / sceneDur) : 0;
      const liveZoom = Math.max(1.0, Math.min(1.28, stepFromZoom + (targetZoom - stepFromZoom) * zoomProgress + subtleDrift));

      const vw = videoEl.videoWidth;
      const vh = videoEl.videoHeight;
      const scale = Math.max(W / vw, H / vh) * liveZoom;
      const dw = vw * scale;
      const dh = vh * scale;
      const dx = (W - dw) / 2;
      // Bias crop slightly higher on zoomed punch-ins to keep face/eyes centered in safe headroom
      const verticalAnchor = liveZoom > 1.03 ? 0.44 : 0.5;
      const dy = (H - dh) * verticalAnchor;

      ctx.drawImage(videoEl, dx, dy, dw, dh);
    }

    // Lower gradient vignette so Subtitle Studio (CC) captions pop cleanly
    const vigGrad = ctx.createLinearGradient(0, H - 560, 0, H);
    vigGrad.addColorStop(0, "rgba(0, 0, 0, 0)");
    vigGrad.addColorStop(0.55, "rgba(0, 0, 0, 0.36)");
    vigGrad.addColorStop(1, "rgba(0, 0, 0, 0.78)");
    ctx.fillStyle = vigGrad;
    ctx.fillRect(0, H - 560, W, 560);

    // Draw AI-Directed Story Pop-Up Motion Graphic in upper safe zone (NEVER repeating caption words)
    if (activeScene && !options.hideStoryVisuals && !isHidden(`${activeScene.id}-callouts`)) {
      const calloutMedia = activeScene.assetUrl ? brollImages?.[activeScene.id] : undefined;
      const isCalloutVid =
        typeof HTMLVideoElement !== "undefined" && calloutMedia instanceof HTMLVideoElement;
      const isCalloutImg =
        typeof HTMLImageElement !== "undefined" && calloutMedia instanceof HTMLImageElement;
      const calloutMediaReady =
        (isCalloutVid && calloutMedia.readyState >= 2 && calloutMedia.videoWidth > 0) ||
        (isCalloutImg && calloutMedia.complete && calloutMedia.naturalWidth > 0);

      if (calloutMediaReady && calloutMedia) {
        const dt = Math.max(0, currentTime - activeScene.start);
        const popAlpha = clamp01(dt / 0.18);
        const polW = 248;
        const polH = 294;
        const polX = W - polW - 42;
        const polY = 108;
        const floatY = Math.sin(currentTime * 2.8) * 6;
        const polScale = 0.85 + 0.15 * easeOutBack(dt / 0.36);

        ctx.save();
        ctx.globalAlpha = popAlpha * 0.96;
        ctx.translate(polX + polW / 2, polY + polH / 2 + floatY);
        ctx.rotate((-4.5 * Math.PI) / 180);
        ctx.scale(polScale, polScale);
        ctx.translate(-(polX + polW / 2), -(polY + polH / 2));

        ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
        ctx.shadowBlur = 28;
        ctx.shadowOffsetY = 12;
        ctx.fillStyle = "#FFFDF9";
        ctx.beginPath();
        ctx.roundRect(polX, polY, polW, polH, 24);
        ctx.fill();
        ctx.shadowColor = "transparent";
        ctx.lineWidth = 3;
        ctx.strokeStyle = "#141414";
        ctx.stroke();

        const imgPad = 16;
        const imgW = polW - imgPad * 2;
        const imgH = polH - 72;
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(polX + imgPad, polY + imgPad, imgW, imgH, 14);
        ctx.clip();
        const mw = isCalloutVid ? calloutMedia.videoWidth : (calloutMedia as HTMLImageElement).naturalWidth;
        const mh = isCalloutVid ? calloutMedia.videoHeight : (calloutMedia as HTMLImageElement).naturalHeight;
        const sc = Math.max(imgW / mw, imgH / mh) * (1.03 + 0.04 * Math.sin(currentTime * 1.5));
        ctx.drawImage(
          calloutMedia,
          polX + imgPad + (imgW - mw * sc) / 2,
          polY + imgPad + (imgH - mh * sc) / 2,
          mw * sc,
          mh * sc
        );
        ctx.restore();

        const polTag = (activeScene.galleryClipName || "GALLERY")
          .replace(/\.[^/.]+$/, "")
          .replace(/[-_]+/g, " ")
          .toUpperCase();
        ctx.font = "800 20px 'JetBrains Mono', monospace";
        ctx.fillStyle = "#141414";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(
          truncateTextToWidth(ctx, `📸 ${polTag}`, polW - 28),
          polX + polW / 2,
          polY + polH - 28
        );
        ctx.restore();
        if (activeScene.visualRecipe?.style === "clay_3d") {
          drawStoryPopUpMotionOnSpeaker(ctx, W, H, activeScene, currentTime, palette);
        }
      } else {
        drawStoryPopUpMotionOnSpeaker(ctx, W, H, activeScene, currentTime, palette);
      }
    }
  } else if (activeScene) {
    // =========================================================================
    // BRANCH B: 100% FULL-SCREEN B-ROLL GALLERY CUTAWAY OR STORY ANIMATION
    // =========================================================================
    // Check if this scene is backed by a connected Personal Gallery B-Roll video or image
    const brollMedia = activeScene.assetUrl ? brollImages?.[activeScene.id] : undefined;
    const isVideoMedia =
      typeof HTMLVideoElement !== "undefined" && brollMedia instanceof HTMLVideoElement;
    const isImageMedia =
      typeof HTMLImageElement !== "undefined" && brollMedia instanceof HTMLImageElement;
    const mediaReady =
      (isVideoMedia && brollMedia.readyState >= 2 && brollMedia.videoWidth > 0) ||
      (isImageMedia && brollMedia.complete && brollMedia.naturalWidth > 0);

    // If media is NOT ready, always draw the speaker video so it never goes blank
    if (!mediaReady && videoEl && videoEl.readyState >= 2 && videoEl.videoWidth > 0 && videoEl.videoHeight > 0) {
      const vw = videoEl.videoWidth;
      const vh = videoEl.videoHeight;
      const scale = Math.max(W / vw, H / vh);
      const dw = vw * scale;
      const dh = vh * scale;
      ctx.drawImage(videoEl, (W - dw) / 2, (H - dh) / 2, dw, dh);
    } else if (!mediaReady) {
      const bgGrad = ctx.createRadialGradient(
        W * 0.5,
        H * 0.36,
        60,
        W * 0.5,
        H * 0.5,
        H * 0.72
      );
      bgGrad.addColorStop(0, palette.canvasGradInner);
      bgGrad.addColorStop(1, palette.canvasGradOuter);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);
    }

    const sceneDt = Math.max(0, currentTime - activeScene.start);
    const cardEnterScale = 0.95 + 0.05 * easeOutBack(sceneDt / 0.28);
    const hasDirectWonderRecipe = Boolean(activeScene.visualRecipe?.objects?.length);

    if (mediaReady && brollMedia && !hasDirectWonderRecipe) {
      if (isVideoMedia && brollMedia.paused) {
        brollMedia.play().catch(() => {});
      }
      const sceneDur = Math.max(1, activeScene.end - activeScene.start);
      const prog = clamp01((currentTime - activeScene.start) / sceneDur);
      const kbZoom = isVideoMedia ? 1.02 : 1.02 + 0.08 * prog;
      const mw = isVideoMedia ? brollMedia.videoWidth : (brollMedia as HTMLImageElement).naturalWidth;
      const mh = isVideoMedia ? brollMedia.videoHeight : (brollMedia as HTMLImageElement).naturalHeight;
      const scale = Math.max(W / mw, H / mh) * kbZoom;
      const dw = mw * scale;
      const dh = mh * scale;

      ctx.save();
      ctx.globalAlpha = isVideoMedia ? 1.0 : 0.38;
      if (isVideoMedia) {
        const sourceDuration = Math.max(0.1, Number(activeScene.assetDuration) || sceneDur);
        const desiredSourceTime = Math.max(0, Number(activeScene.assetStart) || 0) + Math.min(sceneDt, sourceDuration - 0.04);
        if (Number.isFinite(desiredSourceTime) && Math.abs(brollMedia.currentTime - desiredSourceTime) > 0.22) {
          try { brollMedia.currentTime = desiredSourceTime; } catch {}
        }
        ctx.filter = "saturate(1.08) contrast(1.04)";
      }
      ctx.drawImage(brollMedia, (W - dw) / 2, (H - dh) / 2, dw, dh);
      ctx.filter = "none";
      ctx.restore();

      // Cinematic top & bottom vignette
      const topVig = ctx.createLinearGradient(0, 0, 0, 260);
      topVig.addColorStop(0, "rgba(0, 0, 0, 0.55)");
      topVig.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = topVig;
      ctx.fillRect(0, 0, W, 260);

      const botVig = ctx.createLinearGradient(0, H - 680, 0, H);
      botVig.addColorStop(0, "rgba(0, 0, 0, 0)");
      botVig.addColorStop(0.55, "rgba(0, 0, 0, 0.52)");
      botVig.addColorStop(1, "rgba(0, 0, 0, 0.86)");
      ctx.fillStyle = botVig;
      ctx.fillRect(0, H - 680, W, 680);

      // Top B-Roll Badge
      const clipLabel = (activeScene.galleryClipName || "GALLERY B-ROLL")
        .replace(/\.[^/.]+$/, "")
        .replace(/[-_]+/g, " ")
        .toUpperCase();
      const badgeText = `🎬 B-ROLL • ${clipLabel.slice(0, 26)}`;
      ctx.save();
      ctx.font = "800 22px 'JetBrains Mono', monospace";
      const bw = ctx.measureText(badgeText).width + 48;
      const bx = (W - bw) / 2;
      const by = 80;
      ctx.fillStyle = "rgba(12, 12, 16, 0.82)";
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, 48, 24);
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = palette.accent;
      ctx.stroke();
      ctx.fillStyle = "#FFFFFF";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(badgeText, W / 2, by + 25);
      ctx.restore();

      if (!isVideoMedia) {
        // Creative Tilted Polaroid Hero Photo Frame + Story Card Collage
        const polW = 840;
        const polH = 540;
        const polX = (W - polW) / 2;
        const polY = 166;
        const tiltRad = ((resolvedIdx % 2 === 0 ? -1.8 : 1.8) * Math.PI) / 180;

        ctx.save();
        ctx.translate(polX + polW / 2, polY + polH / 2);
        ctx.rotate(tiltRad);
        ctx.scale(cardEnterScale, cardEnterScale);
        ctx.translate(-(polX + polW / 2), -(polY + polH / 2));

        // Polaroid Shadow & Cream Frame
        ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
        ctx.shadowBlur = 42;
        ctx.shadowOffsetY = 18;
        ctx.fillStyle = "#FFFDF9";
        ctx.beginPath();
        ctx.roundRect(polX, polY, polW, polH, 36);
        ctx.fill();
        ctx.shadowColor = "transparent";
        ctx.lineWidth = 5;
        ctx.strokeStyle = "#141414";
        ctx.stroke();

        // Inner Cropped Photo with Ken Burns Zoom
        const pad = 24;
        const innerW = polW - pad * 2;
        const innerH = polH - 96;
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(polX + pad, polY + pad, innerW, innerH, 22);
        ctx.clip();
        const innerScale = Math.max(innerW / mw, innerH / mh) * (1.02 + 0.08 * prog);
        ctx.drawImage(
          brollMedia,
          polX + pad + (innerW - mw * innerScale) / 2,
          polY + pad + (innerH - mh * innerScale) / 2,
          mw * innerScale,
          mh * innerScale
        );
        ctx.restore();

        // Top Yellow Masking Tape Strip
        ctx.save();
        ctx.translate(W / 2, polY - 6);
        ctx.rotate((2.2 * Math.PI) / 180);
        ctx.fillStyle = "rgba(255, 232, 20, 0.92)";
        ctx.beginPath();
        ctx.roundRect(-84, -14, 168, 30, 6);
        ctx.fill();
        ctx.restore();

        // Polaroid Bottom Caption Strip
        ctx.font = "800 24px 'JetBrains Mono', monospace";
        ctx.fillStyle = "#141414";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(`📸 ${clipLabel.slice(0, 28)}`, polX + 32, polY + polH - 36);

        ctx.fillStyle = palette.accent;
        ctx.textAlign = "right";
        ctx.fillText(`SCENE 0${resolvedIdx + 1}`, polX + polW - 32, polY + polH - 36);
        ctx.restore();

        // Companion Story Card Below Polaroid
        const scW = 840;
        const scH = 380;
        const scX = (W - scW) / 2;
        const scY = 746;

        ctx.save();
        ctx.translate(scX + scW / 2, scY + scH / 2);
        ctx.scale(cardEnterScale, cardEnterScale);
        ctx.translate(-(scX + scW / 2), -(scY + scH / 2));

        ctx.fillStyle = "rgba(16, 18, 24, 0.88)";
        ctx.beginPath();
        ctx.roundRect(scX, scY, scW, scH, 44);
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = palette.accent;
        ctx.stroke();

        ctx.font = "700 62px 'Instrument Serif', Georgia, serif";
        ctx.fillStyle = "#FFFFFF";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const hLines = wrapCanvasText(ctx, activeScene.headlineText, scW - 96, 2);
        const startY = hLines.length === 1 ? scY + 110 : scY + 84;
        hLines.forEach((ln, i) => {
          ctx.fillText(ln, W / 2, startY + i * 66);
        });

        // Up to 2 Spoken Beat Pills inside the companion card
        activeScene.steps.slice(0, 2).forEach((st, idx) => {
          const isReached = currentTime >= st.triggerTime - 0.1;
          const pW = scW - 96;
          const pH = 68;
          const pX = (W - pW) / 2;
          const pY = scY + 206 + idx * 78;

          ctx.save();
          ctx.globalAlpha = isReached ? 1 : 0.42;
          ctx.fillStyle = isReached ? palette.accent : "rgba(255,255,255,0.08)";
          ctx.beginPath();
          ctx.roundRect(pX, pY, pW, pH, 22);
          ctx.fill();

          ctx.font = "800 26px 'JetBrains Mono', monospace";
          ctx.fillStyle = "#FFFFFF";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(
            truncateTextToWidth(ctx, `⚡ ${st.label}`, pW - 48),
            W / 2,
            pY + pH / 2 + 1
          );
          ctx.restore();
        });

        ctx.restore();
      }
    } else if (!videoEl || videoEl.readyState < 2) {
      // Editorial Grid Overlay (ONLY when using procedural story animation without underlying video)
      ctx.save();
      ctx.strokeStyle = palette.isDarkCanvas
        ? "rgba(255, 255, 255, 0.045)"
        : "rgba(20, 20, 20, 0.04)";
      ctx.lineWidth = 2;
      const gridStep = 96;
      const bgPattern = resolvedIdx % 3;
      if (bgPattern === 0) {
        for (let x = 0; x < W; x += gridStep) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, H);
          ctx.stroke();
        }
        for (let y = 0; y < H; y += gridStep) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(W, y);
          ctx.stroke();
        }
      } else if (bgPattern === 1) {
        ctx.fillStyle = palette.isDarkCanvas ? "rgba(255,255,255,0.08)" : "rgba(20,20,20,0.08)";
        for (let x = 48; x < W; x += 72) {
          for (let y = 48; y < H; y += 72) {
            ctx.beginPath();
            ctx.arc(x, y, 3.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else {
        const drift = (currentTime * 40) % 120;
        for (let d = -H; d < W + H; d += 120) {
          ctx.beginPath();
          ctx.moveTo(d + drift, 0);
          ctx.lineTo(d + drift - H, H);
          ctx.stroke();
        }
      }
      ctx.restore();

      // Ambient Floating Glow Orb
      const orbScale = 1 + 0.12 * Math.sin(currentTime * 2.2);
      const orbR = 360 * orbScale;
      const orbGrad = ctx.createRadialGradient(W / 2, H * 0.45, 20, W / 2, H * 0.45, orbR);
      orbGrad.addColorStop(0, palette.accent + "44");
      orbGrad.addColorStop(1, palette.accent + "00");
      ctx.fillStyle = orbGrad;
      ctx.beginPath();
      ctx.arc(W / 2, H * 0.45, orbR, 0, Math.PI * 2);
      ctx.fill();
    }

    // -----------------------------------------------------------------------
    // 100% FULL-SCREEN AI-DIRECTED STORY VISUAL ANIMATION
    // -----------------------------------------------------------------------
    const hasVideo = Boolean(videoEl && videoEl.readyState >= 2 && videoEl.videoWidth > 0);
    if (!mediaReady || activeScene.visualRecipe?.style === "clay_3d") {
      const yShift = effectiveShot === "sam_cutout" ? 210 : 80;
      drawFullScreenStoryAnimation(ctx, W, H, activeScene, currentTime, palette, yShift, hasVideo);
    }

    // -----------------------------------------------------------------------
    // ZAI SAM 3.1 SPEAKER CUTOUT LAYER (Clean, natural, continuous character presence)
    // -----------------------------------------------------------------------
    if (effectiveShot === "sam_cutout") {
      if (
        videoEl &&
        videoEl.readyState >= 2 &&
        videoEl.videoWidth > 0 &&
        videoEl.videoHeight > 0
      ) {
        // Size: 25% larger by default (450x575), user scalable
        const baseW = 450;
        const baseH = 575;
        const scaleMult = typeof options.cutoutScale === "number" ? Math.max(0.6, Math.min(2.0, options.cutoutScale)) : 1.0;
        const cutW = Math.round(baseW * scaleMult);
        const cutH = Math.round(baseH * scaleMult);

        // Position: Anchored stably in corner by default; freeform movable via options.cutoutPosition
        let cutX = 36;
        let cutY = H - cutH - 180;

        if (options.cutoutPosition === "bottom-right") {
          cutX = W - cutW - 36;
          cutY = H - cutH - 180;
        } else if (options.cutoutPosition === "bottom-left") {
          cutX = 36;
          cutY = H - cutH - 180;
        } else if (
          typeof options.cutoutPosition === "object" &&
          options.cutoutPosition !== null &&
          typeof options.cutoutPosition.xPercent === "number" &&
          typeof options.cutoutPosition.yPercent === "number"
        ) {
          cutX = Math.round((options.cutoutPosition.xPercent / 100) * (W - cutW));
          cutY = Math.round((options.cutoutPosition.yPercent / 100) * (H - cutH));
        }

        cutX = Math.max(16, Math.min(W - cutW - 16, cutX));
        cutY = Math.max(80, Math.min(H - cutH - 40, cutY));

        // Draw character cutout cleanly and continuously across sentences without jumping in/out
        const rawSamImg = brollImages?.[`${activeScene.id}__sam`] || brollImages?.["__sam_cutout__"];
        const samCutoutImg =
          typeof HTMLImageElement !== "undefined" && rawSamImg instanceof HTMLImageElement
            ? rawSamImg
            : undefined;
        drawExactSamCharacterCutout(
          ctx,
          videoEl,
          cutX,
          cutY,
          cutW,
          cutH,
          activeScene.samBox,
          samCutoutImg,
          palette.accent,
          palette.highlight,
          currentTime
        );
      }
    } else if (effectiveShot === "SPLIT") {
      // -----------------------------------------------------------------------
      // STORY EXPLAINER: FRAMED SPEAKER CARD (NO SAM 3.1 CUTOUT)
      // When explaining alongside animation, the speaker is framed cleanly in a sleek
      // rounded-corner window pushed down/up (occupying ~42% of frame), with zero cutouts!
      // -----------------------------------------------------------------------
      // Top Story Explainer Telemetry Pill
      ctx.save();
      const topPillText = "⚡ STORY EXPLAINER • A-ROLL & ANIMATION";
      ctx.font = "800 22px 'JetBrains Mono', monospace";
      const tpw = ctx.measureText(topPillText).width + 48;
      const tpx = (W - tpw) / 2;
      const tpy = 88;
      ctx.fillStyle = "rgba(10, 12, 18, 0.85)";
      ctx.beginPath();
      ctx.roundRect(tpx, tpy, tpw, 48, 24);
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = palette.accent;
      ctx.stroke();
      ctx.fillStyle = palette.highlight;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(topPillText, W / 2, tpy + 24);
      ctx.restore();

      // Render Framed Speaker Video Card in bottom section (above captions)
      if (
        videoEl &&
        videoEl.readyState >= 2 &&
        videoEl.videoWidth > 0 &&
        videoEl.videoHeight > 0
      ) {
        const frameW = 860;
        const frameH = 500;
        const frameX = (W - frameW) / 2;
        const frameY = 960;

        const popScale = 0.94 + 0.06 * easeOutBack(Math.min(1, sceneDt / 0.32));
        const popAlpha = clamp01(sceneDt / 0.18);

        ctx.save();
        ctx.globalAlpha = popAlpha;
        ctx.translate(frameX + frameW / 2, frameY + frameH / 2);
        ctx.scale(popScale, popScale);
        ctx.translate(-(frameX + frameW / 2), -(frameY + frameH / 2));

        // Card Elevation Shadow
        ctx.shadowColor = "rgba(0, 0, 0, 0.75)";
        ctx.shadowBlur = 48;
        ctx.shadowOffsetY = 20;
        ctx.fillStyle = "#0A0A0E";
        ctx.beginPath();
        ctx.roundRect(frameX, frameY, frameW, frameH, 44);
        ctx.fill();
        ctx.shadowColor = "transparent";

        // Clip video to sleek rounded-corner frame
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(frameX, frameY, frameW, frameH, 44);
        ctx.clip();

        // Draw cropped A-roll video inside framed card
        const vw = videoEl.videoWidth;
        const vh = videoEl.videoHeight;
        const scale = Math.max(frameW / vw, frameH / vh) * 1.05;
        const dw = vw * scale;
        const dh = vh * scale;
        const dx = frameX + (frameW - dw) / 2;
        const dy = frameY + (frameH - dh) / 2;
        ctx.drawImage(videoEl, dx, dy, dw, dh);

        // Subtle bottom gradient inside video frame
        const innerGrad = ctx.createLinearGradient(0, frameY + frameH - 120, 0, frameY + frameH);
        innerGrad.addColorStop(0, "rgba(0,0,0,0)");
        innerGrad.addColorStop(1, "rgba(0,0,0,0.65)");
        ctx.fillStyle = innerGrad;
        ctx.fillRect(frameX, frameY + frameH - 120, frameW, 120);

        ctx.restore();

        // Crisp Outer Border
        ctx.lineWidth = 5;
        ctx.strokeStyle = palette.accent;
        ctx.beginPath();
        ctx.roundRect(frameX, frameY, frameW, frameH, 44);
        ctx.stroke();

        // Speaker Card Badge
        const sBadgeW = 210;
        const sBadgeH = 38;
        const sBadgeX = frameX + 28;
        const sBadgeY = frameY + 24;
        ctx.fillStyle = "rgba(10, 12, 18, 0.88)";
        ctx.beginPath();
        ctx.roundRect(sBadgeX, sBadgeY, sBadgeW, sBadgeH, 19);
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
        ctx.stroke();

        ctx.fillStyle = "#10B981";
        ctx.beginPath();
        ctx.arc(sBadgeX + 20, sBadgeY + sBadgeH / 2, 5, 0, Math.PI * 2);
        ctx.fill();

        ctx.font = "800 17px 'JetBrains Mono', monospace";
        ctx.fillStyle = "#FFFFFF";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText("SPEAKER A-ROLL", sBadgeX + 34, sBadgeY + sBadgeH / 2 + 1);

        ctx.restore();
      }
    }

    // Bottom gradient so the continuous lower-third captions stay crisp
    const cutGrad = ctx.createLinearGradient(0, H - 400, 0, H);
    cutGrad.addColorStop(0, "rgba(15, 15, 20, 0)");
    cutGrad.addColorStop(1, "rgba(15, 15, 20, 0.58)");
    ctx.fillStyle = cutGrad;
    ctx.fillRect(0, H - 400, W, 400);
  }

  // Composite Hydrogen TSX MasterReel overlay layer right below Captions (z-20)
  if (options.overlayDrawable) {
    try {
      ctx.drawImage(options.overlayDrawable, 0, 0, W, H);
    } catch {}
  }

  // =========================================================================
  // LAYER 4: MULTI-STYLE VIRAL & CINEMATIC CAPTIONS
  // =========================================================================
  if (currentChunk.length > 0 && !options.hideCaptions && !isHidden("captions") && !isHidden("cc")) {
    ctx.save();
    const styleId = options.captionStyleId || "hormozi";
    const sizeScale = options.captionSizeScale || 1.0;

    // Shiftable CC title positions: direct percentage from mouse drag OR discrete presets
    let pillY = 1625;
    if (typeof options.captionYPercent === "number") {
      pillY = Math.round((options.captionYPercent / 100) * 1920);
    } else {
      if (options.captionPosition === "top") {
        pillY = 280;
      } else if (options.captionPosition === "center") {
        pillY = 960;
      }
    }
    if (typeof options.captionYOffset === "number") {
      pillY += options.captionYOffset;
    }
    pillY = Math.max(120, Math.min(1800, pillY));

    if (styleId === "beast") {
      // Beast: 1 giant word at a time, bouncy pop, thick outline, 3D shadow
      const curWord = activeWord ? activeWord.word.toUpperCase().replace(/[.,!?;:]+$/g, "") : "";
      if (curWord) {
        const fs = Math.round(96 * sizeScale);
        ctx.font = `900 ${fs}px 'Luckiest Guy', Impact, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";

        // Hard black 3D shadow
        ctx.fillStyle = "#000000";
        ctx.fillText(curWord, W / 2 + 6, pillY + 8);

        // Thick outline
        ctx.lineWidth = Math.round(16 * sizeScale);
        ctx.strokeStyle = "#000000";
        ctx.strokeText(curWord, W / 2, pillY);

        // Vibrant pop fill
        ctx.fillStyle = "#FFE600";
        ctx.fillText(curWord, W / 2, pillY);
      }
    } else if (styleId === "cinzel") {
      // Cinzel: Cinematic capitals, wide tracking, ivory and gold
      const fs = Math.round(44 * sizeScale);
      ctx.font = `700 ${fs}px 'Cinzel', Georgia, serif`;
      ctx.textBaseline = "middle";
      const wordGap = 24 * sizeScale;
      const measured = currentChunk.map((w) => {
        const text = w.word.toUpperCase().replace(/[.,!?;:]+$/g, "");
        const tw = ctx.measureText(text).width;
        const isCurrent = activeWord !== null && w.word === activeWord.word;
        return { text, tw, isCurrent };
      });
      const totalW = measured.reduce((acc, m) => acc + m.tw, 0) + (measured.length - 1) * wordGap;
      let curX = (W - totalW) / 2;
      measured.forEach((m) => {
        ctx.shadowColor = "rgba(0,0,0,0.85)";
        ctx.shadowBlur = 12;
        ctx.fillStyle = m.isCurrent ? "#F5D58A" : "#F3E9D2";
        ctx.fillText(m.text, curX, pillY);
        curX += m.tw + wordGap;
      });
    } else if (styleId === "editorial") {
      // Editorial: Bodoni Moda italic, elegant magazine headline
      const fs = Math.round(52 * sizeScale);
      ctx.font = `italic 500 ${fs}px 'Bodoni Moda', Georgia, serif`;
      ctx.textBaseline = "middle";
      const wordGap = 16 * sizeScale;
      const measured = currentChunk.map((w) => {
        const text = w.word;
        const tw = ctx.measureText(text).width;
        const isCurrent = activeWord !== null && w.word === activeWord.word;
        return { text, tw, isCurrent };
      });
      const totalW = measured.reduce((acc, m) => acc + m.tw, 0) + (measured.length - 1) * wordGap;
      let curX = (W - totalW) / 2;
      measured.forEach((m) => {
        ctx.shadowColor = "rgba(0,0,0,0.85)";
        ctx.shadowBlur = 14;
        ctx.fillStyle = "#FFFFFF";
        ctx.fillText(m.text, curX, pillY);
        curX += m.tw + wordGap;
      });
    } else if (styleId === "neon") {
      // Neon: Tall Bebas Neue caps with cyan/violet glowing shadow
      const fs = Math.round(68 * sizeScale);
      ctx.font = `400 ${fs}px 'Bebas Neue', Impact, sans-serif`;
      ctx.textBaseline = "middle";
      const wordGap = 20 * sizeScale;
      const measured = currentChunk.map((w) => {
        const text = w.word.toUpperCase().replace(/[.,!?;:]+$/g, "");
        const tw = ctx.measureText(text).width;
        const isCurrent = activeWord !== null && w.word === activeWord.word;
        return { text, tw, isCurrent };
      });
      const totalW = measured.reduce((acc, m) => acc + m.tw, 0) + (measured.length - 1) * wordGap;
      let curX = (W - totalW) / 2;
      measured.forEach((m) => {
        if (m.isCurrent) {
          ctx.shadowColor = "#00F0FF";
          ctx.shadowBlur = 28;
          ctx.fillStyle = "#FFFFFF";
        } else {
          ctx.shadowColor = "rgba(0,0,0,0.8)";
          ctx.shadowBlur = 8;
          ctx.fillStyle = "rgba(255,255,255,0.45)";
        }
        ctx.fillText(m.text, curX, pillY);
        curX += m.tw + wordGap;
      });
    } else if (styleId === "pinterest") {
      // Pinterest: DM Serif Display, editorial grace
      const fs = Math.round(52 * sizeScale);
      const wordGap = 16 * sizeScale;
      ctx.textBaseline = "middle";
      let emphIdx = -1;
      let bestLen = 3;
      currentChunk.forEach((w, idx) => {
        const l = w.word.replace(/[^a-zA-Z']/g, "").length;
        if (l > bestLen) {
          bestLen = l;
          emphIdx = idx;
        }
      });
      const measured = currentChunk.map((w, idx) => {
        const text = w.word;
        const isItalic = idx === emphIdx;
        ctx.font = `${isItalic ? "italic " : ""}400 ${fs}px 'DM Serif Display', Georgia, serif`;
        const tw = ctx.measureText(text).width;
        const isCurrent = activeWord !== null && w.word === activeWord.word;
        return { text, tw, isCurrent, isItalic };
      });
      const totalW = measured.reduce((acc, m) => acc + m.tw, 0) + Math.max(0, measured.length - 1) * wordGap;
      let curX = (W - totalW) / 2;
      measured.forEach((m) => {
        ctx.font = `${m.isItalic ? "italic " : ""}400 ${fs}px 'DM Serif Display', Georgia, serif`;
        ctx.shadowColor = "rgba(0,0,0,0.9)";
        ctx.shadowBlur = 12;
        ctx.lineWidth = Math.round(4 * sizeScale);
        ctx.strokeStyle = "rgba(0,0,0,0.85)";
        ctx.strokeText(m.text, curX, pillY);
        ctx.fillStyle = m.isItalic ? "#E6C687" : "#FFF9F0";
        ctx.fillText(m.text, curX, pillY);
        curX += m.tw + wordGap;
      });
    } else if (styleId === "trailer") {
      // Trailer: Impact Block Caps
      const fs = Math.round(64 * sizeScale);
      ctx.font = `900 ${fs}px 'Anton', Impact, sans-serif`;
      ctx.textBaseline = "middle";
      const wordGap = 22 * sizeScale;
      const measured = currentChunk.map((w) => {
        const text = w.word.toUpperCase().replace(/[.,!?;:]+$/g, "");
        const tw = ctx.measureText(text).width;
        const isCurrent = activeWord !== null && w.word === activeWord.word;
        return { text, tw, isCurrent };
      });
      const totalW = measured.reduce((acc, m) => acc + m.tw, 0) + Math.max(0, measured.length - 1) * wordGap;
      let curX = (W - totalW) / 2;
      measured.forEach((m) => {
        ctx.shadowColor = m.isCurrent ? "#FF2D20" : "rgba(0,0,0,0.9)";
        ctx.shadowBlur = m.isCurrent ? 16 : 12;
        ctx.lineWidth = Math.round(6 * sizeScale);
        ctx.strokeStyle = "#000000";
        ctx.strokeText(m.text, curX, pillY);
        ctx.fillStyle = m.isCurrent ? "#FF2D20" : "#F4F4F4";
        ctx.fillText(m.text, curX, pillY);
        curX += m.tw + wordGap;
      });
    } else if (styleId === "clean") {
      // Clean: Modern Inter subtitles
      const fs = Math.round(46 * sizeScale);
      ctx.font = `700 ${fs}px 'Inter', 'Plus Jakarta Sans', sans-serif`;
      ctx.textBaseline = "middle";
      const wordGap = 15 * sizeScale;
      const measured = currentChunk.map((w) => {
        const text = w.word;
        const tw = ctx.measureText(text).width;
        const isCurrent = activeWord !== null && w.word === activeWord.word;
        return { text, tw, isCurrent };
      });
      const totalW = measured.reduce((acc, m) => acc + m.tw, 0) + Math.max(0, measured.length - 1) * wordGap;
      let curX = (W - totalW) / 2;
      measured.forEach((m) => {
        ctx.shadowColor = "rgba(0,0,0,0.9)";
        ctx.shadowBlur = 10;
        ctx.lineWidth = Math.round(4 * sizeScale);
        ctx.strokeStyle = "rgba(0,0,0,0.85)";
        ctx.strokeText(m.text, curX, pillY);
        ctx.fillStyle = m.isCurrent ? "#FFFFFF" : "rgba(255,255,255,0.78)";
        ctx.fillText(m.text, curX, pillY);
        curX += m.tw + wordGap;
      });
    } else if (styleId === "whisper") {
      // Whisper: Jost light wide tracking
      const fs = Math.round(40 * sizeScale);
      ctx.font = `400 ${fs}px 'Jost', 'Inter', sans-serif`;
      ctx.textBaseline = "middle";
      const wordGap = 24 * sizeScale;
      const measured = currentChunk.map((w) => {
        const text = w.word.toUpperCase().replace(/[.,!?;:]+$/g, "");
        const tw = ctx.measureText(text).width;
        const isCurrent = activeWord !== null && w.word === activeWord.word;
        return { text, tw, isCurrent };
      });
      const totalW = measured.reduce((acc, m) => acc + m.tw, 0) + Math.max(0, measured.length - 1) * wordGap;
      let curX = (W - totalW) / 2;
      measured.forEach((m) => {
        ctx.shadowColor = "rgba(0,0,0,0.9)";
        ctx.shadowBlur = 12;
        ctx.fillStyle = m.isCurrent ? "#FFFFFF" : "rgba(255,255,255,0.65)";
        ctx.fillText(m.text, curX, pillY);
        curX += m.tw + wordGap;
      });
    } else if (styleId === "hormozi") {
      // Hormozi: Bold Montserrat 900 with thick black outline & yellow/green active word pop
      const fs = Math.round(56 * sizeScale);
      ctx.font = `900 ${fs}px 'Montserrat', 'Plus Jakarta Sans', sans-serif`;
      ctx.textBaseline = "middle";
      const wordGap = 18 * sizeScale;
      const measured = currentChunk.map((w) => {
        const text = w.word.toUpperCase().replace(/[.,!?;:]+$/g, "");
        const tw = ctx.measureText(text).width;
        const isCurrent = activeWord !== null && w.word === activeWord.word;
        return { text, tw, isCurrent };
      });
      const totalW = measured.reduce((acc, m) => acc + m.tw, 0) + Math.max(0, measured.length - 1) * wordGap;
      let curX = (W - totalW) / 2;
      measured.forEach((m, idx) => {
        ctx.save();
        const cx = curX + m.tw / 2;
        if (m.isCurrent) {
          ctx.translate(cx, pillY);
          ctx.scale(1.12, 1.12);
          ctx.translate(-cx, -pillY);
        }
        ctx.shadowColor = "rgba(0,0,0,0.95)";
        ctx.shadowBlur = 14;
        ctx.shadowOffsetY = 4;
        ctx.lineWidth = Math.round(10 * sizeScale);
        ctx.lineJoin = "round";
        ctx.strokeStyle = "#000000";
        ctx.strokeText(m.text, curX, pillY);
        ctx.fillStyle = m.isCurrent ? (idx % 2 === 1 ? "#00FF66" : "#FFE814") : "#FFFFFF";
        ctx.fillText(m.text, curX, pillY);
        ctx.restore();
        curX += m.tw + wordGap;
      });
    } else {
      // Pill: Frosted Pill Kinetic Pop
      const fs = Math.round(48 * sizeScale);
      ctx.font = `900 ${fs}px 'Montserrat', 'Plus Jakarta Sans', sans-serif`;
      ctx.textBaseline = "middle";
      const wordGap = 18 * sizeScale;
      const wordPadX = 18 * sizeScale;
      const pillPadX = 32 * sizeScale;
      const pillH = Math.round(92 * sizeScale);

      const measured = currentChunk.map((w) => {
        const upper = w.word.toUpperCase().replace(/[.,!?;:]+$/g, "");
        const tw = ctx.measureText(upper).width;
        const isCurrent = activeWord !== null && w.word === activeWord.word;
        return { upper, tw, boxW: tw + wordPadX * 2, isCurrent };
      });

      const totalWordsW = measured.reduce((acc, m) => acc + m.boxW, 0) + Math.max(0, measured.length - 1) * wordGap;
      const pillW = Math.min(1000, totalWordsW + pillPadX * 2);
      const pillX = (W - pillW) / 2;
      const drawY = pillY - pillH / 2;

      // Outer pill capsule
      ctx.shadowColor = "rgba(0, 0, 0, 0.7)";
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 8;
      ctx.fillStyle = "rgba(10, 11, 16, 0.88)";
      ctx.beginPath();
      ctx.roundRect(pillX, drawY, pillW, pillH, 40);
      ctx.fill();

      ctx.shadowColor = "transparent";
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
      ctx.stroke();

      let cursorX = (W - totalWordsW) / 2;
      const centerY = drawY + pillH / 2;

      measured.forEach((m) => {
        if (m.isCurrent) {
          const wBoxH = Math.round(64 * sizeScale);
          const wBoxY = centerY - wBoxH / 2;
          ctx.save();
          ctx.shadowColor = palette.highlight + "90";
          ctx.shadowBlur = 18;
          ctx.fillStyle = palette.highlight || "#FFE600";
          ctx.beginPath();
          ctx.roundRect(cursorX, wBoxY, m.boxW, wBoxH, 20);
          ctx.fill();
          ctx.restore();

          ctx.fillStyle = "#111111";
          ctx.textAlign = "center";
          ctx.fillText(m.upper, cursorX + m.boxW / 2, centerY + 2);
        } else {
          ctx.fillStyle = "rgba(255, 255, 255, 0.96)";
          ctx.textAlign = "center";
          ctx.fillText(m.upper, cursorX + m.boxW / 2, centerY + 2);
        }
        cursorX += m.boxW + wordGap;
      });
    }

    ctx.restore();
  }

  ctx.restore();
}

/**
 * Preloads B-roll images and connected Personal Gallery videos referenced by `scenes`
 * so the 2D canvas compositor can draw them synchronously.
 */
