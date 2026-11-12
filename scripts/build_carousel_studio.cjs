const fs = require('fs');
const path = require('path');

const src = fs.readFileSync('src/components/pages/CarouselStudio.jsx', 'utf8').split('\n');

const baseDir = 'src/components/carousel';
if (!fs.existsSync(baseDir)) fs.mkdirSync(baseDir, { recursive: true });
if (!fs.existsSync(path.join(baseDir, 'components'))) fs.mkdirSync(path.join(baseDir, 'components'), { recursive: true });
if (!fs.existsSync(path.join(baseDir, 'hooks'))) fs.mkdirSync(path.join(baseDir, 'hooks'), { recursive: true });

function sliceLines(start, end) {
  return src.slice(start - 1, end).join('\n');
}

// 1. Constants (lines 1 to 896)
const constantsBody = sliceLines(1, 896);
const constantsContent = `${constantsBody}

export {
  IMAGE_MODELS,
  DESIGN_SYSTEMS,
  DENSITY_MODES,
  ICON_STYLES,
  TYPOGRAPHY_STYLES,
  CAROUSEL_TYPES,
  INDUSTRY_PRESETS,
  DEFAULT_SESSION,
};
`;
fs.writeFileSync(path.join(baseDir, 'carouselConstants.js'), constantsContent);
console.log('Successfully written carouselConstants.js');

// 2. Hook: useCarouselStudio.js (lines 899 to 1555)
const hookBody = sliceLines(900, 1555);

// Collect all identifiers
const identifiers = new Set(['userId', 'brandVoice', 'userProfile', 'hasImages', 'activeImg']);
for (const m of hookBody.matchAll(/const\s+\[\s*([a-zA-Z0-9_]+)\s*,\s*([a-zA-Z0-9_]+)\s*\]/g)) {
  identifiers.add(m[1]);
  identifiers.add(m[2]);
}
for (const m of hookBody.matchAll(/const\s+([a-zA-Z0-9_]+)\s*=\s*use(?:Ref|Memo|Callback)/g)) {
  identifiers.add(m[1]);
}
for (const m of hookBody.matchAll(/(?:const|function)\s+((?:handle|toggle|start|stop|set|get|generate|build|download|apply|cancel)[a-zA-Z0-9_]+)/g)) {
  identifiers.add(m[1]);
}

const returnList = Array.from(identifiers).sort().join(',\n    ');

const hookContent = `import { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { useAppStore } from '../../../store';
import { getApiUrl } from '../../../config/apiConfig';
import {
  IMAGE_MODELS,
  DESIGN_SYSTEMS,
  DENSITY_MODES,
  ICON_STYLES,
  TYPOGRAPHY_STYLES,
  CAROUSEL_TYPES,
  INDUSTRY_PRESETS,
  DEFAULT_SESSION,
} from '../carouselConstants';

export function useCarouselStudio({ userId }) {
${hookBody}

  return {
    ${returnList}
  };
}
`;
fs.writeFileSync(path.join(baseDir, 'hooks/useCarouselStudio.js'), hookContent);
console.log('Successfully written useCarouselStudio.js with', identifiers.size, 'returns');

