// server/prism-agent/memoryStore.js — Self-Improving Creator & Brand Memory for PRISM Agent
// Learns from user corrections in Review Board (Pipeline B) & Script/Keyframe regenerations (Pipeline C).

import fs from 'fs';
import path from 'path';

const DEFAULT_STORE = () => ({ version: 1, creators: {}, brands: {} });

function getStorePath(customPath) {
  return customPath || process.env.PRISM_MEMORY_PATH || path.join(process.cwd(), 'workspace', 'prism-agent', 'memory.json');
}

export function loadPrismMemory(customPath) {
  const filePath = getStorePath(customPath);
  try {
    if (!fs.existsSync(filePath)) return DEFAULT_STORE();
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return {
      version: 1,
      creators: parsed?.creators && typeof parsed.creators === 'object' ? parsed.creators : {},
      brands: parsed?.brands && typeof parsed.brands === 'object' ? parsed.brands : {},
    };
  } catch {
    return DEFAULT_STORE();
  }
}

export function savePrismMemory(data, customPath) {
  const filePath = getStorePath(customPath);
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
  return filePath;
}

function ensureCreator(store, creatorId = 'default') {
  if (!store.creators[creatorId]) {
    store.creators[creatorId] = {
      runs: 0,
      falsePositiveCuts: 0,
      falseNegativeCuts: 0,
      minPauseAdjustSec: 0,
      cutPadAdjustMs: 0,
      vocabHints: [],
      lessons: [],
      updatedAt: new Date().toISOString(),
    };
  }
  return store.creators[creatorId];
}

function ensureBrand(store, brandId = 'default') {
  if (!store.brands[brandId]) {
    store.brands[brandId] = {
      runs: 0,
      preferredTone: '',
      productLocks: [],
      winningHooks: [],
      avoidPatterns: [],
      updatedAt: new Date().toISOString(),
    };
  }
  return store.brands[brandId];
}

const intervalOverlaps = (a, b, tol = 0.08) =>
  Math.min(Number(a.end) || 0, Number(b.end) || 0) > Math.max(Number(a.start) || 0, Number(b.start) || 0) - tol;

/**
 * Self-improvement hook for Pipeline B:
 * Compares PRISM's proposed cuts against the user's final cuts & caption overrides,
 * then calibrates pause threshold, seam padding, and custom vocabulary.
 */
export function recordPipelineBFeedback({
  creatorId = 'default',
  proposedCuts = [],
  userFinalCuts = [],
  captionOverrides = {},
  note = '',
  memoryPath,
}) {
  const store = loadPrismMemory(memoryPath);
  const profile = ensureCreator(store, creatorId);
  profile.runs += 1;

  // Cuts PRISM made that user removed -> PRISM cut too aggressively
  const removedByUser = proposedCuts.filter((pc) => !userFinalCuts.some((uc) => intervalOverlaps(pc, uc)));
  // Cuts user added that PRISM missed -> PRISM left dead air / bad takes
  const addedByUser = userFinalCuts.filter((uc) => !proposedCuts.some((pc) => intervalOverlaps(uc, pc)));

  profile.falsePositiveCuts += removedByUser.length;
  profile.falseNegativeCuts += addedByUser.length;

  if (removedByUser.length > addedByUser.length) {
    // Relax min pause slightly and add extra consonant-safe padding
    profile.minPauseAdjustSec = +Math.min(0.25, profile.minPauseAdjustSec + 0.03).toFixed(3);
    profile.cutPadAdjustMs = Math.min(80, profile.cutPadAdjustMs + 10);
  } else if (addedByUser.length > removedByUser.length) {
    // Tighten min pause slightly so dead air isn't missed
    profile.minPauseAdjustSec = +Math.max(-0.12, profile.minPauseAdjustSec - 0.02).toFixed(3);
  }

  for (const val of Object.values(captionOverrides || {})) {
    const tokens = String(val || '').split(/\s+/).map((t) => t.replace(/^[^\w]+|[^\w]+$/g, '')).filter((t) => t.length >= 3);
    for (const tok of tokens) {
      if (!profile.vocabHints.includes(tok)) profile.vocabHints.push(tok);
    }
  }
  profile.vocabHints = profile.vocabHints.slice(-60);

  if (note || removedByUser.length || addedByUser.length) {
    profile.lessons.push({
      at: new Date().toISOString(),
      removedCount: removedByUser.length,
      addedCount: addedByUser.length,
      sampleRemoved: removedByUser.slice(0, 2).map((c) => c.affectedText || c.cutWord || `${c.start}-${c.end}`),
      sampleAdded: addedByUser.slice(0, 2).map((c) => c.affectedText || c.cutWord || `${c.start}-${c.end}`),
      note: String(note || '').slice(0, 160),
    });
    profile.lessons = profile.lessons.slice(-20);
  }

  profile.updatedAt = new Date().toISOString();
  savePrismMemory(store, memoryPath);
  return profile;
}

/**
 * Self-improvement hook for Pipeline C:
 * Stores validated product identity locks, winning hooks, and past validation pitfalls.
 */
export function recordPipelineCFeedback({
  brandId = 'default',
  winningHook = '',
  productLock = '',
  avoidPattern = '',
  preferredTone = '',
  memoryPath,
}) {
  const store = loadPrismMemory(memoryPath);
  const brand = ensureBrand(store, brandId);
  brand.runs += 1;
  if (preferredTone) brand.preferredTone = preferredTone;
  if (winningHook && !brand.winningHooks.includes(winningHook)) {
    brand.winningHooks.push(winningHook);
    brand.winningHooks = brand.winningHooks.slice(-20);
  }
  if (productLock && !brand.productLocks.includes(productLock)) {
    brand.productLocks.push(productLock);
    brand.productLocks = brand.productLocks.slice(-15);
  }
  if (avoidPattern && !brand.avoidPatterns.includes(avoidPattern)) {
    brand.avoidPatterns.push(avoidPattern);
    brand.avoidPatterns = brand.avoidPatterns.slice(-20);
  }
  brand.updatedAt = new Date().toISOString();
  savePrismMemory(store, memoryPath);
  return brand;
}

/** Returns calibrated cutting thresholds adapted from past feedback for a creator. */
export function getCalibratedCutSettings(creatorId = 'default', cuttingPace = 'normal', memoryPath) {
  const basePause = cuttingPace === 'fast' ? 0.22 : cuttingPace === 'slow' ? 0.45 : 0.30;
  const basePadMs = cuttingPace === 'fast' ? 35 : 55;
  const store = loadPrismMemory(memoryPath);
  const profile = store.creators[creatorId];
  if (!profile) return { minPauseSec: basePause, cutPadMs: basePadMs, vocabHints: [] };

  return {
    minPauseSec: +Math.max(0.14, Math.min(0.65, basePause + (profile.minPauseAdjustSec || 0))).toFixed(3),
    cutPadMs: Math.max(20, Math.min(140, basePadMs + (profile.cutPadAdjustMs || 0))),
    vocabHints: profile.vocabHints || [],
  };
}

/** Builds a concise prompt memory block injected into PRISM Brain calls. */
export function buildMemoryPromptContext({ creatorId = 'default', brandId = 'default', domain = 'pipelineB', memoryPath } = {}) {
  const store = loadPrismMemory(memoryPath);
  if (domain === 'pipelineC') {
    const brand = store.brands[brandId];
    if (!brand) return '';
    const lines = [];
    if (brand.preferredTone) lines.push(`Preferred brand tone: ${brand.preferredTone}`);
    if (brand.productLocks.length) lines.push(`Immutable product visual tokens: ${brand.productLocks.join('; ')}`);
    if (brand.winningHooks.length) lines.push(`Winning past hooks: ${brand.winningHooks.slice(-4).join(' | ')}`);
    if (brand.avoidPatterns.length) lines.push(`Avoid past validation/creative mistakes: ${brand.avoidPatterns.slice(-4).join(' | ')}`);
    return lines.length ? `PRISM BRAND MEMORY (${brandId}):\n${lines.join('\n')}` : '';
  }

  const creator = store.creators[creatorId];
  if (!creator) return '';
  const lines = [
    `Past runs: ${creator.runs}, restored cuts (false positives): ${creator.falsePositiveCuts}, added cuts (missed): ${creator.falseNegativeCuts}`,
    `Calibrated pause adjustment: ${creator.minPauseAdjustSec >= 0 ? '+' : ''}${creator.minPauseAdjustSec}s, extra padding: +${creator.cutPadAdjustMs}ms`,
  ];
  if (creator.vocabHints.length) lines.push(`Preferred creator vocabulary: ${creator.vocabHints.slice(-15).join(', ')}`);
  const recent = creator.lessons.slice(-3).map((l) => `- Removed ${l.removedCount}, Added ${l.addedCount}${l.note ? ` (${l.note})` : ''}`);
  if (recent.length) lines.push(`Recent lessons:\n${recent.join('\n')}`);
  return `PRISM CREATOR MEMORY (${creatorId}):\n${lines.join('\n')}`;
}

