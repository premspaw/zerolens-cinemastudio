// server/pipeline-b/media/imageStoryOverlayGenerator.js
// Pipeline B "Image Story" overlay engine: keeps the exact Yapping talking-head rhythm,
// cuts, framing, and safe boxes, but replaces code animations with Nano Banana 2 Lite
// (gemini-3.1-flash-lite-image) illustrated story images & floating cutouts with 2.5D pop-up motion.

import fs from 'fs';
import path from 'path';
import { generateSceneImageNanoBanana } from '../../routes/edits/shared/imageEngine.js';
import { extractForegroundCutout } from '../../routes/edits/storyteller/cutoutHelper.js';
import { IMAGE_STORYTELLER_2_IMAGE_MODEL } from '../../routes/edits/storyteller/storytellerPrompts.js';

const MAX_IMAGE_STORY_BEATS = 8;

async function mapConcurrent(items, limit, fn) {
  const results = [];
  const executing = [];
  for (const item of items) {
    const p = Promise.resolve().then(() => fn(item));
    results.push(p);
    if (limit <= items.length) {
      const e = p.then(() => executing.splice(executing.indexOf(e), 1));
      executing.push(e);
      if (executing.length >= limit) await Promise.race(executing);
    }
  }
  return Promise.all(results);
}

function buildBeatImagePrompt(sc, storyContext, isFullScreen) {
  const spoken = String(sc.spokenDialogue || sc.headline || '').trim();
  const intent = String(sc.motionIntent || '').trim();
  const contextSnippet = String(storyContext || '').slice(0, 220).trim();

  if (isFullScreen) {
    return [
      `Editorial cinematic illustrated visual scene for a vertical 9:16 video cutaway.`,
      `Story context: "${contextSnippet || spoken}".`,
      `Specific beat concept: "${spoken}".`,
      intent ? `Visual direction: ${intent}.` : '',
      `Rich atmospheric lighting, expressive focal subject, cohesive storybook film art style, clean depth of field, strictly NO text, NO words, NO labels, NO watermarks.`,
    ]
      .filter(Boolean)
      .join(' ');
  }

  return [
    `Single clean iconic illustrated hero object or visual metaphor representing: "${spoken}".`,
    intent ? `Visual idea: ${intent}.` : '',
    `Centered crisp studio illustration on a clean uniform solid #00FF00 chroma green backdrop with zero cast shadow, bold clean silhouette, vibrant editorial polish, strictly NO text, NO letters, NO numbers, NO watermarks.`,
  ]
    .filter(Boolean)
    .join(' ');
}

function buildFullscreenImageSceneCode({ sceneNumber, imgSrc, dur, enterSec, exitSec, variantIdx }) {
  const safeSrc = JSON.stringify(imgSrc);
  const safeDur = Math.max(0.4, Number(dur) || 3.0);
  const safeEnter = Math.min(0.45, Math.max(0.18, Number(enterSec) || 0.28));
  const safeExit = Math.min(0.45, Math.max(0.18, Number(exitSec) || 0.26));
  const mode = variantIdx % 4; // 0: push_in, 1: pull_out, 2: pan_left, 3: pan_right

  return `function Scene${sceneNumber}({ t, p }) {
  const dur = ${safeDur.toFixed(3)};
  const enterT = Math.min(1, Math.max(0, t / ${safeEnter.toFixed(3)}));
  const exitT = Math.min(1, Math.max(0, (dur - t) / ${safeExit.toFixed(3)}));
  const easeOut = 1 - Math.pow(1 - enterT, 3);
  const opacity = Math.min(easeOut, exitT);
  const prog = Math.min(1, Math.max(0, p));
  const mode = ${mode};
  const scale = mode === 0 ? (1.03 + prog * 0.11) : mode === 1 ? (1.14 - prog * 0.10) : (1.09 + Math.sin(prog * Math.PI) * 0.03);
  const tx = mode === 2 ? (18 - prog * 36) : mode === 3 ? (-18 + prog * 36) : 0;
  const ty = (1 - easeOut) * 16 + Math.sin(t * 1.1) * 4;

  return (
    <div style={{ position: "relative", width: 1080, height: 1920, overflow: "hidden", backgroundColor: "#0A0B0E", opacity }}>
      <img
        src={${safeSrc}}
        crossOrigin="anonymous"
        alt=""
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          objectFit: "cover",
          transform: "translate3d(" + tx.toFixed(2) + "px, " + ty.toFixed(2) + "px, 0) scale(" + scale.toFixed(4) + ")",
          transformOrigin: "center center",
        }}
      />
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: "linear-gradient(180deg, rgba(10,11,14,0.18) 0%, rgba(10,11,14,0) 25%, rgba(10,11,14,0) 68%, rgba(10,11,14,0.52) 100%)",
          pointerEvents: "none",
        }}
      />
    </div>
  );
}`;
}

function buildLocalPopupImageSceneCode({ sceneNumber, imgSrc, box, dur, enterSec, exitSec, isCutout, variantIdx }) {
  const safeSrc = JSON.stringify(imgSrc);
  const safeDur = Math.max(0.4, Number(dur) || 2.8);
  const safeEnter = Math.min(0.45, Math.max(0.18, Number(enterSec) || 0.28));
  const safeExit = Math.min(0.45, Math.max(0.18, Number(exitSec) || 0.26));
  const w = Math.max(220, Math.round(Number(box?.width) || 440));
  const h = Math.max(180, Math.round(Number(box?.height) || 320));
  const tilt = variantIdx % 2 === 0 ? -1.8 : 1.8;

  if (isCutout) {
    return `function Scene${sceneNumber}({ t, p }) {
  const dur = ${safeDur.toFixed(3)};
  const enterT = Math.min(1, Math.max(0, t / ${safeEnter.toFixed(3)}));
  const exitT = Math.min(1, Math.max(0, (dur - t) / ${safeExit.toFixed(3)}));
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const spring = 1 + c3 * Math.pow(enterT - 1, 3) + c1 * Math.pow(enterT - 1, 2);
  const opacity = Math.min(Math.min(1, enterT * 1.4), exitT);
  const floatY = Math.sin(t * 2.4) * 6;
  const popY = (1 - spring) * 38;
  const scVal = (0.76 + 0.24 * spring) * (0.98 + Math.min(1, Math.max(0, p)) * 0.04);
  const rot = (${tilt}) * (1 - enterT * 0.4) + Math.sin(t * 1.8) * 1.2;

  return (
    <div style={{ position: "relative", width: ${w}, height: ${h}, display: "flex", alignItems: "center", justifyContent: "center", opacity }}>
      <img
        src={${safeSrc}}
        crossOrigin="anonymous"
        alt=""
        style={{
          maxWidth: "${Math.round(w * 0.94)}px",
          maxHeight: "${Math.round(h * 0.94)}px",
          width: "auto",
          height: "auto",
          objectFit: "contain",
          transform: "translate3d(0, " + (popY + floatY).toFixed(2) + "px, 0) scale(" + scVal.toFixed(4) + ") rotate(" + rot.toFixed(2) + "deg)",
          filter: "drop-shadow(0 18px 28px rgba(0,0,0,0.45))",
        }}
      />
    </div>
  );
}`;
  }

  return `function Scene${sceneNumber}({ t, p }) {
  const dur = ${safeDur.toFixed(3)};
  const enterT = Math.min(1, Math.max(0, t / ${safeEnter.toFixed(3)}));
  const exitT = Math.min(1, Math.max(0, (dur - t) / ${safeExit.toFixed(3)}));
  const easeOut = 1 - Math.pow(1 - enterT, 3);
  const opacity = Math.min(easeOut, exitT);
  const popY = (1 - easeOut) * 32 + Math.sin(t * 2.1) * 4;
  const cardScale = 0.84 + 0.16 * easeOut;
  const imgScale = 1.04 + Math.min(1, Math.max(0, p)) * 0.08;
  const rot = (${tilt}) + Math.sin(t * 1.5) * 0.8;

  return (
    <div style={{ position: "relative", width: ${w}, height: ${h}, display: "flex", alignItems: "center", justifyContent: "center", opacity }}>
      <div
        style={{
          width: ${Math.round(w * 0.92)},
          height: ${Math.round(h * 0.92)},
          borderRadius: 26,
          overflow: "hidden",
          border: "3px solid rgba(255,255,255,0.88)",
          boxShadow: "0 22px 48px rgba(0,0,0,0.48), 0 4px 12px rgba(0,0,0,0.28)",
          backgroundColor: "#14161D",
          transform: "translate3d(0, " + popY.toFixed(2) + "px, 0) scale(" + cardScale.toFixed(4) + ") rotate(" + rot.toFixed(2) + "deg)",
        }}
      >
        <img
          src={${safeSrc}}
          crossOrigin="anonymous"
          alt=""
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            transform: "scale(" + imgScale.toFixed(4) + ")",
          }}
        />
      </div>
    </div>
  );
}`;
}

/**
 * Generates Nano Banana 2 Lite (gemini-3.1-flash-lite-image) visual overlay components
 * for all animated beats in a Pipeline B "Image Story" talking-head edit.
 */
export async function generateImageStoryOverlayScenes({
  scenes = [],
  runId = '',
  storyContext = '',
  paceProfile = { enterSec: 0.28, exitSec: 0.26 },
  onLog = () => {},
}) {
  const generatedCodes = new Array(scenes.length).fill(null);

  // Leave Tier-1 clean-speaker beats unobstructed (exact Yapping breathing rhythm)
  const animatedBeats = [];
  scenes.forEach((sc, idx) => {
    if (sc.tier === 'tier1_rhythm' || sc.shouldAnimate === false || sc.placement === 'none') {
      generatedCodes[idx] = `function Scene${sc.scene}({ t, p }) { return null; }`;
    } else {
      animatedBeats.push({ sc, idx });
    }
  });

  if (animatedBeats.length === 0 || process.env.PIPELINE_B_OFFLINE_TEST === '1') {
    scenes.forEach((sc, idx) => {
      if (!generatedCodes[idx]) {
        generatedCodes[idx] = `function Scene${sc.scene}({ t, p }) { return null; }`;
      }
    });
    return generatedCodes;
  }

  // Prioritize fullscreen hero beats first, then spread across the reel up to MAX_IMAGE_STORY_BEATS
  const selectedBeats = animatedBeats.slice(0, MAX_IMAGE_STORY_BEATS);
  const skippedExtras = animatedBeats.slice(MAX_IMAGE_STORY_BEATS);
  skippedExtras.forEach(({ sc, idx }) => {
    sc.shouldAnimate = false;
    sc.placement = 'none';
    generatedCodes[idx] = `function Scene${sc.scene}({ t, p }) { return null; }`;
  });

  const safeRunId = runId || `pb-imgstory-${Date.now()}`;
  const runDir = path.join(process.cwd(), 'workspace', 'pipeline-b', 'runs', safeRunId);
  const imgOutDir = path.join(runDir, 'image-story');
  try { fs.mkdirSync(imgOutDir, { recursive: true }); } catch {}

  let storage = null;
  try {
    storage = await import('../../services/storageService.js');
  } catch {}

  onLog('IMAGE_STORY_OVERLAY_DISPATCHED', {
    count: selectedBeats.length,
    model: IMAGE_STORYTELLER_2_IMAGE_MODEL,
  });

  // Generate anchor image first for cohesive visual art style across all beats
  let styleAnchorDataUri = null;
  const renderOneBeat = async ({ sc, idx }, orderIdx) => {
    const dur = Math.max(0.4, (Number(sc.end) || 0) - (Number(sc.start) || 0));
    const isFullScreen = sc.local === false || sc.placement === 'fullscreen' || sc.safeBox?.zone === 'fullscreen';
    const prompt = buildBeatImagePrompt(sc, storyContext, isFullScreen);

    try {
      const gen = await generateSceneImageNanoBanana({
        prompt,
        runId: safeRunId,
        assetId: `pb_img_${sc.scene}`,
        referenceImageDataUri: isFullScreen ? styleAnchorDataUri : null,
        aspectRatio: isFullScreen ? '9:16' : '1:1',
        imageModel: IMAGE_STORYTELLER_2_IMAGE_MODEL,
      });

      if (!styleAnchorDataUri && isFullScreen && gen?.base64DataUri) {
        styleAnchorDataUri = gen.base64DataUri;
      }

      let finalFilePath = gen.filePath;
      let isCutout = false;
      let finalDataUri = gen.base64DataUri;

      // For local speaker-safe pop-ups, attempt transparent cutout extraction (layered-story-lite)
      if (!isFullScreen && gen?.filePath && fs.existsSync(gen.filePath)) {
        const cutoutPath = path.join(imgOutDir, `pb_img_${sc.scene}_cutout.png`);
        try {
          const cutRes = await extractForegroundCutout({
            inputPath: gen.filePath,
            outputPath: cutoutPath,
          });
          if (cutRes?.ok && fs.existsSync(cutoutPath) && fs.statSync(cutoutPath).size > 1024) {
            finalFilePath = cutoutPath;
            isCutout = true;
            finalDataUri = `data:image/png;base64,${fs.readFileSync(cutoutPath).toString('base64')}`;
          }
        } catch (cutErr) {
          onLog('IMAGE_STORY_CUTOUT_FALLBACK_CARD', { scene: sc.scene, reason: cutErr?.message });
        }
      }

      // Persist to R2 when available so browser preview & multi-instance exports load fast via CDN
      let imgSrc = finalDataUri;
      if (
        finalFilePath &&
        fs.existsSync(finalFilePath) &&
        storage?.isR2Configured?.() &&
        typeof storage?.uploadToR2 === 'function'
      ) {
        try {
          const r2Key = `pipeline-b/${safeRunId}/img_story_${sc.scene}${isCutout ? '_cutout' : ''}.png`;
          const cdnUrl = await storage.uploadToR2(fs.createReadStream(finalFilePath), r2Key, 'image/png');
          if (cdnUrl && /^https?:\/\//i.test(cdnUrl)) {
            imgSrc = cdnUrl;
          }
        } catch {}
      }

      sc.assetUrl = imgSrc;
      generatedCodes[idx] = isFullScreen
        ? buildFullscreenImageSceneCode({
            sceneNumber: sc.scene,
            imgSrc,
            dur,
            enterSec: paceProfile.enterSec,
            exitSec: paceProfile.exitSec,
            variantIdx: orderIdx,
          })
        : buildLocalPopupImageSceneCode({
            sceneNumber: sc.scene,
            imgSrc,
            box: sc.safeBox,
            dur,
            enterSec: paceProfile.enterSec,
            exitSec: paceProfile.exitSec,
            isCutout,
            variantIdx: orderIdx,
          });

      onLog('IMAGE_STORY_BEAT_READY', {
        scene: sc.scene,
        isFullScreen,
        isCutout,
        model: gen.modelUsed,
      });
    } catch (err) {
      sc.skipped = true;
      sc.shouldAnimate = false;
      onLog('IMAGE_STORY_BEAT_FAILED', { scene: sc.scene, error: err?.message });
      generatedCodes[idx] = `function Scene${sc.scene}({ t, p }) { return null; }`;
    }
  };

  // Run first beat to lock style anchor, then run remaining beats in parallel (concurrency 3)
  await renderOneBeat(selectedBeats[0], 0);
  if (selectedBeats.length > 1) {
    await mapConcurrent(
      selectedBeats.slice(1).map((item, i) => ({ item, orderIdx: i + 1 })),
      3,
      ({ item, orderIdx }) => renderOneBeat(item, orderIdx)
    );
  }

  scenes.forEach((sc, idx) => {
    if (!generatedCodes[idx]) {
      generatedCodes[idx] = `function Scene${sc.scene}({ t, p }) { return null; }`;
    }
  });

  return generatedCodes;
}
