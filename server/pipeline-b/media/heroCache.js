// server/pipeline-b/media/heroCache.js — In-Memory & Disk Cache for Generated Hero TSX Scenes
// Strict ZeroLens Law: File must remain <= 600 lines.

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const CACHE_DIR = path.join(process.cwd(), 'workspace', 'pipeline-b', '.hero_cache');

export function computeHeroHash({
  words = [],
  motionIntent = '',
  safeBox = {},
  duration = 0,
  visualStyle = 'minimal_kinetic',
  cuttingPace = 'normal',
  isFullScreen = false,
  coderPromptVersion = 'v4-editor-context',
}) {
  const content = JSON.stringify({
    w: words.map((x) => (typeof x === 'string' ? x : x.word)),
    intent: motionIntent,
    box: { w: safeBox.width, h: safeBox.height },
    dur: Number(duration).toFixed(2),
    style: visualStyle,
    pace: cuttingPace,
    full: Boolean(isFullScreen),
    v: coderPromptVersion,
  });
  return crypto.createHash('sha256').update(content).digest('hex').slice(0, 20);
}

export function getCachedHeroScene(hash) {
  try {
    const file = path.join(CACHE_DIR, `${hash}.tsx`);
    if (fs.existsSync(file)) {
      return fs.readFileSync(file, 'utf8');
    }
  } catch {}
  return null;
}

export function saveCachedHeroScene(hash, code) {
  try {
    if (!fs.existsSync(CACHE_DIR)) {
      fs.mkdirSync(CACHE_DIR, { recursive: true });
    }
    const file = path.join(CACHE_DIR, `${hash}.tsx`);
    fs.writeFileSync(file, code, 'utf8');
  } catch {}
}

