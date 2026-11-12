const fs = require('fs');
const path = require('path');

const src = fs.readFileSync('src/features/ZeroEdits/stages/TalkingHeadExplainerStage.tsx', 'utf8').split('\n');

const baseDir = 'src/features/ZeroEdits/stages/talkinghead';
if (!fs.existsSync(baseDir)) fs.mkdirSync(baseDir, { recursive: true });
if (!fs.existsSync(path.join(baseDir, 'components'))) fs.mkdirSync(path.join(baseDir, 'components'), { recursive: true });
if (!fs.existsSync(path.join(baseDir, 'hooks'))) fs.mkdirSync(path.join(baseDir, 'hooks'), { recursive: true });

function sliceLines(start, end) {
  return src.slice(start - 1, end).join('\n');
}

// 1. Constants (lines 1 to 338)
const constantsContent = `${sliceLines(1, 338)}

export type { TalkingHeadExplainerStageProps };
`;
fs.writeFileSync(path.join(baseDir, 'talkingHeadConstants.tsx'), constantsContent);
console.log('Successfully written talkingHeadConstants.tsx');

// 2. Hook: useTalkingHeadStudio.tsx (lines 339 to 1118)
const hookBody = sliceLines(340, 1118);

// Collect all identifiers
const identifiers = new Set([
  'cleanVideoUrl', 'finalVideoUrl', 'propRunId', 'editPlan',
  'sparkCode', 'beats', 'topic', 'compact', 'previewCropRatio',
  'galleryClips', 'onExportMP4', 'onRecreateScene'
]);

for (const m of hookBody.matchAll(/const\s+\[\s*([a-zA-Z0-9_]+)\s*,\s*([a-zA-Z0-9_]+)\s*\]/g)) {
  identifiers.add(m[1]);
  identifiers.add(m[2]);
}
for (const m of hookBody.matchAll(/const\s+([a-zA-Z0-9_]+)\s*=\s*use(?:Ref|Memo|Callback)/g)) {
  identifiers.add(m[1]);
}
for (const m of hookBody.matchAll(/(?:const|function)\s+((?:handle|toggle|start|stop|set|get|generate|build|download|apply|cancel|select|on|render)[a-zA-Z0-9_]+)/g)) {
  identifiers.add(m[1]);
}

const returnList = Array.from(identifiers).sort().join(',\n    ');

const hookContent = `"use client";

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
  onExportMP4,
  onRecreateScene,
}: TalkingHeadExplainerStageProps = {}) {
${hookBody}

  return {
    ${returnList}
  };
}

export type TalkingHeadStudio = ReturnType<typeof useTalkingHeadStudio>;
`;
fs.writeFileSync(path.join(baseDir, 'hooks/useTalkingHeadStudio.tsx'), hookContent);
console.log('Successfully written useTalkingHeadStudio.tsx with', identifiers.size, 'returns');

