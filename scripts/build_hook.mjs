import fs from 'fs';

const content = fs.readFileSync('./src/components/cinemaStudio/CinematicStudio.jsx', 'utf8');
const lines = content.split('\n');

// 1. Identify all variables to return
const logicLines = lines.slice(857, 4305);
const topLevelVars = new Set();
for (let i = 0; i < logicLines.length; i++) {
  const line = logicLines[i];
  let m = line.match(/^  (?:const|let)\s+\[([^\]]+)\]\s*=/);
  if (m) {
    m[1].split(',').forEach(x => {
      const v = x.trim().split('=')[0].trim();
      if (v && /^[a-zA-Z0-9_$]+$/.test(v)) topLevelVars.add(v);
    });
    continue;
  }
  m = line.match(/^  (?:const|let)\s+\{([^}]+)\}\s*=/);
  if (m) {
    m[1].split(',').forEach(x => {
      const parts = x.trim().split(':');
      const v = (parts[1] || parts[0]).trim().split('=')[0].trim();
      if (v && /^[a-zA-Z0-9_$]+$/.test(v)) topLevelVars.add(v);
    });
    continue;
  }
  m = line.match(/^  (?:const|let)\s+([a-zA-Z0-9_$]+)\s*=/);
  if (m) {
    if (/^[a-zA-Z0-9_$]+$/.test(m[1])) topLevelVars.add(m[1]);
    continue;
  }
  m = line.match(/^  function\s+([a-zA-Z0-9_$]+)\s*\(/);
  if (m) {
    if (/^[a-zA-Z0-9_$]+$/.test(m[1])) topLevelVars.add(m[1]);
    continue;
  }
}

console.log('Total variables detected to return:', topLevelVars.size);

// Build useCinematicStudio.js
const header = `import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { useShorts } from '../../../hooks/useShorts';
import { SHORTS_COST, calculateEngineCredits } from '../../../config/shortsConfig';
import { useAppStore, inferStudioFolder } from '../../../store';
import { supabase } from '../../../lib/supabase';
import { getApiUrl, resolveUrl } from '../../../config/apiConfig';
import { sanitizeUserErrorMessage } from '../../../utils/errorSanitizer';
import { compressImageToMax1024 } from '../../../services/geminiService';
import { buildSeedanceContentArray, isVideo, isAudio, resolveBlobToBase64 } from '../SeedanceEngine';
import { CAMERA_ANGLES, CAMERA_MODELS, ANGLE_NARRATIVES } from '../constants';
import {
  getNormalizedPath,
  deduplicateGallery,
  cleanErrorMessage,
  VARIATIONS_OPTIONS,
  SUGGESTIONS,
  LOADING_MESSAGES,
  ENGINES,
  IMAGE_ENGINES,
  STYLE_OPTIONS,
  ASPECT_OPTIONS,
  RESOLUTION_OPTIONS,
  DURATION_OPTIONS,
  SEEDANCE_DURATION_OPTIONS,
  OMNI_DURATION_OPTIONS,
  VEO_DURATION_OPTIONS,
  CAMERA_MOVEMENTS,
  LENS_MODELS,
  CAMERA_OPTICS
} from '../cinemaConstants';

export function useCinematicStudio() {
`;

// Logic lines are lines[857] to lines[4304]
const body = logicLines.join('\n');

const returnStatement = `
  return {
${Array.from(topLevelVars).sort().map(v => `    ${v},`).join('\n')}
  };
}
`;

fs.mkdirSync('./src/components/cinemaStudio/hooks', { recursive: true });
fs.writeFileSync('./src/components/cinemaStudio/hooks/useCinematicStudio.js', header + body + returnStatement, 'utf8');
console.log('Successfully wrote src/components/cinemaStudio/hooks/useCinematicStudio.js');

