// ─────────────────────────────────────────────────────────────────────────────
// Image Storyteller 2 — story-driven timing + per-frame image prompt builder.
// Pure functions (no I/O), unit-tested via tests/pipelineA.test.mjs through
// the re-exports in editsPipelineA.js.
// ─────────────────────────────────────────────────────────────────────────────

// Story-driven timing: trust the director's start/end seconds (scaled to the
// real measured duration); fall back to voiceover word-count weights. Never
// an equal split. Result is always exactly `count` contiguous scenes with
// first start = 0 and last end = finalDuration.
export function normalizeStory2Timing(rawScenes = [], finalDuration = 15, count = 5) {
  const scenes = Array.from({ length: count }).map((_, i) => rawScenes[i] || {});
  const total = Math.max(1, Number(finalDuration) || 15);
  const starts = scenes.map((s) => Number(s.start_seconds ?? s.start));
  const ends = scenes.map((s) => Number(s.end_seconds ?? s.end));
  const directorValid =
    starts.every((v) => Number.isFinite(v)) &&
    ends.every((v, i) => Number.isFinite(v) && v > starts[i]) &&
    Math.abs(starts[0]) < 0.51 &&
    ends[count - 1] > total * 0.5;
  let boundaries;
  if (directorValid) {
    const scale = total / ends[count - 1];
    boundaries = [0, ...ends.slice(0, -1).map((e) => +(e * scale).toFixed(2)), total];
  } else {
    const weights = scenes.map((s) => {
      const words = String(s.voiceover_segment || s.spokenText || s.voiceover || '')
        .trim()
        .split(/\s+/)
        .filter(Boolean).length;
      return Math.max(3, words || 6);
    });
    const wSum = weights.reduce((a, b) => a + b, 0) || 1;
    let acc = 0;
    boundaries = [0];
    for (let i = 0; i < count - 1; i++) {
      acc += (weights[i] / wSum) * total;
      boundaries.push(+acc.toFixed(2));
    }
    boundaries.push(total);
  }
  // Enforce strictly increasing boundaries with a sane minimum scene length,
  // always leaving room for the scenes that still follow.
  for (let i = 1; i < boundaries.length; i++) {
    const maxStart = total - (boundaries.length - 1 - i) * 0.4;
    if (boundaries[i] <= boundaries[i - 1] + 0.4) boundaries[i] = +(boundaries[i - 1] + 0.4).toFixed(2);
    if (boundaries[i] > maxStart) boundaries[i] = +maxStart.toFixed(2);
  }
  boundaries[boundaries.length - 1] = total;
  return scenes.map((s, i) => ({
    ...s,
    start: boundaries[i],
    end: boundaries[i + 1],
    duration: +(boundaries[i + 1] - boundaries[i]).toFixed(2),
  }));
}

// Per-frame image-generation instruction (Universal Storyteller spec §2):
// wraps the director's image_prompt with composition, art direction and
// character/world continuity locks plus the negative prompt.
export function buildImageStory2FramePrompt(scene = {}, bible = {}, aspectRatio = '9:16') {
  const comp = scene.composition || {};
  const compText = [
    comp.camera_angle && `camera: ${comp.camera_angle}`,
    comp.shot_type && `shot: ${comp.shot_type}`,
    comp.subject_position && `subject: ${comp.subject_position}`,
    comp.foreground && `foreground: ${comp.foreground}`,
    comp.midground && `midground: ${comp.midground}`,
    comp.background && `background: ${comp.background}`,
    comp.lighting && `lighting: ${comp.lighting}`,
    comp.colour_palette && `palette: ${comp.colour_palette}`,
  ]
    .filter(Boolean)
    .join('; ');
  return [
    'You are generating one frame for a professionally directed visual storytelling video.',
    'Create a single cinematic image that communicates the story moment below with a clear foreground, midground and background so it can be animated with 2.5D parallax and camera movement. No text, no words, no captions, no logos, no watermarks.',
    bible.artStylePromptLock && `ART STYLE LOCK (match exactly): ${bible.artStylePromptLock}`,
    (scene.characterAppearanceInScene || bible.protagonistIdentitySheet) &&
      `CHARACTER (preserve identity exactly): ${scene.characterAppearanceInScene || bible.protagonistIdentitySheet}`,
    bible.worldEnvironmentSheet && `WORLD: ${bible.worldEnvironmentSheet}`,
    scene.art_direction && `ART DIRECTION: ${scene.art_direction}`,
    compText && `COMPOSITION: ${compText}`,
    scene.image_prompt || scene.visualPrompt || '',
    scene.negative_prompt && `AVOID: ${scene.negative_prompt}`,
    `Aspect ratio ${aspectRatio}, mobile-readable, high detail.`,
  ]
    .filter(Boolean)
    .join('\n');
}
