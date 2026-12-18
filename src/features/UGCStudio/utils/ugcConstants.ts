export const LANGUAGES = ['English', 'Hindi', 'Telugu', 'Tamil', 'Malayalam', 'Kannada'];

export const UGC_SCRIPT_DURATION_OPTIONS = [
  '10 seconds',
  '15 seconds',
  '20 seconds',
  '25 seconds',
  '30 seconds',
  '35 seconds',
  '40 seconds',
] as const;

export const UGC_MIN_DURATION_SEC = 10;
export const UGC_MAX_DURATION_SEC = 40;

export function parseUgcDurationSec(scriptDuration: string | number | undefined, fallback = 15): number {
  const parsed = typeof scriptDuration === 'number'
    ? scriptDuration
    : parseInt(String(scriptDuration || ''), 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.min(UGC_MAX_DURATION_SEC, Math.max(UGC_MIN_DURATION_SEC, parsed));
}

export function getUgcClipDurations(totalDurationSec: number, engine?: string): number[] {
  const clamped = parseUgcDurationSec(totalDurationSec);
  // Meta Muse Video 2 supports a single continuous clip from 4s to 30s!
  if (engine === 'muse-video-2') {
    if (clamped <= 30) return [clamped];
    const extra = clamped - 30;
    return [30, Math.max(4, extra)];
  }
  const presetMap: Record<number, number[]> = {
    10: [10],
    15: [15],
    20: [10, 10],
    25: [15, 10],
    30: [15, 15],
    35: [15, 10, 10],
    40: [15, 15, 10],
  };
  if (presetMap[clamped]) return presetMap[clamped];
  const clipCount = Math.max(1, Math.ceil(clamped / 15));
  const base = Math.floor(clamped / clipCount);
  const rem = clamped - base * clipCount;
  return Array.from({ length: clipCount }, (_, i) => base + (i < rem ? 1 : 0));
}

/**
 * Natural UGC speaking pace with physical product handling, gestures, and breaths:
 * ~2.2 words/sec target (max comfortable ~2.5 words/sec).
 */
export const UGC_TARGET_WORDS_PER_SEC = 2.2;
export const UGC_MAX_WORDS_PER_SEC = 2.5;

export interface UgcScriptWordBudget {
  wordCount: number;
  targetWords: number;
  maxWords: number;
  estimatedSec: number;
  isOverBudget: boolean;
  overflowWords: number;
  recommendedDurationSec: number;
  needsExtraBatch: boolean;
  extraBatchSec: number;
  fittingText: string;
  overflowText: string;
}

export function analyzeUgcScriptWordBudget(script: string, durationSec: number): UgcScriptWordBudget {
  const safeDur = parseUgcDurationSec(durationSec, 15);
  const targetWords = Math.round(safeDur * UGC_TARGET_WORDS_PER_SEC);
  const maxWords = Math.round(safeDur * UGC_MAX_WORDS_PER_SEC);

  const raw = String(script || '');
  // Strip timestamps [0:00 - 0:15] and structural labels when counting spoken words
  const spokenOnly = raw
    .replace(/\[\d+:\d+\s*[-–]\s*\d+:\d+\]/g, ' ')
    .replace(/\b(HOOK|PAYOFF|CTA|SCENE\s*\d*|INTRO|OUTRO|BODY)\s*:/gi, ' ')
    .trim();

  const words = spokenOnly ? spokenOnly.split(/\s+/).filter(Boolean) : [];
  const wordCount = words.length;
  const estimatedSec = wordCount > 0 ? Math.ceil(wordCount / UGC_TARGET_WORDS_PER_SEC) : 0;
  const isOverBudget = wordCount > maxWords;
  const overflowWords = Math.max(0, wordCount - maxWords);

  // Recommend next 5s step (up to 40s) that fits naturally
  const neededSec = Math.ceil(wordCount / UGC_TARGET_WORDS_PER_SEC);
  const snappedRecommended = Math.min(
    UGC_MAX_DURATION_SEC,
    Math.max(safeDur, Math.ceil(neededSec / 5) * 5)
  );
  const needsExtraBatch = isOverBudget && safeDur >= 30;
  const extraBatchSec = isOverBudget
    ? Math.max(10, Math.ceil((overflowWords / UGC_TARGET_WORDS_PER_SEC) / 5) * 5)
    : 0;

  // Split spoken words into fitting vs overflow for red highlight preview
  const fittingText = isOverBudget ? words.slice(0, maxWords).join(' ') : spokenOnly;
  const overflowText = isOverBudget ? words.slice(maxWords).join(' ') : '';

  return {
    wordCount,
    targetWords,
    maxWords,
    estimatedSec,
    isOverBudget,
    overflowWords,
    recommendedDurationSec: snappedRecommended,
    needsExtraBatch,
    extraBatchSec,
    fittingText,
    overflowText,
  };
}

export const VOICES = [
  'Puck', 'Charon', 'Kore', 'Fenrir', 'Aoede', 'Zephyr', 'Orion', 'Leda', 'Orus', 'Perseus',
  'Castor', 'Pollux', 'Cetus', 'Aquila', 'Rigel', 'Spica', 'Algieba', 'Despina', 'Erinome',
  'Algenib', 'Rasalghul'
];

export const SCENE_TEMPLATES = [
  {
    id: 1,
    title: 'Park Walk',
    sceneContext: 'A bright, lush park',
    prompt: 'A casual vlog-style video of a creator walking through a bright, lush park. The camera bobs slightly to simulate walking. Natural sunlight illuminating the face, a gentle breeze in the air.',
    img: 'https://images.unsplash.com/photo-1472214103451-9374bd1c798e?auto=format&fit=crop&q=80&w=150'
  },
  {
    id: 2,
    title: 'Kitchen Review',
    sceneContext: 'A modern kitchen',
    prompt: 'Creator standing in a brightly lit modern kitchen with marble countertops. They are holding a product up to the camera with an excited expression. Warm indoor lighting.',
    img: 'https://images.unsplash.com/photo-1556910103-1c02745ae239?auto=format&fit=crop&q=80&w=150'
  },
  {
    id: 3,
    title: 'Car Vlog',
    sceneContext: 'Inside a moving car',
    prompt: 'Close-up shot of a creator sitting in the driver seat of a car, talking directly into the camera attached to the dashboard. Natural light coming through the windshield, soft background blur.',
    img: 'https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?auto=format&fit=crop&q=80&w=150'
  },
  {
    id: 4,
    title: 'Bedroom Chat',
    sceneContext: 'A cozy bedroom',
    prompt: 'Creator sitting cross-legged on a bed in a cozy bedroom with warm string lights. They are casually chatting with the camera. Intimate, relaxed vibe.',
    img: 'https://images.unsplash.com/photo-1522771739844-6a9f6d5f1425?auto=format&fit=crop&q=80&w=150'
  },
  {
    id: 5,
    title: 'Street Style',
    sceneContext: 'A bustling street',
    prompt: 'Dynamic tracking shot of a creator walking down a bustling city street at golden hour. Trendy outfit, confident walk, talking directly to the viewer.',
    img: 'https://images.unsplash.com/photo-1514924013411-cbf25faa35bb?auto=format&fit=crop&q=80&w=150'
  },
  {
    id: 6,
    title: 'Makeup Session',
    sceneContext: 'A vanity mirror',
    prompt: 'Close-up of a creator sitting at a vanity mirror, applying makeup while giving tips to the camera. Soft ring light reflects in their eyes. High-detail skin textures.',
    img: 'https://images.unsplash.com/photo-1522335719551-bb2f15e3850d?auto=format&fit=crop&q=80&w=150'
  },
  {
    id: 7,
    title: 'Quiet Study',
    sceneContext: 'A library/study',
    prompt: 'Creator sitting at a wooden desk in a quiet library surrounded by books. They are whispering into the camera about their favorite reads. Moody, academic aesthetic.',
    img: 'https://images.unsplash.com/photo-1497633762265-9d179a990aa6?auto=format&fit=crop&q=80&w=150'
  },
  {
    id: 8,
    title: 'Hair Styling',
    sceneContext: 'A bathroom mirror',
    prompt: 'A medium shot of a man in front of a bathroom mirror, running his hands through his damp hair with the Elegance Hair Cream. He styles it effortlessly, achieving a natural, textured look. Bright, clean bathroom lighting, realistic UGC style, shot on iPhone, authentic home environment, 4k.',
    img: 'https://images.unsplash.com/photo-1559599101-f09722fb4948?auto=format&fit=crop&q=80&w=150'
  }
];
