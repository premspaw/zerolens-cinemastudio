const fs = require('fs');
const path = require('path');

const src = fs.readFileSync('src/components/pages/RemixStudio.jsx', 'utf8').split('\n');

const baseDir = 'src/components/remix';
if (!fs.existsSync(baseDir)) fs.mkdirSync(baseDir, { recursive: true });
if (!fs.existsSync(path.join(baseDir, 'components'))) fs.mkdirSync(path.join(baseDir, 'components'), { recursive: true });
if (!fs.existsSync(path.join(baseDir, 'hooks'))) fs.mkdirSync(path.join(baseDir, 'hooks'), { recursive: true });

function sliceLines(start, end) {
  return src.slice(start - 1, end).join('\n');
}

// 1. Constants (lines 51 to 78)
const constantsContent = `import { resolveUrl } from '../../config/apiConfig';

${sliceLines(51, 78)}

export { getMediaPreviewUrl, probeVideoDuration };
`;
fs.writeFileSync(path.join(baseDir, 'remixConstants.js'), constantsContent);
console.log('Successfully written remixConstants.js');

// 2. Hook: useRemixStudio.js (lines 80 to 1161)
const hookBody = sliceLines(81, 1161);

const identifiers = new Set(['initialMode']);
for (const m of hookBody.matchAll(/const\s+\[\s*([a-zA-Z0-9_]+)\s*,\s*([a-zA-Z0-9_]+)\s*\]/g)) {
  identifiers.add(m[1]);
  identifiers.add(m[2]);
}
for (const m of hookBody.matchAll(/const\s+([a-zA-Z0-9_]+)\s*=\s*use(?:Ref|Memo|Callback)/g)) {
  identifiers.add(m[1]);
}
for (const m of hookBody.matchAll(/(?:const|function)\s+((?:handle|toggle|start|stop|set|get|generate|build|download|apply|cancel|select|on)[a-zA-Z0-9_]+)/g)) {
  identifiers.add(m[1]);
}
for (const m of hookBody.matchAll(/const\s+\{\s*([\s\S]*?)\s*\}\s*=\s*(?:useAppStore|useShorts)\(\)/g)) {
  m[1].split(',').map(s => s.trim()).filter(Boolean).forEach(id => {
    identifiers.add(id.split(':')[0].trim());
  });
}

const returnList = Array.from(identifiers).sort().join(',\n    ');

const hookContent = `import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { useAppStore, inferStudioFolder } from '../../../store';
import { useShorts } from '../../../hooks/useShorts';
import { SHORTS_COST } from '../../../config/shortsConfig';
import { supabase } from '../../../lib/supabase';
import { sanitizeUserErrorMessage } from '../../../utils/errorSanitizer';
import { resolveUrl, getApiUrl } from '../../../config/apiConfig';
import { getMediaPreviewUrl, probeVideoDuration } from '../remixConstants';

export function useRemixStudio({ initialMode = 'motion-transfer' } = {}) {
${hookBody}

  return {
    ${returnList}
  };
}
`;
fs.writeFileSync(path.join(baseDir, 'hooks/useRemixStudio.js'), hookContent);
console.log('Successfully written useRemixStudio.js with', identifiers.size, 'returns');

