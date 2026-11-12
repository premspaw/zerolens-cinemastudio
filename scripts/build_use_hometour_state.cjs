const fs = require('fs');

const src = fs.readFileSync('src/features/UGCStudio/components/HomeTourTab.tsx', 'utf8').split('\n');

// Lines 141 to 1775 (indices 141 to 1775)
const body = src.slice(141, 1775).join('\n');

const identifiers = new Set();

for (const m of body.matchAll(/const\s+\[\s*([a-zA-Z0-9_]+)\s*,\s*([a-zA-Z0-9_]+)\s*\]/g)) {
  identifiers.add(m[1]);
  identifiers.add(m[2]);
}
for (const m of body.matchAll(/const\s+([a-zA-Z0-9_]+)\s*=\s*use(?:Ref|Memo|Callback)/g)) {
  identifiers.add(m[1]);
}
for (const m of body.matchAll(/(?:const|function)\s+((?:handle|toggle|start|stop|set|get|generate|build|calculate)[a-zA-Z0-9_]+)/g)) {
  identifiers.add(m[1]);
}
for (const m of body.matchAll(/const\s+\{\s*([\s\S]*?)\s*\}\s*=\s*(?:useUGC|useShorts)\(\)/g)) {
  m[1].split(',').map(s => s.trim()).filter(Boolean).forEach(id => {
    const clean = id.split(':')[0].trim();
    identifiers.add(clean);
  });
}

const returnList = Array.from(identifiers).sort().join(',\n    ');

const hookContent = `"use client";

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useUGC } from '../../context/UGCContext';
import { useShorts } from '../../../../hooks/useShorts';
import { fileToBase64, resizeImage } from '../../utils/imageUtils';
import { uploadToSupabase } from '../../utils/storageUtils';
import { getApiUrl, resolveUrl } from '../../../../config/apiConfig';
import { GoogleGenAI } from '@google/genai';
import {
  type RoomSlot,
  DEFAULT_ROOMS,
  buildRoomTourPrompt,
  buildRoomScript,
} from '../homeTourConstants';

export function useHomeTourState() {
${body}

  return {
    ${returnList}
  };
}

export type HomeTourState = ReturnType<typeof useHomeTourState>;
`;

fs.writeFileSync('src/features/UGCStudio/components/hometour/hooks/useHomeTourState.ts', hookContent);
console.log('Successfully written useHomeTourState.ts with', identifiers.size, 'returns');

