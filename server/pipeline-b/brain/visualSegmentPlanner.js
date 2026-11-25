// server/pipeline-b/brain/visualSegmentPlanner.js — Editor-Pace Visual Segment & Direction Planner
// Converts Argon's EDL + scenes into thought-aligned visualSegments without mechanical chopping or modulo cycling.
// Strict ZeroLens Law: File must remain <= 600 lines.

import { inferVisualDirection } from '../media/motionStyleProfiles.js';

const FAST_ZOOM_CYCLE = [1.0, 1.18, 1.02, 1.22, 1.0, 1.16, 1.04, 1.20];
const NORMAL_ZOOM_CYCLE = [1.0, 1.14, 1.02, 1.16, 1.0, 1.12];
const SLOW_ZOOM_CYCLE = [1.0, 1.08, 1.0, 1.10];

/**
 * Builds visualSegments from manifest EDL + scenes while respecting editing pace
 * (`fast`, `normal`, `slow`), generating crisp zoom-in AND zoom-out cameraPacing,
 * and preserving full-screen animations intact.
 */
export function buildVisualSegmentsFromManifest({
  manifest,
  rawEdlList = [],
  resolvedEditWords = [],
  templateId = 'storyExplainer',
  cuttingPace = 'normal',
}) {
  const scenesList = Array.isArray(manifest?.scenes) ? manifest.scenes : [];
  const allSpokenText = resolvedEditWords.map((w) => w.word).join(' ') ||
    scenesList.map((s) => `${s.title || ''} ${s.subtitle || ''}`).join(' ');
  const visualDirection = inferVisualDirection({
    templateId,
    text: allSpokenText,
    existing: manifest?.visualDirection || null,
  });

  // Match each EDL segment to its true scene (by segIdx first, then exact idx — NEVER modulo wrap!)
  const findSceneForEdl = (edl, idx) => {
    const segId = edl.idx !== undefined ? edl.idx : idx;
    return scenesList.find((s) => s.segIdx === segId) || scenesList[idx] || {};
  };

  // Subdivide clean talking-head spans for dynamic camera zoom-in / zoom-out rhythm:
  // Fast: slice anything > 2.1s into snappy ~1.45s beats! Normal: > 4.8s into ~2.8s beats. Slow: unhurried.
  const maxCleanMonologueSpan = cuttingPace === 'fast' ? 2.1 : cuttingPace === 'slow' ? 999 : 4.8;
  const targetSlice = cuttingPace === 'fast' ? 1.45 : 2.8;
  const beatWindows = [];

  rawEdlList.forEach((edl, edlIdx) => {
    const start = Number(edl.editStart || 0);
    const end = Math.max(start + 0.2, Number(edl.editEnd || start + 3));
    const span = end - start;
    const sc = findSceneForEdl(edl, edlIdx);
    const isFullScreen =
      edl.layout === 'full_broll_cutaway' ||
      edl.layout === 'APPENDED_FULL_ANIMATION' ||
      edl.placement === 'fullscreen' ||
      sc.placement === 'fullscreen';
    const isHeroOrVisual =
      isFullScreen ||
      edl.tier === 'tier3_hero' ||
      sc.tier === 'tier3_hero' ||
      sc.shouldAnimate === true;

    if (!isHeroOrVisual && cuttingPace !== 'slow' && span > maxCleanMonologueSpan) {
      const subCount = Math.min(6, Math.max(2, Math.round(span / targetSlice)));
      const subDur = span / subCount;
      for (let k = 0; k < subCount; k++) {
        beatWindows.push({
          edl,
          sc: k === 0 ? sc : { ...sc, shouldAnimate: false, tier: 'tier1_rhythm', placement: 'none' },
          isSubPunch: k > 0,
          editStart: +(start + k * subDur).toFixed(2),
          editEnd: +(k === subCount - 1 ? end : start + (k + 1) * subDur).toFixed(2),
        });
      }
    } else {
      beatWindows.push({ edl, sc, isSubPunch: false, editStart: start, editEnd: end });
    }
  });

  const zoomCycle =
    cuttingPace === 'fast'
      ? FAST_ZOOM_CYCLE
      : cuttingPace === 'slow'
        ? SLOW_ZOOM_CYCLE
        : NORMAL_ZOOM_CYCLE;

  const visualSegments = beatWindows.map(({ edl, sc, isSubPunch, editStart, editEnd }, i) => {
    const segDur = Math.max(0.2, editEnd - editStart);
    const spokenWords = resolvedEditWords.filter((w) => w.start >= editStart - 0.05 && w.start < editEnd + 0.02);
    const explicitZoom = Number(edl.zoom);
    const isFullScreen =
      !isSubPunch &&
      (edl.layout === 'full_broll_cutaway' ||
        edl.layout === 'APPENDED_FULL_ANIMATION' ||
        edl.placement === 'fullscreen' ||
        sc.placement === 'fullscreen');

    // Alternate crisp zoom-in punches AND clean zoom-out resets so camera motion feels alive!
    const cycleZoom = zoomCycle[i % zoomCycle.length];
    const punchZoom = isFullScreen
      ? 1.0
      : cuttingPace === 'fast'
        ? cycleZoom
        : Number.isFinite(explicitZoom) && explicitZoom > 1.02 && i % 2 === 1
          ? Math.min(1.22, Math.max(1.0, explicitZoom))
          : cycleZoom;

    // Build intra-segment zoom-in / zoom-out keyframes so even animated speaker segments
    // get energetic zoom-in & zoom-out movement without cutting off the overlay!
    const cameraPacing = (() => {
      if (isFullScreen) return [{ time: 0, zoom: 1.0 }];
      if (cuttingPace === 'fast') {
        const isZoomedIn = punchZoom >= 1.12;
        const midZoom = isZoomedIn
          ? +Math.max(1.0, punchZoom - 0.14).toFixed(2) // crisp mid-beat zoom-out!
          : +Math.min(1.22, punchZoom + 0.16).toFixed(2); // crisp mid-beat zoom-in!
        const endZoom = isZoomedIn
          ? +Math.min(1.22, punchZoom + 0.04).toFixed(2)
          : 1.02;
        if (segDur >= 2.6) {
          return [
            { time: 0, zoom: +punchZoom.toFixed(2) },
            { time: +(segDur * 0.42).toFixed(2), zoom: midZoom },
            { time: +(segDur * 0.76).toFixed(2), zoom: endZoom },
          ];
        }
        if (segDur >= 1.5) {
          return [
            { time: 0, zoom: +punchZoom.toFixed(2) },
            { time: +(segDur * 0.52).toFixed(2), zoom: midZoom },
          ];
        }
        return [{ time: 0, zoom: +punchZoom.toFixed(2) }];
      }
      if (cuttingPace === 'normal' && segDur >= 2.4) {
        const nextZ = punchZoom >= 1.10
          ? +Math.max(1.0, punchZoom - 0.10).toFixed(2)
          : +Math.min(1.18, punchZoom + 0.12).toFixed(2);
        return [
          { time: 0, zoom: +punchZoom.toFixed(2) },
          { time: +(segDur * 0.55).toFixed(2), zoom: nextZ },
        ];
      }
      return [{ time: 0, zoom: +punchZoom.toFixed(2) }];
    })();

    const resolvedPlacement = isSubPunch
      ? 'none'
      : isFullScreen
        ? 'fullscreen'
        : sc.placement || edl.placement || (edl.layout === 'jump_cut_only' ? 'none' : undefined);

    const shouldAnimate = isSubPunch
      ? false
      : typeof sc.shouldAnimate === 'boolean'
        ? sc.shouldAnimate
        : resolvedPlacement !== 'none' && edl.layout !== 'jump_cut_only';

    const layoutType = isFullScreen
      ? 'broll_takeover'
      : edl.layout === 'TOP_BOTTOM_50'
        ? 'stacked_layout'
        : edl.layout === 'SIDE_BY_SIDE_50'
          ? 'split_screen'
          : 'fullscreen_speaker';

    return {
      id: `sc_${i}`,
      start: editStart,
      end: editEnd,
      spokenReference: spokenWords.length ? spokenWords.map((w) => w.word).join(' ') : (sc.subtitle || ''),
      words: spokenWords.map((w) => ({ word: w.word, start: w.start, end: w.end })),
      motionIntent: sc.motionIntent || edl.motionIntent || sc.visualIdea || '',
      layout: edl.layout,
      layoutType,
      isFullScreen,
      placement: resolvedPlacement,
      shouldAnimate,
      visualStyle: sc.visualStyle || visualDirection.designStyle,
      beatRole: sc.beatRole || edl.beatRole || undefined,
      tier: isSubPunch ? 'tier1_rhythm' : (sc.tier || edl.tier || undefined),
      headlineText: sc.title,
      template: sc.template,
      items: sc.items,
      accentColor: sc.accentColor || visualDirection.primaryAccent,
      cameraZoom: +punchZoom.toFixed(2),
      zoom: +punchZoom.toFixed(2),
      zoomScale: +punchZoom.toFixed(2),
      cameraPacing,
    };
  });

  return { visualSegments, visualDirection };
}

