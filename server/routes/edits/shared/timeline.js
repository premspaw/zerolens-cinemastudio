// ─────────────────────────────────────────────────────────────────────────────
// SHARED TIMELINE ENGINE — Pipeline A (template-free)
// Timeline, cue sheet, captions (SRT), language detection, fact-check and
// storyboard analysis. Every Spark template uses these; no template logic here.
// ─────────────────────────────────────────────────────────────────────────────
import { inferDomainAndSeedFromPrompt } from '../../clayPipelineRenderer.js';
import { resolveClayHeroKey } from '../templates/clay3d/clayHeroes.js';

export const PIPELINE_A_FPS = 30;

const PIPELINE_A_STOPWORDS = new Set('the a an and or of to in is are was were be been it its this that with for on as at by from how why what when who your you our we they them then than so such into about over under more most can will just'.split(' '));

export function buildPipelineATimeline(beats = [], duration = 15) {
  return {
    duration: Number(duration) || 15,
    fps: PIPELINE_A_FPS,
    beats: (beats || []).map((b, i) => ({
      id: b.id ?? i + 1,
      start: Number(b.start) || 0,
      end: Number(b.end) || 0,
    })),
  };
}

export function snapTime30(t = 0) {
  return +(Math.round((Number(t) || 0) * PIPELINE_A_FPS) / PIPELINE_A_FPS).toFixed(3);
}

function mapSoundIdToClayCue(soundId = '', query = '', category = '') {
  const s = `${soundId} ${query} ${category}`.toLowerCase();
  if (/boing|spring|bounce/.test(s)) return 'boing';
  if (/counter|tick_rise|mallet|glock|coin/.test(s)) return 'counter';
  if (/sparkle|shimmer|chime|magic|aura/.test(s)) return 'sparkle';
  if (/burst|chord|fanfare|tada/.test(s)) return 'burst';
  if (/crack|snap|break|glitch/.test(s)) return 'crack';
  if (/tick|click|tap|typing/.test(s)) return 'tick';
  if (/whoosh|gust|swish|swipe|fly|wind/.test(s)) return 'whoosh';
  if (/thud|impact|punch|knock|land|drop|deep|blast/.test(s)) return 'thud';
  return 'pop';
}

export function buildCueSheet(beats = []) {
  const cues = [];
  for (const beat of beats || []) {
    const start = Number(beat.start) || 0;
    for (const cue of Array.isArray(beat.sfxCues) ? beat.sfxCues : []) {
      const snappedTime = snapTime30(start + (Number(cue.offsetSec) || 0));
      const clayCue = cue.cue || mapSoundIdToClayCue(cue.soundId, cue.query, cue.category);
      const gainDb = typeof cue.gainDb === 'number' ? cue.gainDb : -9;
      const linearGain = +(Math.min(1.0, Math.max(0.1, Math.pow(10, gainDb / 20)))).toFixed(2);
      cues.push({
        t: snappedTime,
        time: snappedTime,
        cue: clayCue,
        gain: linearGain,
        beatId: beat.id,
        kind: cue.category || 'foley',
        soundId: cue.soundId || clayCue,
        query: cue.query || cue.soundId || clayCue,
        gainDb,
        reason: cue.reason || '',
      });
    }
    // Every beat gets an ambience/bed cue (contract §2) — a quiet bed when
    // the storyboard did not name a specific ambience.
    const ambienceQuery = beat.sound?.ambience && String(beat.sound.ambience).toLowerCase() !== 'none'
      ? String(beat.sound.ambience)
      : 'soft room tone bed';
    const snappedAmbTime = snapTime30(start);
    cues.push({
      t: snappedAmbTime,
      time: snappedAmbTime,
      cue: 'amb_studio',
      gain: 0.12,
      beatId: beat.id,
      kind: 'ambience',
      soundId: '',
      query: ambienceQuery,
      gainDb: -18,
      reason: 'Scene ambience bed',
    });
  }
  return cues.sort((a, b) => a.time - b.time);
}

function srtTime(sec = 0) {
  const ms = Math.round(Math.max(0, sec) * 1000);
  const h = Math.floor(ms / 3600000); const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000); const r = ms % 1000;
  const p = (n, l = 2) => String(n).padStart(l, '0');
  return `${p(h)}:${p(m)}:${p(s)},${p(r, 3)}`;
}

export function buildCaptionsSrt(beats = []) {
  return (beats || [])
    .filter((b) => String(b.script || b.text || '').trim())
    .map((b, i) => `${i + 1}\n${srtTime(b.start)} --> ${srtTime(b.end)}\n${String(b.script || b.text).trim()}\n`)
    .join('\n');
}

export function detectTextLanguage(text = '') {
  const s = String(text || '');
  if (/[ऀ-ॿ]/.test(s)) return 'hi';
  if (/[஀-௿]/.test(s)) return 'ta';
  if (/[ఀ-౿]/.test(s)) return 'te';
  if (/[ಀ-೿]/.test(s)) return 'kn';
  if (/[ഀ-ൿ]/.test(s)) return 'ml';
  if (/[一-鿿]/.test(s)) return 'zh';
  if (/[぀-ヿ]/.test(s)) return 'ja';
  if (/[؀-ۿ]/.test(s)) return 'ar';
  return 'en';
}

export const NUMERIC_RX = /\d[\d,]*(?:\.\d+)?\s*(?:%|percent|crore|lakh|million|billion|trillion|thousand|k|m|bn|rs\.?|inr|usd|\$|€|£|years?|yrs|days?|hours?|hrs|minutes?|mins|seconds?|secs|times|x)?/gi;

export function factCheckStoryboardText(text = '', sourceText = '') {
  const srcStr = String(sourceText || '');
  const sourceNumbers = new Set((srcStr.match(NUMERIC_RX) || []).map((n) => n.replace(/[\s,]/g, '').toLowerCase()));
  // Also map Chinese numerals / common small written counts present in bilingual sources (一..十 -> 1..10, 二〇二六 -> 2026)
  const zhDigitMap = { '〇': '0', '零': '0', '一': '1', '二': '2', '三': '3', '四': '4', '五': '5', '六': '6', '七': '7', '八': '8', '九': '9' };
  const normalizedZhDigits = srcStr.replace(/[〇零一二三四五六七八九]+/g, (seq) => [...seq].map((ch) => zhDigitMap[ch] ?? ch).join(''));
  for (const m of normalizedZhDigits.match(NUMERIC_RX) || []) {
    sourceNumbers.add(m.replace(/[\s,]/g, '').toLowerCase());
  }
  if (/十/.test(srcStr)) sourceNumbers.add('10');
  // Always allow small structural step/pillar counts (1..4) when the source has numbered sections (一、二、三、四)
  if (/[一二三四]、/.test(srcStr)) {
    ['1', '2', '3', '4'].forEach((d) => sourceNumbers.add(d));
  }
  const claims = [];
  const cleaned = String(text || '').replace(NUMERIC_RX, (match) => {
    const key = match.replace(/[\s,]/g, '').toLowerCase();
    const bareDigits = match.match(/\d[\d,.]*/)?.[0]?.replace(/,/g, '') || '';
    const supported = sourceNumbers.has(key) || (bareDigits && sourceNumbers.has(bareDigits));
    claims.push({ text: match.trim(), status: supported ? 'verified' : 'unsupported', source: supported ? 'user-input' : null });
    return supported ? match : '';
  }).replace(/\s{2,}/g, ' ').replace(/\s+([.,!?])/g, '$1').trim();
  return { text: cleaned || String(text || ''), claims };
}

export function buildStoryboardAnalysis(beats = [], prompt = '', durationNum = 10) {
  const words = String(prompt || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((w) => w.length > 3 && !PIPELINE_A_STOPWORDS.has(w));
  const freq = new Map();
  for (const w of words) freq.set(w, (freq.get(w) || 0) + 1);
  const keywords = [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([w]) => w);
  const firstNumberMatch = String(prompt || '').match(NUMERIC_RX)?.[0]?.trim() || null;
  let parsedNumber = null;
  if (firstNumberMatch) {
    const numVal = parseFloat(firstNumberMatch.replace(/,/g, ''));
    const unitPart = firstNumberMatch.replace(/[\d,.\s]+/, '').trim();
    if (Number.isFinite(numVal)) {
      parsedNumber = { value: numVal, unit: unitPart, label: keywords[0] || 'metric' };
    }
  }
  const { domain, seed, mood, world } = inferDomainAndSeedFromPrompt(prompt || beats?.[0]?.visualDesc || '');
  const beatItems = (beats || []).map((b, idx) => {
    const bWords = String(b.headline || b.script || '').trim().split(/\s+/).filter(Boolean);
    return {
      idea: String(b.headline || `Beat ${idx + 1}`),
      vo_text: String(b.script || ''),
      keyword: bWords[bWords.length - 1] || keywords[idx] || 'KEY',
      metaphor_object: resolveClayHeroKey(b.heroKey, b.visualDesc, b.headline, b.script),
    };
  });
  const factItems = (beats || [])
    .map((b) => String(b.script || '').trim())
    .filter(Boolean)
    .map((claim) => ({ claim, source_url: 'user-input' }));

  return {
    topic: String(prompt || beats?.[0]?.headline || 'Clay Reel').slice(0, 120),
    domain,
    language: detectTextLanguage(prompt),
    emotion: 'curiosity',
    hook: String(beats?.[0]?.headline || beats?.[0]?.script || prompt || 'Watch closely'),
    beats: (beats || []).map((b) => b.role || b.label || ''),
    beatItems,
    number: parsedNumber,
    facts: (beats || []).map((b) => String(b.script || '')).filter(Boolean),
    factItems,
    hero: {
      object: resolveClayHeroKey(beats?.[0]?.heroKey, beats?.[0]?.visualDesc, beats?.[0]?.headline, beats?.[0]?.script),
      personality: 'curious',
    },
    world,
    palette_seed: seed,
    mood,
    duration_target: Number(durationNum) || 10,
    keyNumber: firstNumberMatch,
    keywords,
    heroIdea: beats?.[0]?.visualDesc || beats?.[0]?.headline || '',
  };
}

export function validateAnalysisJson(analysis = {}) {
  const errors = [];
  const validDomains = new Set(['heritage', 'food', 'health', 'money', 'space', 'nature', 'tech', 'mind', 'sport', 'education', 'weather', 'other']);
  const validMoods = new Set(['warm', 'cool', 'night', 'fresh', 'pastel']);
  if (!analysis || typeof analysis !== 'object') {
    return { valid: false, errors: ['AnalysisJSON must be an object'] };
  }
  if (!String(analysis.topic || '').trim()) errors.push('Missing topic');
  if (!validDomains.has(analysis.domain)) errors.push(`Invalid domain: ${analysis.domain}`);
  if (!validMoods.has(analysis.mood)) errors.push(`Invalid mood: ${analysis.mood}`);
  if (!/^#[0-9A-Fa-f]{6}$/.test(String(analysis.palette_seed || ''))) errors.push('Invalid palette_seed hex');
  if (!analysis.hero || !String(analysis.hero.object || '').trim()) errors.push('Missing hero.object');
  const beatArr = Array.isArray(analysis.beatItems) ? analysis.beatItems : Array.isArray(analysis.beats) ? analysis.beats : [];
  if (beatArr.length === 0) errors.push('AnalysisJSON requires at least 1 beat');
  return { valid: errors.length === 0, errors };
}

// Word-timing builders (used by voiceover + storyteller captions)
export function buildEvenWordTimestamps(text = '', totalDuration = 15) {
  const words = String(text || '')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
  if (words.length === 0) return [];
  const step = totalDuration / words.length;
  // Honesty (Pipeline A A0): evenly-spread words are ESTIMATES, never a
  // precision timing source. Callers must check `estimated`.
  return words.map((w, idx) => ({
    word: w,
    start: +(idx * step).toFixed(2),
    end: +Math.min(totalDuration, (idx + 1) * step).toFixed(2),
    estimated: true,
    method: 'even-estimate',
  }));
}

export function buildSegmentWordTimestamps(segments = []) {
  // Anchor words to the transcriber's REAL segment boundaries; only the
  // distribution inside a segment is estimated.
  const out = [];
  for (const seg of Array.isArray(segments) ? segments : []) {
    const start = Number(seg?.start);
    const end = Number(seg?.end);
    const text = String(seg?.text || '').trim();
    if (!text || !Number.isFinite(start) || !Number.isFinite(end) || end <= start) continue;
    const words = text.split(/\s+/).filter(Boolean);
    const step = (end - start) / Math.max(1, words.length);
    words.forEach((w, idx) => {
      out.push({
        word: w,
        start: +(start + idx * step).toFixed(2),
        end: +(start + (idx + 1) * step).toFixed(2),
        estimated: true,
        method: 'segment-estimate',
      });
    });
  }
  return out;
}
