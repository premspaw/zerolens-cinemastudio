import fs from 'fs';
import path from 'path';
import os from 'os';
import crypto from 'crypto';
import { spawn } from 'child_process';
import { ElevenLabsClient } from '@elevenlabs/elevenlabs-js';
import {
  SFX_SAFETY_SUFFIX,
  pickSfxPalette,
  pickFreshPaletteVariant,
  ensureFreshSfxPrompt,
} from './sfxCatalogPalettes.js';
import { renderAnimationThreeLayerSoundtrack } from './animationSfxMixer.js';

const MODEL_ID = process.env.ELEVEN_SFX_MODEL || 'eleven_text_to_sound_v3';
export const ELEVENLABS_SFX_CACHE_DIR = path.join(process.cwd(), 'workspace', 'sfx-elevenlabs-cache');
const CACHE_DIR = ELEVENLABS_SFX_CACHE_DIR;
const TALKING_HEAD_FORMATS = new Set([
  'studioedit',
  'scriptroom',
  'talkinghead',
  'podcast',
  'interview',
  'hormozi',
  'yapping',
]);

let cachedClient = null;
let cachedApiKey = null;

/**
 * Returns true when an ElevenLabs API key is present in the environment.
 */
export function isElevenLabsSfxConfigured() {
  return Boolean(String(process.env.ELEVENLABS_API_KEY || '').trim());
}

/**
 * Lazily constructs a shared ElevenLabs SDK client from ELEVENLABS_API_KEY.
 */
export function getElevenLabsClient() {
  const key = String(process.env.ELEVENLABS_API_KEY || '').trim();
  if (!key) return null;
  if (!cachedClient || cachedApiKey !== key) {
    cachedClient = new ElevenLabsClient({ apiKey: key });
    cachedApiKey = key;
  }
  return cachedClient;
}

/**
 * Detects an SFX file's first audible transient (onset) ONCE and caches it in `<filePath>.transient.json`.
 * Lets cues align their actual sonic hit (not leading silence) to the visual frame.
 */
export async function detectCachedTransientOffsetSec(audioPath) {
  if (!audioPath || !fs.existsSync(audioPath)) return 0;
  const sidecarPath = `${audioPath}.transient.json`;
  let stat = null;
  try { stat = fs.statSync(audioPath); } catch { return 0; }
  try {
    if (fs.existsSync(sidecarPath)) {
      const cached = JSON.parse(fs.readFileSync(sidecarPath, 'utf8'));
      if (cached && cached.size === stat.size && Math.abs((cached.mtimeMs || 0) - stat.mtimeMs) < 5 && Number.isFinite(cached.offsetSec)) {
        return Math.max(0, Math.min(0.8, Number(cached.offsetSec)));
      }
    }
  } catch {}

  const pcmBuf = await new Promise((resolve) => {
    const proc = spawn('ffmpeg', [
      '-hide_banner', '-loglevel', 'error', '-i', audioPath,
      '-vn', '-ac', '1', '-ar', '16000', '-f', 's16le', 'pipe:1',
    ], { stdio: ['ignore', 'pipe', 'ignore'] });
    const chunks = [];
    const timer = setTimeout(() => { try { proc.kill('SIGKILL'); } catch {} resolve(null); }, 8000);
    proc.stdout.on('data', (c) => chunks.push(c));
    proc.on('error', () => { clearTimeout(timer); resolve(null); });
    proc.on('close', (code) => {
      clearTimeout(timer);
      resolve(code === 0 && chunks.length ? Buffer.concat(chunks) : null);
    });
  });

  let offsetSec = 0;
  let peakSec = 0;
  if (pcmBuf && pcmBuf.length >= 160) {
    const sampleCount = Math.floor(pcmBuf.length / 2);
    let peak = 0;
    for (let i = 0; i < sampleCount; i++) {
      const v = Math.abs(pcmBuf.readInt16LE(i * 2));
      if (v > peak) peak = v;
    }
    // sfx-director rule: onset at 12% of peak (~-18 dB), peak via 20ms smoothed window
    const threshold = Math.max(900, peak * 0.12);
    const win = 80; // 5 ms at 16 kHz
    for (let i = 0; i + win <= sampleCount; i += win) {
      let winMax = 0;
      for (let j = 0; j < win; j++) {
        const v = Math.abs(pcmBuf.readInt16LE((i + j) * 2));
        if (v > winMax) winMax = v;
      }
      if (winMax >= threshold) {
        offsetSec = Math.max(0, Math.min(0.8, +(i / 16000).toFixed(3)));
        break;
      }
    }
    const smoothWin = 320; // 20 ms at 16 kHz
    let bestEnv = 0;
    let bestIdx = 0;
    for (let i = 0; i + smoothWin <= sampleCount; i += 80) {
      let sum = 0;
      for (let j = 0; j < smoothWin; j++) sum += Math.abs(pcmBuf.readInt16LE((i + j) * 2));
      if (sum > bestEnv) {
        bestEnv = sum;
        bestIdx = i + Math.floor(smoothWin / 2);
      }
    }
    peakSec = Math.max(offsetSec, Math.min(1.5, +(bestIdx / 16000).toFixed(3)));
  }
  try {
    fs.writeFileSync(sidecarPath, JSON.stringify({ size: stat.size, mtimeMs: stat.mtimeMs, offsetSec, peakSec }), 'utf8');
  } catch {}
  return offsetSec;
}

export async function detectClipAnchors(audioPath) {
  const onsetSec = await detectCachedTransientOffsetSec(audioPath);
  try {
    const sidecar = JSON.parse(fs.readFileSync(`${audioPath}.transient.json`, 'utf8'));
    const peakSec = Number.isFinite(sidecar?.peakSec) ? Number(sidecar.peakSec) : onsetSec;
    return { onsetSec, peakSec };
  } catch {
    return { onsetSec, peakSec: onsetSec };
  }
}

/**
 * Normalizes a sound prompt per sfx-director skill so ElevenLabs SFX v3 produces
 * dry, isolated physical sounds with zero music or speech.
 */
function normalizeSfxPrompt(rawText) {
  const cleaned = String(rawText || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 260);
  if (!cleaned) {
    return `a tiny soap bubble popping on glass, bright, glassy, no reverb tail, ${SFX_SAFETY_SUFFIX}`;
  }
  const lower = cleaned.toLowerCase();
  if (lower.includes('no music') && (lower.includes('no speech') || lower.includes('no voices'))) {
    return cleaned;
  }
  return `${cleaned}, ${SFX_SAFETY_SUFFIX}`;
}

/**
 * Generates or loads a cached MP3 sound effect buffer using ElevenLabs SFX v3.
 * Uses direct REST API (mp3_44100_128), omits deprecated v2 `loop` on v3,
 * and retries once with `promptInfluence + 0.15` on transient error or tiny clip.
 */
export async function generateSfxClipFile({
  text,
  durationSeconds = 1.0,
  promptInfluence = 0.5,
  loop = false,
  returnMeta = false,
}) {
  const apiKey = String(process.env.ELEVENLABS_API_KEY || '').trim();
  if (!apiKey) {
    throw new Error('ELEVENLABS_API_KEY is not configured');
  }

  const normalizedPrompt = normalizeSfxPrompt(text);
  const clampedDuration =
    typeof durationSeconds === 'number' && Number.isFinite(durationSeconds)
      ? Math.min(22, Math.max(0.5, Number(durationSeconds.toFixed(2))))
      : 1.0;
  const clampedInfluence = Math.min(1, Math.max(0.1, Number(promptInfluence) || 0.5));
  const isV2 = /_v2\b/i.test(MODEL_ID);

  const hash = crypto
    .createHash('sha1')
    .update(
      JSON.stringify({
        m: MODEL_ID,
        t: normalizedPrompt,
        d: clampedDuration,
        p: clampedInfluence,
        ...(isV2 ? { l: Boolean(loop) } : {}),
      })
    )
    .digest('hex')
    .slice(0, 24);

  fs.mkdirSync(CACHE_DIR, { recursive: true });
  const cachePath = path.join(CACHE_DIR, `${hash}.mp3`);
  if (fs.existsSync(cachePath) && fs.statSync(cachePath).size > 256) {
    return returnMeta ? { filePath: cachePath, cached: true } : cachePath;
  }

  const fetchOnce = async (influenceVal) => {
    const body = {
      text: normalizedPrompt,
      model_id: MODEL_ID,
      duration_seconds: clampedDuration,
      prompt_influence: Math.min(1, Math.max(0.1, Number(influenceVal.toFixed(2)))),
      ...(isV2 && loop ? { loop: true } : {}),
    };
    const res = await fetch('https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128', {
      method: 'POST',
      headers: {
        'xi-api-key': apiKey,
        'Content-Type': 'application/json',
        Accept: 'audio/mpeg',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(25000),
    });
    if (!res.ok) {
      const errTxt = await res.text().catch(() => '');
      throw new Error(`ElevenLabs SFX HTTP ${res.status}: ${errTxt.slice(0, 180)}`);
    }
    const buf = Buffer.from(await res.arrayBuffer());
    if (!buf.length || buf.length < 256) {
      throw new Error('ElevenLabs returned empty SFX buffer');
    }
    return buf;
  };

  let mp3Buf = null;
  try {
    mp3Buf = await fetchOnce(clampedInfluence);
  } catch (firstErr) {
    // Per sfx-director failure policy: retry once with promptInfluence + 0.15
    try {
      mp3Buf = await fetchOnce(Math.min(0.95, clampedInfluence + 0.15));
    } catch {
      throw firstErr;
    }
  }

  fs.writeFileSync(cachePath, mp3Buf);
  return returnMeta ? { filePath: cachePath, cached: false } : cachePath;
}

/**
 * Duration-scaled maximum SFX shots per reel (stays well within sfx-director's <= 0.35 cues/s law):
 * Talking-head scales smoothly up to 3-minute (180s) videos while keeping >= 40% bare speech.
 */
export function getMaxSfxShotsForDuration(durationSec, isTalkingHead = false) {
  const dur = Math.max(1, Number(durationSec) || 10);
  if (isTalkingHead) {
    if (dur <= 8) return 1;
    if (dur <= 20) return 2;
    if (dur <= 40) return 3;
    if (dur <= 65) return 4;
    return Math.min(16, Math.max(5, Math.floor(dur / 12)));
  }
  if (dur <= 6) return 2;
  if (dur <= 12) return 2;
  if (dur <= 25) return 3;
  if (dur <= 42) return 4;
  return Math.min(10, Math.max(5, Math.floor(dur / 10)));
}

/**
 * Resolves whether the request is talking-head speech-first or animation picture-first.
 */
export function resolveElevenLabsSoundMode(format = '', mode = '') {
  const rawMode = String(mode || '').trim().toLowerCase();
  if (rawMode === 'talkinghead' || rawMode === 'talking_head') return 'talkingHead';
  if (rawMode === 'animation') return 'animation';
  const rawFmt = String(format || '').trim().toLowerCase();
  return TALKING_HEAD_FORMATS.has(rawFmt) ? 'talkingHead' : 'animation';
}

function inferTalkingHeadPrompt(beat, idx, palette, usedTags) {
  const spoken = `${beat?.headline || ''} ${beat?.script || ''} ${beat?.visualDesc || ''}`.toLowerCase();
  let fnKey = idx === 0 ? 'opener_hit' : 'text_pop';
  if (/money|price|salary|revenue|\$|₹|cost|profit|\d+%|\b\d+\b|growth|double|percent|chart|stat|metric/.test(spoken)) {
    fnKey = 'stat_reveal';
  } else if (/phone|message|dm|notify|alert|email|ai|code|app|software|typing|screen/.test(spoken)) {
    fnKey = 'ui_tap';
  } else if (/mistake|wrong|never|stop|fail|warning/.test(spoken)) {
    fnKey = 'wrong_knock';
  } else if (idx > 0 && /cutaway|fullscreen|transition|switch|flip|scene/.test(spoken)) {
    fnKey = 'transition_whoosh';
  }
  const picked = pickFreshPaletteVariant(palette, fnKey, usedTags, idx);
  return {
    text: `${picked.prompt}, ${SFX_SAFETY_SUFFIX}`,
    durationSeconds: picked.durationSec,
    role: fnKey,
    anchor: picked.anchor,
    hpfHz: picked.hpfHz,
    sourceTag: picked.sourceTag,
  };
}

function inferAnimationEnvironmentPrompt(topic = '', beats = [], format = '') {
  if (/papercard|vox|stickman|kinetic|applekeynote|chalkboard|newsroom|devicemockup|logo3d|universal|explainer/i.test(String(format || ''))) {
    return '';
  }
  const combined = `${topic} ${beats.map((b) => `${b?.world || ''} ${b?.visualDesc || ''}`).join(' ')}`.toLowerCase();
  if (/\b(ocean|beach|seashore|coastline|sandy shore|ocean waves|sea waves)\b/.test(combined)) {
    return 'Gentle realistic ocean waves washing onto sandy shore with soft sea breeze ambiance';
  }
  if (/\b(rain|rainfall|thunderstorm|monsoon storm)\b/.test(combined)) {
    return 'Steady realistic outdoor rainfall ambiance with light wind';
  }
  if (/\b(forest|jungle|woods|rainforest)\b/.test(combined)) {
    return 'Peaceful outdoor forest ambiance with rustling leaves and distant birds';
  }
  if (/\b(city street|city traffic|highway traffic)\b/.test(combined)) {
    return 'Soft distant city street air and faint passing traffic ambiance';
  }
  if (/\b(campfire|fireplace|bonfire)\b/.test(combined)) {
    return 'Warm gentle crackling campfire embers close perspective ambiance';
  }
  return '';
}

function inferAnimationCuePrompt(beat, idx) {
  const explicitCue = Array.isArray(beat?.sfxCues) ? beat.sfxCues[0] : null;
  if (explicitCue?.query && String(explicitCue.query).trim().length > 2) {
    const explicitDur = Number(explicitCue.durationSec || explicitCue.durationSeconds);
    const durGuess =
      Number.isFinite(explicitDur) && explicitDur > 0
        ? explicitDur
        : explicitCue.category === 'foley' || explicitCue.category === 'hard'
        ? 1.5
        : 1.0;
    return {
      text: String(explicitCue.query).trim(),
      durationSeconds: durGuess,
      role: explicitCue.category || 'ai_cue',
      offsetSec: typeof explicitCue.offsetSec === 'number' ? explicitCue.offsetSec : 0.05,
    };
  }

  const rawSound = String(beat?.sound || '').trim();
  if (rawSound.length > 3) {
    return {
      text: rawSound,
      durationSeconds: 1.3,
      role: 'beat_sound',
      offsetSec: 0.05,
    };
  }

  const ctx = `${beat?.visualDesc || ''} ${beat?.motion || ''} ${beat?.headline || ''} ${beat?.script || ''}`.toLowerCase();
  if (/car|engine|drive|race|bike|motor/.test(ctx)) {
    return { text: 'Car engine revving smoothly and accelerating past on asphalt, close foley', durationSeconds: 2.0, role: 'action', offsetSec: 0.1 };
  }
  if (/fly|soar|wing|wind|sky|swoop|rocket|launch/.test(ctx)) {
    return { text: 'Powerful cinematic air wind whoosh rush sweeping past camera', durationSeconds: 1.4, role: 'whoosh', offsetSec: 0.05 };
  }
  if (/splash|dive|water|wave|swim/.test(ctx)) {
    return { text: 'Crisp water splash plunge with natural water droplets', durationSeconds: 1.4, role: 'foley', offsetSec: 0.1 };
  }
  if (/paper|card|origami|fold|page|swipe/.test(ctx)) {
    return { text: 'Tactile crisp paper card slide and fold foley, close studio mic', durationSeconds: 0.9, role: 'paper', offsetSec: 0.05 };
  }
  if (/clay|squish|bounce|pop|hop/.test(ctx)) {
    return { text: 'Playful tactile clay bounce and soft rubber pop thump, stop-motion foley', durationSeconds: 0.9, role: 'clay_pop', offsetSec: 0.05 };
  }
  if (/slash|sword|strike|hit|impact|punch|slam|crash/.test(ctx)) {
    return { text: 'Sharp dynamic impact thud with fast air whip swish', durationSeconds: 1.1, role: 'impact', offsetSec: 0.05 };
  }
  if (idx === 0) {
    return { text: 'Clean punchy cinematic soft whoosh and tactile pop opener', durationSeconds: 1.0, role: 'opener', offsetSec: 0.02 };
  }
  return { text: 'Smooth fast air swish transition whoosh, clean studio', durationSeconds: 0.85, role: 'transition', offsetSec: 0.0 };
}

/**
 * Converts high-level timeline beats into timed ElevenLabs sound cues.
 */
export function buildElevenLabsCuePlan({
  duration,
  beats = [],
  format = 'default',
  mode = '',
  topic = '',
  voiceEnabled = false,
}) {
  const safeDuration = Math.max(1, Number(duration) || 10);
  const resolvedMode = resolveElevenLabsSoundMode(format, mode);
  const list = Array.isArray(beats) ? beats : [];
  const planned = [];

  const palette = pickSfxPalette({ topic, format });
  const usedTags = new Set();

  if (resolvedMode === 'talkingHead') {
    // EDITOR / TALKING HEAD: Context-first & intentionally sparse (sfx-director 5 Laws).
    // One locked palette per video, unique physical sources, zero banned stock phrases.
    let lastTime = -2;
    let lastPrompt = '';
    const maxCues = getMaxSfxShotsForDuration(safeDuration, true);
    const hasExplicitAny = list.some((b) => Array.isArray(b?.sfxCues) && b.sfxCues.length > 0);

    for (let i = 0; i < list.length && planned.length < maxCues; i++) {
      const b = list[i];
      if (Array.isArray(b?.sfxCues) && b.sfxCues.length === 0) continue; // preserve intentional silence on speaking cuts

      const bStart = typeof b?.start === 'number' ? b.start : i * (safeDuration / Math.max(1, list.length));
      const bEnd = typeof b?.end === 'number' ? b.end : (i + 1) * (safeDuration / Math.max(1, list.length));
      const beatDur = Math.max(0.4, bEnd - bStart);
      const explicitList = Array.isArray(b?.sfxCues) ? b.sfxCues.filter((c) => c && (c.query || c.prompt)).slice(0, 1) : [];

      if (explicitList.length === 0) {
        const isFirstOrLast = i === 0 || i === list.length - 1;
        if (hasExplicitAny || (!isFirstOrLast && i % 2 !== 0)) continue;
      }

      const rawExp = explicitList[0];
      const spec = rawExp
        ? (() => {
            const cat = String(rawExp.category || 'text_pop').toLowerCase();
            const fnKey = /whoosh|transition/.test(cat)
              ? 'transition_whoosh'
              : /opener|hit/.test(cat)
              ? 'opener_hit'
              : /end|ding|resolve/.test(cat)
              ? 'ending_tail'
              : /stat|count|money/.test(cat)
              ? 'stat_reveal'
              : /ui|tap|click/.test(cat)
              ? 'ui_tap'
              : 'text_pop';
            const fresh = ensureFreshSfxPrompt(rawExp.query || rawExp.prompt, { palette, fnKey, usedTags, variantIdx: i });
            return {
              text: fresh.prompt,
              durationSeconds: Number(rawExp.durationSec || rawExp.durationSeconds) || fresh.durationSec,
              role: cat,
              anchor: rawExp.anchor || fresh.anchor,
              hpfHz: Number(rawExp.hpfHz) || fresh.hpfHz,
              sourceTag: rawExp.sourceTag || fresh.sourceTag,
              eventId: rawExp.eventId || b?.eventId,
              offsetSec: typeof rawExp.offsetSec === 'number' ? rawExp.offsetSec : 0.04,
            };
          })()
        : { ...inferTalkingHeadPrompt(b, i, palette, usedTags), offsetSec: 0.04, eventId: b?.eventId };

      const clampedOffset = Math.min(Math.max(0, spec.offsetSec || 0), Math.max(0, beatDur - 0.12));
      const at = Math.max(0, Math.min(safeDuration - 0.3, Number((bStart + clampedOffset).toFixed(2))));
      if (lastTime >= 0 && at - lastTime < 1.6) continue;
      if (spec.text === lastPrompt && list.length > 2 && lastTime >= 0 && at - lastTime < 4.0) continue;

      lastTime = at;
      lastPrompt = spec.text;
      const isWhoosh = spec.anchor === 'peak' || /whoosh|transition/.test(String(spec.role || ''));
      planned.push({
        prompt: spec.text,
        moment_s: at,
        durationSeconds: Math.max(0.5, Math.min(spec.durationSeconds * 1.4, Math.max(0.5, safeDuration - at))),
        promptInfluence: isWhoosh ? 0.38 : 0.55,
        loop: false,
        gainDb: isWhoosh ? -14.0 : -16.5,
        anchor: spec.anchor || 'onset',
        hpfHz: spec.hpfHz || 120,
        sourceTag: spec.sourceTag || '',
        eventId: spec.eventId || b?.eventId || `ov-${i + 1}`,
        role: spec.role,
        beatIndex: i,
        palette: palette.name,
      });
    }
    return { mode: resolvedMode, palette: palette.name, cues: planned };
  }

  // ANIMATION MODE: Duration-scaled multi-section + transition SFX (never 8 cues on short 5s-10s reels)
  const maxTotalCues = getMaxSfxShotsForDuration(safeDuration, false);
  const envPrompt = inferAnimationEnvironmentPrompt(topic, list, format);
  if (envPrompt && safeDuration >= 3 && maxTotalCues >= 2) {
    planned.push({
      prompt: envPrompt,
      moment_s: 0.0,
      durationSeconds: Math.min(22, safeDuration),
      promptInfluence: 0.45,
      loop: true,
      gainDb: voiceEnabled ? -29.0 : -19.5,
      role: 'ambience',
      beatIndex: 0,
    });
  }

  let lastFgTime = -1;
  let lastFgPrompt = '';
  const remainingBudget = Math.max(1, maxTotalCues - planned.length);
  // Spread selected beat indices evenly across the full timeline when beats exceed cue budget
  const beatIndicesToScore =
    list.length <= remainingBudget
      ? list.map((_, idx) => idx)
      : Array.from({ length: remainingBudget }, (_, k) =>
          Math.min(list.length - 1, Math.round((k * (list.length - 1)) / Math.max(1, remainingBudget - 1)))
        ).filter((val, idx, arr) => arr.indexOf(val) === idx);

  for (let pickIdx = 0; pickIdx < beatIndicesToScore.length; pickIdx++) {
    const i = beatIndicesToScore[pickIdx];
    const reservedRemainingBeats = beatIndicesToScore.length - 1 - pickIdx;
    if (planned.length >= maxTotalCues) break;
    const b = list[i];
    if (Array.isArray(b?.sfxCues) && b.sfxCues.length === 0) continue; // preserve intentional silence

    const bStart = typeof b?.start === 'number' ? b.start : i * (safeDuration / Math.max(1, list.length));
    const bEnd = typeof b?.end === 'number' ? b.end : (i + 1) * (safeDuration / Math.max(1, list.length));
    const beatDur = Math.max(0.5, bEnd - bStart);

    const cueEntries = Array.isArray(b?.sfxCues) && b.sfxCues.length > 0 ? b.sfxCues.slice(0, 2) : [null];
    let hasTransitionNearEnd = false;
    for (let cuePos = 0; cuePos < cueEntries.length; cuePos++) {
      const rawCue = cueEntries[cuePos];
      if (planned.length >= maxTotalCues - (cuePos > 0 ? reservedRemainingBeats : 0)) break;
      const spec = (rawCue?.query || rawCue?.prompt)
        ? {
            text: String(rawCue.query || rawCue.prompt).trim(),
            durationSeconds:
              Number(rawCue.durationSec || rawCue.durationSeconds) ||
              (rawCue.category === 'foley' || rawCue.category === 'hard' ? 1.5 : 1.0),
            role: rawCue.category || 'ai_cue',
            offsetSec: typeof rawCue.offsetSec === 'number' ? rawCue.offsetSec : 0.05,
          }
        : inferAnimationCuePrompt(b, i);

      const safeOffset = Math.min(Math.max(0, spec.offsetSec || 0), Math.max(0, beatDur - 0.12));
      if (safeOffset >= beatDur - 0.45 && /whoosh|swish|swipe|transition|design/i.test(`${spec.text} ${spec.role}`)) {
        hasTransitionNearEnd = true;
      }
      const at = Math.max(0, Math.min(safeDuration - 0.25, Number((bStart + safeOffset).toFixed(2))));
      if (lastFgTime >= 0 && at - lastFgTime < 0.28) continue;
      if (spec.text === lastFgPrompt && list.length > 2 && lastFgTime >= 0 && at - lastFgTime < 3.5) continue;

      lastFgTime = at;
      lastFgPrompt = spec.text;
      const isMinuteBeat = spec.durationSeconds <= 0.45;
      planned.push({
        prompt: spec.text,
        moment_s: at,
        durationSeconds: Math.max(0.5, Math.min(spec.durationSeconds, Math.max(0.5, safeDuration - at))),
        ...(isMinuteBeat ? { trimSeconds: Math.max(0.22, Number(spec.durationSeconds) || 0.35) } : {}),
        promptInfluence: 0.65,
        loop: false,
        gainDb: voiceEnabled ? (isMinuteBeat ? -20.5 : -17.0) : (isMinuteBeat ? -12.0 : -8.5),
        role: spec.role,
        beatIndex: i,
      });
    }

    // Add at most 1 subtle intra-beat micro-accent only if remaining picks still have 1 slot each
    const mbList = Array.isArray(b?.motionBeats) ? b.motionBeats : [];
    if (mbList.length > 0 && planned.length + reservedRemainingBeats < maxTotalCues) {
      const mb = mbList[0];
      const mbOff = Number(mb?.startSec);
      if (Number.isFinite(mbOff) && mbOff >= 0.35 && mbOff <= beatDur - 0.18) {
        const mbAt = Math.max(0, Math.min(safeDuration - 0.25, Number((bStart + mbOff).toFixed(2))));
        if (lastFgTime < 0 || Math.abs(mbAt - lastFgTime) >= 0.45) {
          lastFgTime = mbAt;
          const microPick = pickFreshPaletteVariant(palette, 'ui_tap', usedTags, i + 11);
          planned.push({
            prompt: `${microPick.prompt}, ${SFX_SAFETY_SUFFIX}`,
            moment_s: mbAt,
            durationSeconds: 0.5,
            trimSeconds: 0.28,
            promptInfluence: 0.55,
            loop: false,
            anchor: 'onset',
            hpfHz: microPick.hpfHz || 140,
            gainDb: voiceEnabled ? -21.5 : -13.5,
            role: 'minute_beat',
            beatIndex: i,
          });
        }
      }
    }

    // Scene-to-scene transition cue only while remaining picks still have their primary slot
    if (i < list.length - 1 && !hasTransitionNearEnd && beatDur >= 1.6 && planned.length + reservedRemainingBeats < maxTotalCues) {
      const transAt = Math.max(0, Math.min(safeDuration - 0.25, Number((bEnd - 0.18).toFixed(2))));
      if (lastFgTime < 0 || Math.abs(transAt - lastFgTime) >= 0.5) {
        lastFgTime = transAt;
        const transPick = pickFreshPaletteVariant(palette, 'transition_whoosh', usedTags, i);
        planned.push({
          prompt: `${transPick.prompt}, ${SFX_SAFETY_SUFFIX}`,
          moment_s: transAt,
          durationSeconds: Math.max(0.6, transPick.durationSec || 0.75),
          trimSeconds: 0.55,
          promptInfluence: 0.38,
          loop: false,
          anchor: 'peak',
          hpfHz: transPick.hpfHz || 120,
          gainDb: voiceEnabled ? -19.5 : -11.5,
          role: 'transition',
          beatIndex: i,
        });
      }
    }
  }

  return { mode: resolvedMode, cues: planned.slice(0, maxTotalCues) };
}

async function runWithConcurrency(items, concurrency, worker) {
  const results = new Array(items.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await worker(items[idx], idx);
    }
  });
  await Promise.all(workers);
  return results;
}

/**
 * Generates ElevenLabs SFX v3 clips for each planned cue and mixes them onto a
 * single 48kHz stereo WAV timeline via FFmpeg.
 */
export async function renderTimelineSoundtrackWithElevenLabs({
  duration,
  beats = [],
  format = 'default',
  mode = '',
  topic = '',
  voiceEnabled = false,
  outputPath,
}) {
  if (!isElevenLabsSfxConfigured()) {
    return { success: false, error: 'ELEVENLABS_API_KEY not configured' };
  }

  const safeDuration = Math.max(1, Number(duration) || 10);
  const initialMode = resolveElevenLabsSoundMode(format, mode);

  // Pipeline A Animation Mode: 3-layer (BED + ACTION + ACCENT) soundtrack via ElevenLabs SFX v3 + sfx_tool.py
  if (initialMode === 'animation') {
    try {
      const animRes = await renderAnimationThreeLayerSoundtrack({
        duration: safeDuration,
        beats,
        format,
        topic,
        voiceEnabled,
        outputPath,
        cacheDir: CACHE_DIR,
        generateSfxClipFile,
      });
      if (animRes?.success && animRes.file && fs.existsSync(animRes.file)) {
        return animRes;
      }
      if (animRes?.fallbackNeeded) {
        console.warn('[ELEVENLABS-SFX] sfx_tool.py animation mix unavailable, using Node FFmpeg ElevenLabs mixer:', animRes.error || '');
      }
    } catch (animErr) {
      console.warn('[ELEVENLABS-SFX] 3-layer animation mixer warning, using Node FFmpeg ElevenLabs mixer:', animErr?.message);
    }
  }

  const { mode: resolvedMode, cues } = buildElevenLabsCuePlan({
    duration: safeDuration,
    beats,
    format,
    mode,
    topic,
    voiceEnabled,
  });

  if (!cues.length) {
    return { success: false, error: 'No ElevenLabs SFX cues planned for timeline' };
  }

  const rawClips = await runWithConcurrency(cues, 4, async (cue) => {
    try {
      const { filePath, cached } = await generateSfxClipFile({
        text: cue.prompt,
        durationSeconds: cue.durationSeconds,
        promptInfluence: cue.promptInfluence,
        loop: cue.loop,
        returnMeta: true,
      });
      const anchors = cue.role === 'ambience' ? { onsetSec: 0, peakSec: 0 } : await detectClipAnchors(filePath);
      const transientOffsetSec = cue.anchor === 'peak' ? anchors.peakSec : anchors.onsetSec;
      return { ...cue, filePath, cached, transientOffsetSec };
    } catch (cueErr) {
      console.warn(`[ELEVENLABS-SFX] Skipping failed/timed-out cue "${cue.prompt?.slice(0, 48)}":`, cueErr?.message);
      return null;
    }
  });
  const resolvedClips = rawClips.filter((c) => c && c.filePath && fs.existsSync(c.filePath));
  if (!resolvedClips.length) {
    return { success: false, error: 'All ElevenLabs SFX cues failed or timed out' };
  }

  const apiCalls = resolvedClips.filter((c) => !c.cached).length;
  const cacheHits = resolvedClips.length - apiCalls;
  const estimatedUsd = +(apiCalls * 0.01).toFixed(4);
  const estimatedInr = +(estimatedUsd * 96).toFixed(2);
  const equivalentTokens = apiCalls * 750;

  const targetWav =
    outputPath || path.join(os.tmpdir(), `elevenlabs-sfx-${crypto.randomBytes(6).toString('hex')}.wav`);
  fs.mkdirSync(path.dirname(targetWav), { recursive: true });

  // Input 0: clean silent stereo bed for exact reel duration
  const ffArgs = [
    '-y',
    '-f', 'lavfi',
    '-t', safeDuration.toFixed(3),
    '-i', 'anullsrc=channel_layout=stereo:sample_rate=48000',
  ];

  const filterParts = [];
  const mixInputs = ['[0:a]'];

  resolvedClips.forEach((clip, idx) => {
    const inputIdx = idx + 1;
    if (clip.role === 'ambience' && safeDuration > clip.durationSeconds) {
      ffArgs.push('-stream_loop', '-1', '-t', safeDuration.toFixed(3), '-i', clip.filePath);
    } else {
      ffArgs.push('-i', clip.filePath);
    }

    // Place each cue at hitTime minus its onset/peak anchor offset; keep speech lane clean via HPF
    const alignedMomentSec = Math.max(0, (Number(clip.moment_s) || 0) - (Number(clip.transientOffsetSec) || 0));
    const delayMs = Math.max(0, Math.round(alignedMomentSec * 1000));
    const fadeOutStart = Math.max(0.2, safeDuration - 0.6).toFixed(2);
    const hpfPipe = clip.hpfHz && clip.hpfHz >= 40 ? `,highpass=f=${Math.round(clip.hpfHz)}` : '';
    const trimPipe = clip.trimSeconds
      ? `,atrim=0:${clip.trimSeconds.toFixed(2)},afade=t=out:st=${Math.max(0.05, clip.trimSeconds - 0.08).toFixed(2)}:d=0.08`
      : '';
    const chain =
      clip.role === 'ambience'
        ? `[${inputIdx}:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,atrim=0:${safeDuration.toFixed(3)},afade=t=in:st=0:d=0.45,afade=t=out:st=${fadeOutStart}:d=0.55,volume=${clip.gainDb}dB[c${idx}]`
        : `[${inputIdx}:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo${hpfPipe}${trimPipe},volume=${clip.gainDb}dB,adelay=${delayMs}|${delayMs}[c${idx}]`;

    filterParts.push(chain);
    mixInputs.push(`[c${idx}]`);
  });

  filterParts.push(
    `${mixInputs.join('')}amix=inputs=${mixInputs.length}:duration=first:dropout_transition=0:normalize=0,alimiter=limit=0.92[aout]`
  );

  ffArgs.push(
    '-filter_complex', filterParts.join(';'),
    '-map', '[aout]',
    '-t', safeDuration.toFixed(3),
    '-ar', '48000',
    '-ac', '2',
    '-c:a', 'pcm_s16le',
    targetWav
  );

  await new Promise((resolve, reject) => {
    const proc = spawn('ffmpeg', ffArgs);
    let stderr = '';
    const timer = setTimeout(() => {
      try { proc.kill('SIGKILL'); } catch {}
      reject(new Error('FFmpeg ElevenLabs SFX mix timed out'));
    }, 45000);
    proc.stderr.on('data', (d) => { stderr += d.toString(); });
    proc.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    proc.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0 && fs.existsSync(targetWav) && fs.statSync(targetWav).size > 200) {
        resolve();
      } else {
        reject(new Error(`FFmpeg ElevenLabs SFX mix failed (${code}): ${stderr.slice(-300)}`));
      }
    });
  });

  return {
    success: true,
    file: targetWav,
    cues: resolvedClips.map((c) => ({
      sound: c.prompt,
      moment_s: c.moment_s,
      aligned_s: +Math.max(0, (Number(c.moment_s) || 0) - (Number(c.transientOffsetSec) || 0)).toFixed(3),
      transientOffsetSec: Number(c.transientOffsetSec) || 0,
      role: c.role,
      beatIndex: c.beatIndex,
      eventId: c.eventId || `ov-${(Number(c.beatIndex) || 0) + 1}`,
      gain_db: c.gainDb,
      engine: MODEL_ID,
    })),
    count: resolvedClips.length,
    preset: resolvedMode === 'talkingHead' ? 'talking-head-elevenlabs' : 'animation-elevenlabs',
    mode: resolvedMode,
    engine: 'elevenlabs-sfx-v3',
    usage: {
      apiCalls,
      cacheHits,
      cuesCount: resolvedClips.length,
      promptTokens: Math.round(equivalentTokens * 0.35),
      completionTokens: Math.round(equivalentTokens * 0.65),
      totalTokens: equivalentTokens,
      estimatedUsd,
      estimatedInr,
      estimated: true,
    },
    credits: [],
  };
}

