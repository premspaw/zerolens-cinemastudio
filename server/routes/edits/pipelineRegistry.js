// ─────────────────────────────────────────────────────────────────────────────
// EDITS PIPELINE REGISTRY — the single map of "template → its own files".
//
// RULE: when a template is selected, ONLY its pipeline files should need to
// be opened/changed. Each entry lists the exact files that implement that
// template, file-by-file, in workflow order. No file may exceed ~600 lines;
// when one grows past that, split it before adding more (EDITS_ARCHITECTURE.md).
//
// `status`: 'extracted' = lives in its own files · 'in-monolith' = still a
// section inside editsPipelineA.js / editsRoutes.js, with the target home
// listed for the phased extraction (see EDITS_ARCHITECTURE.md §Phases).
// ─────────────────────────────────────────────────────────────────────────────

import { getTemplateManifest } from './templates/templateManifests.js';

export const EDITS_PIPELINES = {
  clay3d: {
    label: 'Clay 3D',
    kind: 'spark-code', // Wonder storyboard → Spark TSX → preview/MP4
    files: [
      'server/routes/edits/templates/clay3d/clayHeroes.js', // per-beat hero identity
      'server/routes/edits/templates/clay3d/clayGate.js', // quality gate
      'server/routes/edits/templates/clay3d/clayFallback.js', // deterministic clay stage engine
      'server/routes/clayPipelineRenderer.js', // palette, reel.html, MP4 render, geometry/contrast QA
      '.agents/skills/clay-reel-director/references/template.html', // 8-layer clay stage template
      'src/features/ZeroEdits/components/clay-kit.tsx', // ClayDefs/Text/Pill/Counter/Wave/Shadow kit
    ],
    monolithSections: [],
    status: 'extracted',
  },

  paperCut: {
    label: 'Paper Cut Diorama',
    kind: 'spark-code',
    skill: '.agents/skills/paper-cut-shadowbox/SKILL.md',
    files: [
      'server/routes/edits/spark/templateDefinitions.js',
      'server/routes/edits/spark/templateFallback.js',
      'server/routes/edits/spark/wonderPrompts.js',
      'server/routes/edits/spark/wonderStoryboard.js',
      'server/routes/edits/spark/sparkPrompts.js',
      'server/routes/edits/spark/sparkCodeContract.js',
      'server/routes/edits/spark/pipelineQA.js',
    ],
    status: 'extracted',
  },

  paperCard: {
    label: 'Paper Card Editorial',
    kind: 'spark-code',
    skill: '.agents/skills/universal-reel-skill/SKILL.md',
    files: [
      'server/routes/edits/spark/templateDefinitions.js',
      'server/routes/edits/spark/templateFallback.js',
      'server/routes/edits/spark/wonderPrompts.js',
      'server/routes/edits/spark/wonderStoryboard.js',
      'server/routes/edits/spark/sparkPrompts.js',
      'server/routes/edits/spark/sparkCodeContract.js',
      'server/routes/edits/spark/pipelineQA.js',
    ],
    status: 'extracted',
  },

  anime: {
    label: 'Anime Blitz',
    kind: 'spark-code',
    skill: '.agents/skills/anime-blitz-director/SKILL.md',
    files: [
      'server/routes/edits/spark/templateDefinitions.js',
      'server/routes/edits/spark/templateFallback.js',
      'server/routes/edits/spark/wonderPrompts.js',
      'server/routes/edits/spark/wonderStoryboard.js',
      'server/routes/edits/spark/sparkPrompts.js',
      'server/routes/edits/spark/sparkCodeContract.js',
      'server/routes/edits/spark/pipelineQA.js',
    ],
    status: 'extracted',
  },

  blackNeon: {
    label: 'Black Neon Cyber',
    kind: 'spark-code',
    skill: '.agents/skills/zerolens-motion-as-code/SKILL.md',
    files: [
      'server/routes/edits/spark/templateDefinitions.js',
      'server/routes/edits/spark/templateFallback.js',
      'server/routes/edits/spark/wonderPrompts.js',
      'server/routes/edits/spark/wonderStoryboard.js',
      'server/routes/edits/spark/sparkPrompts.js',
      'server/routes/edits/spark/sparkCodeContract.js',
      'server/routes/edits/spark/pipelineQA.js',
    ],
    status: 'extracted',
  },

  minimal: {
    label: 'Minimal Monochrome',
    kind: 'spark-code',
    files: [
      'server/routes/edits/spark/templateDefinitions.js',
      'server/routes/edits/spark/templateFallback.js',
      'server/routes/edits/spark/wonderPrompts.js',
      'server/routes/edits/spark/wonderStoryboard.js',
      'server/routes/edits/spark/sparkPrompts.js',
      'server/routes/edits/spark/sparkCodeContract.js',
      'server/routes/edits/spark/pipelineQA.js',
    ],
    status: 'extracted',
  },

  cutout: {
    label: 'Neo-Brutalist Cutout',
    kind: 'spark-code',
    skill: '.agents/skills/kinetic-typography-pop/SKILL.md',
    files: [
      'server/routes/edits/spark/templateDefinitions.js',
      'server/routes/edits/spark/templateFallback.js',
      'server/routes/edits/spark/wonderPrompts.js',
      'server/routes/edits/spark/wonderStoryboard.js',
      'server/routes/edits/spark/sparkPrompts.js',
      'server/routes/edits/spark/sparkCodeContract.js',
      'server/routes/edits/spark/pipelineQA.js',
    ],
    status: 'extracted',
  },

  glass: {
    label: 'VisionOS Spatial Glass',
    kind: 'spark-code',
    files: [
      'server/routes/edits/spark/templateDefinitions.js',
      'server/routes/edits/spark/templateFallback.js',
      'server/routes/edits/spark/wonderPrompts.js',
      'server/routes/edits/spark/wonderStoryboard.js',
      'server/routes/edits/spark/sparkPrompts.js',
      'server/routes/edits/spark/sparkCodeContract.js',
      'server/routes/edits/spark/pipelineQA.js',
    ],
    status: 'extracted',
  },

  fable_cutout_story: {
    label: 'Fable Cutout Story',
    kind: 'spark-code',
    skill: '.agents/skills/paper-cut-shadowbox/SKILL.md',
    files: [
      'server/routes/edits/spark/templateDefinitions.js',
      'server/routes/edits/spark/templateFallback.js',
      'server/routes/edits/spark/wonderPrompts.js',
      'server/routes/edits/spark/wonderStoryboard.js',
      'server/routes/edits/spark/hydrogenPrompts.js',
      'server/routes/edits/spark/sparkCodeContract.js',
      'server/routes/edits/spark/pipelineQA.js',
    ],
    status: 'extracted',
  },

  stickman: {
    label: 'Stickman DEMIC',
    kind: 'spark-code',
    skill: '.agents/skills/demic-stick-figure-animation/SKILL.md',
    files: [
      'server/routes/edits/templates/stickman/stickmanFallback.js',
      'server/routes/edits/spark/templateDefinitions.js',
      'server/routes/edits/spark/templateFallback.js',
      'server/routes/edits/spark/wonderPrompts.js',
      'server/routes/edits/spark/wonderStoryboard.js',
      'server/routes/edits/spark/sparkPrompts.js',
      'server/routes/edits/spark/sparkCodeContract.js',
      'server/routes/edits/spark/pipelineQA.js',
    ],
    status: 'extracted',
  },

  imageStory: {
    label: 'Image Storyteller',
    kind: 'image-story', // director → per-scene images → FFmpeg MP4
    endpoint: 'POST /api/audio-story',
    files: [
      'server/routes/edits/storyteller/storytellerPrompts.js', // v1 director prompt (extracted)
      'server/routes/edits/storyteller/storytellerRender.js', // FFmpeg render
      'server/routes/edits/shared/imageEngine.js', // Nano Banana image generator
    ],
    monolithSections: [
      'editsPipelineA.js §8 handleAudioStory / handleAudioStoryMedia → target: storyteller/storytellerPipeline.js',
    ],
    status: 'partially-extracted',
  },

  imageStory2: {
    label: 'Image Storyteller 2',
    kind: 'image-story',
    endpoint: 'POST /api/audio-story (pipeline=imageStory2) · alias POST /api/audio-story-2',
    files: [
      'server/routes/edits/storyteller/storytellerPrompts.js', // Universal master prompt + pinned Nano Banana 2 Lite model
      'server/routes/edits/storyteller/storytellerTiming.js', // story-driven timing + frame prompt builder
      'server/routes/edits/storyteller/storytellerCamera.js', // camera_animation → zoompan mapping
      'server/routes/edits/storyteller/storytellerRender.js', // cinematicV2 render
      'server/routes/edits/shared/imageEngine.js', // Nano Banana 2 image generator
    ],
    monolithSections: [
      'editsPipelineA.js §8 handleAudioStory (isStory2 branch) → target: storyteller/storyteller2Pipeline.js',
    ],
    status: 'partially-extracted',
  },

  procedural: {
    label: 'Procedural',
    kind: 'spark-code',
    skill: '.agents/skills/procedural-generative-world/SKILL.md',
    files: [
      'src/features/ZeroEdits/lib/procedural-engine.ts',
      'server/routes/edits/spark/templateDefinitions.js',
      'server/routes/edits/spark/templateFallback.js',
    ],
    monolithSections: [
      'editsPipelineA.js §9 handleProceduralStory → target: templates/procedural/proceduralPipeline.js',
    ],
    status: 'partially-extracted',
  },

  sparkTemplates: {
    label: 'Paper Cut · Paper Card · Black Neon · Minimal · Cutout · Anime · Glass · Procedural',
    kind: 'spark-code',
    files: [
      'server/routes/edits/spark/templateDefinitions.js',
      'server/routes/edits/spark/aiDecide.js',
      'server/routes/edits/spark/deepResearch.js',
      'server/routes/edits/spark/wonderPrompts.js',
      'server/routes/edits/spark/wonderStoryboard.js',
      'server/routes/edits/spark/sparkPrompts.js',
      'server/routes/edits/spark/sparkCodeContract.js',
      'server/routes/edits/spark/pipelineQA.js',
      'server/routes/edits/spark/templateFallback.js',
    ],
    monolithSections: [
      'editsPipelineA.js handleGenerateStoryboard / handleGenerateSparkCode → target: spark/sparkPipeline.js',
    ],
    status: 'extracted',
  },

  autoEdit: {
    label: 'Auto Edit (upload → edit)',
    kind: 'auto-edit',
    files: [],
    monolithSections: [
      'editsRoutes.js auto-edit handlers → target: autoEdit/ (one file per stage: ingest, transcribe, direct, render)',
      'server/argon + hyperframes bridges → already separate services; keep behind autoEdit/ adapters',
    ],
    status: 'in-monolith',
  },
};

// Shared engines every pipeline may use (kept small and template-free):
//   shared/llm.js        — callUnifiedDirectorLLM + provider callers   (§2)
//   shared/imageEngine.js— generateSceneImageNanoBanana                (§2)
//   shared/media.js      — TTS, transcription, ffprobe, word timing    (§6)
//   shared/timeline.js   — timeline, cue sheet, captions, fact-check   (§4)
//   shared/tokenUsage.js — token usage tracking & estimation
//   shared/llmParsers.js — extractJsonObject, extractCodeBlock, etc.
export const EDITS_SHARED_TARGET = [
  'server/routes/edits/shared/llm.js',
  'server/routes/edits/shared/imageEngine.js',
  'server/routes/edits/shared/media.js',
  'server/routes/edits/shared/timeline.js',
  'server/routes/edits/shared/tokenUsage.js',
  'server/routes/edits/shared/llmParsers.js',
];

export function getEditsPipeline(format = '') {
  const key = String(format || '').trim();
  if (EDITS_PIPELINES[key]) return EDITS_PIPELINES[key];
  const manifest = getTemplateManifest(key);
  if (manifest) {
    return {
      label: manifest.label,
      kind: 'spark-code',
      skill: manifest.skill || undefined,
      files: manifest.files,
      status: 'extracted',
    };
  }
  return null;
}
