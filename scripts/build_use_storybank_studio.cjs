const fs = require('fs');

const src = fs.readFileSync('src/features/ZeroEdits/views/StoryBankView.tsx', 'utf8').split('\n');

// Line 721 is const { brain } = useZeeBrain();
// Line 1553 is the line right before return (
const body = src.slice(720, 1553).join('\n');

const identifiers = new Set([
  'onSwitchToStudio',
  'onCompleteRecordingToStudio',
  'initialTopicFromYou',
  'hideHeader',
  'userName',
  'brain'
]);

for (const m of body.matchAll(/const\s+\[\s*([a-zA-Z0-9_]+)\s*,\s*([a-zA-Z0-9_]+)\s*\]/g)) {
  identifiers.add(m[1]);
  identifiers.add(m[2]);
}
for (const m of body.matchAll(/const\s+([a-zA-Z0-9_]+)\s*=\s*use(?:Ref|Memo|Callback)/g)) {
  identifiers.add(m[1]);
}
for (const m of body.matchAll(/(?:const|function)\s+((?:handle|toggle|start|stop)[a-zA-Z0-9_]+)/g)) {
  identifiers.add(m[1]);
}
for (const m of body.matchAll(/const\s+\{\s*([\s\S]*?)\s*\}\s*=\s*useZeeBrain\(\)/g)) {
  m[1].split(',').map(s => s.trim()).filter(Boolean).forEach(id => identifiers.add(id));
}

const returnList = Array.from(identifiers).sort().join(',\n    ');

const hookContent = `"use client";

import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import {
  useZeeBrain,
  CATEGORY_META,
  type LifeCategory,
  type MemoryBankItem,
} from "@zeroedits/lib/zee-brain";
import {
  buildScriptAnglesForMemory,
  type ScriptBeatCard,
  type CompactMemoryLog,
  type ScriptAngleOption,
  type StoryBankViewProps,
  DEFAULT_BEATS,
} from "../storyBankConstants";

export function useStoryBankStudio({
  onSwitchToStudio,
  onCompleteRecordingToStudio,
  initialTopicFromYou,
  hideHeader = false,
}: StoryBankViewProps) {
${body}

  return {
    ${returnList}
  };
}

export type StoryBankStudio = ReturnType<typeof useStoryBankStudio>;
`;

fs.writeFileSync('src/features/ZeroEdits/views/storybank/hooks/useStoryBankStudio.ts', hookContent);
console.log('Successfully written useStoryBankStudio.ts with', identifiers.size, 'returns');
