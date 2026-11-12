const fs = require('fs');
const path = require('path');

const src = fs.readFileSync('src/components/pages/LandingPage.jsx', 'utf8').split('\n');

const baseDir = 'src/components/landing';
if (!fs.existsSync(baseDir)) fs.mkdirSync(baseDir, { recursive: true });
if (!fs.existsSync(path.join(baseDir, 'components'))) fs.mkdirSync(path.join(baseDir, 'components'), { recursive: true });

function sliceLines(start, end) {
  return src.slice(start - 1, end).join('\n');
}

// 1. landingConstants.js (tokens, slides, pipe, resolveAsset, MQ_ITEMS)
const constantsContent = `import { compatibleLandingVideo } from '../../config/landingMedia';
import { resolveUrl } from '../../config/apiConfig';

${sliceLines(16, 68)}

const resolveAsset = (url) => {
  if (!url) return url;
  return compatibleLandingVideo(url) || resolveUrl(url);
};

${sliceLines(566, 567)}

export { T, SLIDES, PIPE, resolveAsset, MQ_ITEMS };
`;
fs.writeFileSync(path.join(baseDir, 'landingConstants.js'), constantsContent);
console.log('Successfully written landingConstants.js');

// 2. HeroSubcomponents.jsx
const heroSubContent = `import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence, useInView } from 'framer-motion';
import { T, SLIDES, MQ_ITEMS } from '../landingConstants';

${sliceLines(78, 89)}

${sliceLines(97, 136)}

${sliceLines(141, 237)}

${sliceLines(568, 600)}

${sliceLines(1342, 1364)}

${sliceLines(1418, 1467)}

export {
  SectionEye,
  SectionTitle,
  Chip,
  Reveal,
  HeroTitle,
  SubCopy,
  Marquee,
  BtnPrimary,
  BtnGhost,
};
`;
fs.writeFileSync(path.join(baseDir, 'components/HeroSubcomponents.jsx'), heroSubContent);
console.log('Successfully written HeroSubcomponents.jsx');

// 3. AnimatedStats.jsx
const statsContent = `import React, { useState, useEffect, useRef } from 'react';
import { useInView } from 'framer-motion';
import { T } from '../landingConstants';

${sliceLines(602, 790)}

export { AnimatedStats, AnimatedCounter, AnimatedTimeStat };
`;
fs.writeFileSync(path.join(baseDir, 'components/AnimatedStats.jsx'), statsContent);
console.log('Successfully written AnimatedStats.jsx');

// 4. PipelineSection.jsx
const pipeContent = `import React from 'react';
import { motion } from 'framer-motion';
import { T, PIPE, resolveAsset } from '../landingConstants';
import { SectionEye, SectionTitle, Chip, Reveal } from './HeroSubcomponents';

${sliceLines(239, 370)}

${sliceLines(372, 457)}

${sliceLines(459, 564)}

export { PipelineSection, VCell, UGCCard };
`;
fs.writeFileSync(path.join(baseDir, 'components/PipelineSection.jsx'), pipeContent);
console.log('Successfully written PipelineSection.jsx');

// 5. StackSection.jsx
const stackContent = `import React, { useState, useRef, useEffect } from 'react';
import { motion, useInView, AnimatePresence } from 'framer-motion';
import { T, resolveAsset } from '../landingConstants';
import { SectionEye, SectionTitle, Chip, Reveal } from './HeroSubcomponents';

${sliceLines(1366, 1416)}

${sliceLines(1469, 1522)}

${sliceLines(1524, 1737)}

${sliceLines(1739, 2000)}

export { StackSection, MobileStackSection, StackVideo, FeatureCard };
`;
fs.writeFileSync(path.join(baseDir, 'components/StackSection.jsx'), stackContent);
console.log('Successfully written StackSection.jsx');

// 6. Main LandingPage.jsx (lines 792 to 1336)
const mainBody = sliceLines(792, 1336);
const mainPageContent = `/**
 * ZEROLENS — Cinematic Landing Page
 * Modularized Architecture
 */

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { LANDING_ASSETS as INITIAL_ASSETS } from '../../config/landingAssets';
import { getApiUrl, resolveUrl } from '../../config/apiConfig';
import BrandLogo from '../common/BrandLogo';
import ViewportVideo from '../common/ViewportVideo';
import { landingVideoPoster } from '../../config/landingMedia';
import { useAppStore } from '../../store';
import { T, SLIDES, resolveAsset } from '../landing/landingConstants';
import {
  SectionEye,
  SectionTitle,
  Chip,
  Reveal,
  HeroTitle,
  SubCopy,
  Marquee,
  BtnPrimary,
  BtnGhost,
} from '../landing/components/HeroSubcomponents';
import { AnimatedStats } from '../landing/components/AnimatedStats';
import { PipelineSection } from '../landing/components/PipelineSection';
import { StackSection, MobileStackSection } from '../landing/components/StackSection';

${mainBody}
`;
fs.writeFileSync('src/components/pages/LandingPage.jsx', mainPageContent);
console.log('Successfully written modular LandingPage.jsx');

