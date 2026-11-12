import fs from 'fs';

const raw = fs.readFileSync('src/components/pages/MarketingStudio.jsx', 'utf8');
const lines = raw.split('\n');

// 1. Constants (Lines 14 to 167 + 440 to 446 + 466 to 520)
const constantsLinesPart1 = lines.slice(13, 167);
const constantsLinesPart2 = lines.slice(439, 446);
const constantsLinesPart3 = lines.slice(465, 520);

const constantsContent = `import React from 'react';
import { Utensils, Building, Stethoscope, Briefcase, Video, Sparkles } from 'lucide-react';

${constantsLinesPart1.join('\n')}

${constantsLinesPart2.join('\n')}

${constantsLinesPart3.join('\n')}

export {
  ENGINES,
  IMAGE_ENGINES,
  MARKETING_CAMPAIGN_TYPES,
  ADS_STUDIO_ENGINES,
  ADS_NICHES,
  ADS_TARGET_AUDIENCES,
  ADS_ASPECT_RATIOS,
  ADS_PROMPT_PRESETS,
  DURATION_OPTIONS,
  SEEDANCE_DURATION_OPTIONS,
  VEO_DURATION_OPTIONS,
  OMNI_DURATION_OPTIONS,
  SIZE_OPTIONS,
  QUALITY_OPTIONS,
  LOADING_MESSAGES_DEFAULT,
  LOADING_MESSAGES,
  CATEGORIES,
  USD_TO_INR,
  getGenerateCostINR,
  TEMPLATES,
  VIDEO_CATEGORIES,
  VIDEO_TEMPLATES,
  LS_KEY
};
`;
fs.writeFileSync('src/components/marketing/marketingConstants.js', constantsContent);
console.log('Created src/components/marketing/marketingConstants.js');

// 2. DropUpSelect.jsx (Lines 168 to 446)
const dropUpLines = lines.slice(167, 446);
const dropUpContent = `import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ChevronUp, ChevronDown, Check } from 'lucide-react';
import { cn } from '../../../lib/utils';

${dropUpLines.join('\n')}

export { DropUpSelect };
export default DropUpSelect;
`;
fs.writeFileSync('src/components/marketing/components/DropUpSelect.jsx', dropUpContent);
console.log('Created src/components/marketing/components/DropUpSelect.jsx');

// 3. CyclingLoadingText.jsx (Lines 447 to 464)
const cyclingLines = lines.slice(446, 464);
const cyclingContent = `import React from 'react';
import { LOADING_MESSAGES_DEFAULT } from '../marketingConstants';

${cyclingLines.join('\n')}

export { CyclingLoadingText };
export default CyclingLoadingText;
`;
fs.writeFileSync('src/components/marketing/components/CyclingLoadingText.jsx', cyclingContent);
console.log('Created src/components/marketing/components/CyclingLoadingText.jsx');

