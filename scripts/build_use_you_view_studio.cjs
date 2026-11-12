const fs = require('fs');

const ref = fs.readFileSync('.temp_zeroedits_ref/components/YouView.tsx', 'utf8').split('\n');

// Lines 117 to 1361 contain the full logic
const body = ref.slice(117, 1361).join('\n');

const identifiers = new Set([
  'onSwitchToTab',
  'onSelectTopicForScript',
  'userName',
  'userRole'
]);

for (const m of body.matchAll(/const\s+\[\s*([a-zA-Z0-9_]+)\s*,\s*([a-zA-Z0-9_]+)\s*\]/g)) {
  identifiers.add(m[1]);
  identifiers.add(m[2]);
}
for (const m of body.matchAll(/const\s+([a-zA-Z0-9_]+)\s*=\s*use(?:Ref|Memo|Callback)/g)) {
  identifiers.add(m[1]);
}
for (const m of body.matchAll(/(?:const|function)\s+((?:handle|sync)[a-zA-Z0-9_]+)/g)) {
  identifiers.add(m[1]);
}
for (const m of body.matchAll(/const\s+\{\s*([\s\S]*?)\s*\}\s*=\s*useZeeBrain\(\)/g)) {
  m[1].split(',').map(s => s.trim()).filter(Boolean).forEach(id => identifiers.add(id));
}

const returnList = Array.from(identifiers).sort().join(',\n    ');

const hookContent = `"use client";

import React, { useState, useRef, useMemo, useEffect, useCallback } from "react";
import { type PipMood } from "../../components/Pip";
import { type HeaderTab } from "@zeroedits/components/AppleDockNav";
import {
  useZeeBrain,
  CATEGORY_META,
  buildScriptBeatsForStory,
  inferSubSegment,
  getDynamicZeeMemoryPrompt,
  type LifeCategory,
  type GalleryMediaItem,
  type ZeeMatchedVariables,
  type WhatsAppChatTurn,
  type WhatsAppScriptBeat,
  type MemoryBankItem,
} from "@zeroedits/lib/zee-brain";
import {
  analyzeFileMetadataForGallery,
  type SmartFolderType,
} from "@zeroedits/lib/exif-gallery-organizer";
import {
  LIFE_CATEGORIES,
  GALLERY_CATEGORIES,
  CATEGORY_ICONS,
  STORY_STARTERS,
  type YouViewProps,
} from "../youViewConstants";

export function useYouViewStudio({
  userName = "Traveler",
  userRole = "Visual Explorer",
  onSwitchToTab,
  onSelectTopicForScript,
}: YouViewProps = {}) {
${body}

  return {
    ${returnList}
  };
}

export type YouViewStudio = ReturnType<typeof useYouViewStudio>;
`;

fs.writeFileSync('src/features/ZeroEdits/views/youview/hooks/useYouViewStudio.tsx', hookContent);
console.log('Successfully written useYouViewStudio.tsx with', identifiers.size, 'returns');

