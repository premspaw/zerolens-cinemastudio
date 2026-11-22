// ─────────────────────────────────────────────────────────────────────────────
// SFX DIRECTOR (scene → cue sheet) + render de-duplication.
//
// Applies the `sfx-director` skill method (.agents/skills/sfx-director) BEFORE the
// Earshot/Openverse/sfx-kit renderer runs:
//   1. read the scene (space, actions, surfaces, emotion)
//   2. plan layers (ambience bed only when the place demands it, then at most
//      two concrete foley / hard-effect / designed cues)
//   3. hand the renderer precise, concrete search queries instead of raw
//      marketing copy ("HOOK", "energy", "grow your brand") that matched nothing.
// The renderer reads `beat.sfxCues[].query` + `beat.sound` as extra scene context.
//
// It also guarantees that identical requests render ONCE: a content-hash cache
// plus in-flight de-duplication, so the same reel never gets two different
// SFX tracks (the "generated twice" problem).
// ─────────────────────────────────────────────────────────────────────────────
import crypto from 'crypto';

const CACHE_MAX = 40;
const cache = new Map(); // key -> result
const inflight = new Map(); // key -> Promise<result>

export function sfxRequestKey({ duration, beats, format, mode, topic, voiceEnabled }) {
  const slim = (Array.isArray(beats) ? beats : []).map((b) => ({
    s: b?.start,
    e: b?.end,
    h: b?.headline,
    t: b?.script,
    v: b?.visualDesc,
    m: b?.motion,
  }));
  return crypto
    .createHash('sha1')
    .update(JSON.stringify({ d: Math.round(Number(duration) * 10), slim, format, mode, voiceEnabled: Boolean(voiceEnabled), topic: String(topic || '').trim() }))
    .digest('hex');
}

/** Run `render` once per key; concurrent identical callers share the same promise. */
export async function renderOnce(key, render, { force = false, timeoutMs = 90000 } = {}) {
  if (!force && cache.has(key)) return { ...cache.get(key), cached: true };
  if (!force && inflight.has(key)) return inflight.get(key);
  const p = (async () => {
    let timer = null;
    try {
      const out = await Promise.race([
        render(),
        new Promise((resolve) => {
          timer = setTimeout(() => resolve({ success: false, error: 'SFX render timed out' }), timeoutMs);
        }),
      ]);
      if (out?.success) {
        // `file` points at a shared "latest" wav that the next render overwrites -
        // cache only the self-contained data URL so a cache hit can never replay another reel's audio.
        cache.set(key, { ...out, file: undefined });
        while (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value);
      }
      return out;
    } finally {
      if (timer) clearTimeout(timer);
      inflight.delete(key);
    }
  })();
  inflight.set(key, p);
  return p;
}

const ANIMATION_SYSTEM_PROMPT = `You are an AI animation sound designer (SFX Director) producing cues for ElevenLabs SFX v3 following the sfx-director skill.
Core Rules (ANIMATION — Physical-Source, Palette-Locked, Duration-Scaled Sound Design):
1. Pick ONE cohesive palette for the entire video (Glass & Air, Analog Tape & Paper, Digital Glitch, Organic Foley, Cinematic Low, Liquid & Rubber, Kinetic Synth, or Anime Impact) and repeat its signature texture words across cues.
2. NEVER use banned stock words ("whoosh", "swoosh", "swish", "cinematic whoosh", "epic riser", "tension riser", "pop sound", "ui click", "ding", "notification sound"). Always write a PHYSICAL SOURCE + GESTURE + TEXTURE + SHAPE (e.g., "a silk ribbon snapped through the air left to right, soft, fast, rising then falling" or "a tiny soap bubble popping on glass, bright, no reverb tail") ending with ", isolated sound effect, no music, no speech, no background noise, dry, starts immediately".
3. Never reuse the same physical source twice in one video.
4. Strictly respect the duration-scaled MAX total SFX cues budget specified in the prompt.
5. Choose the highest-impact timestamps (offsetSec) evenly across the scenes (opening arrival, key visual action/reveal, scene transition peak).
6. Carry continuous spatial ambience in "ambience" ONLY when the physical setting clearly has environmental sound (ocean, rain, wind, forest, street, fire, space) and budget allows; otherwise "".
7. Honor explicit user cues and explicit empty arrays.

Return ONLY JSON:
{
  "concept": "palette name + one line sound direction",
  "palette": "Glass & Air",
  "scenes": [
    {
      "i": 0,
      "ambience": "",
      "cues": [
        {
          "layer": "foley|hard|design",
          "anchor": "onset|peak",
          "sourceTag": "silk-ribbon",
          "query": "a silk ribbon snapped through the air left to right, soft, fast, isolated sound effect, no music, no speech, no background noise, dry, starts immediately",
          "offsetSec": 0.1,
          "durationSec": 0.8,
          "reason": "visible action / transition marker"
        }
      ]
    }
  ]
}`;

const TALKING_HEAD_SYSTEM_PROMPT = `You are an AI talking-head SFX Director producing cues for ElevenLabs SFX v3 following the sfx-director skill (5 Laws).
Core Rules (TALKING HEAD EDITOR — Context-First, Sparse, Voice-First):
1. No anchor, no sound: every cue is tied to one real visual/edit event (opener, cutaway/overlay reveal, key stat/number, or ending). Routine speaking cuts MUST return "cues": [].
2. Protect the voice: leave at least 40% of the video bare; NEVER put risers or impacts over speech; keep cues dry, short (0.5–1.0s), and out of the vocal mid-range.
3. Fresh, not stock: pick ONE cohesive palette (Glass & Air, Analog Tape & Paper, Digital Glitch, Organic Foley, Cinematic Low, Kinetic Synth, Anime Impact). NEVER write banned stock words ("whoosh", "swoosh", "swish", "cinematic riser", "pop sound", "ui click", "ding", "notification sound"). Always describe a physical object + gesture + texture ending with ", isolated sound effect, no music, no speech, no background noise, dry, starts immediately".
4. Never repeat the same physical source for two transitions in one video.
5. Honor explicit user cues and explicit empty arrays.

Return ONLY JSON:
{
  "concept": "palette name + sparse context-led direction",
  "palette": "Glass & Air",
  "scenes": [
    {
      "i": 0,
      "ambience": "",
      "cues": [
        {
          "layer": "design|foley",
          "anchor": "onset|peak",
          "sourceTag": "glass-bubble",
          "query": "a tiny soap bubble popping on glass, bright, no reverb tail, isolated sound effect, no music, no speech, no background noise, dry, starts immediately",
          "offsetSec": 0.0,
          "durationSec": 0.55,
          "reason": "why this structural moment needs a single sound"
        }
      ]
    }
  ]
}`;

/**
 * Adds scene-matched `sfxCues` / `sound` to each beat. Never throws: on any
 * failure the original beats are returned unchanged (renderer falls back to its
 * own rules).
 */
export async function planSceneSoundCues({ topic = '', beats = [], duration = 0, format = '', mode = '', callLLM, parseJson }) {
  if (!Array.isArray(beats) || beats.length === 0 || typeof callLLM !== 'function') return { beats, concept: '' };
  const isTalkingHead =
    String(mode || '').toLowerCase() === 'talkinghead' ||
    /talkinghead|studioedit|scriptroom|podcast|interview|hormozi|yapping/i.test(String(format || ''));
  const inferredDuration = Math.max(
    1,
    Number(duration) ||
      Number(beats[beats.length - 1]?.end) ||
      beats.reduce((acc, b) => acc + Math.max(0.5, (Number(b?.end) || 0) - (Number(b?.start) || 0)), 0) ||
      10
  );
  const maxTotalCues = isTalkingHead
    ? (inferredDuration <= 8 ? 1 : inferredDuration <= 20 ? 2 : inferredDuration <= 40 ? 3 : 4)
    : (inferredDuration <= 6 ? 2 : inferredDuration <= 12 ? 2 : inferredDuration <= 25 ? 3 : inferredDuration <= 42 ? 4 : 5);
  try {
    const sceneLines = beats
      .map((b, i) => {
        const dur = Math.max(0.5, (Number(b.end) || 0) - (Number(b.start) || 0));
        const mbList = Array.isArray(b.motionBeats) ? b.motionBeats : [];
        const mbSummary = mbList.length
          ? mbList.map((m) => `[t=${m.startSec}s: ${m.action} on ${m.target || 'stage'}]`).join(', ')
          : '(no sub-motion)';
        return `Shot ${i} (${dur.toFixed(1)}s, world="${b.world || 'studio'}", transition="${b.transition || 'cut'}"): headline="${b.headline || ''}" | spoken="${String(b.script || '').slice(0, 220)}" | visual="${String(b.visualDesc || '').slice(0, 260)}" | motionBeats="${mbSummary}"`;
      })
      .join('\n');
    const raw = await callLLM({
      systemPrompt: isTalkingHead ? TALKING_HEAD_SYSTEM_PROMPT : ANIMATION_SYSTEM_PROMPT,
      userPrompt: `Mode: ${isTalkingHead ? 'EDITOR_TALKING_HEAD (sparse opener/transitions/ending only)' : 'ANIMATION (duration-scaled highlights + transitions)'}\nDuration: ${inferredDuration.toFixed(1)}s\nMAX TOTAL SFX CUES ACROSS ENTIRE REEL: ${maxTotalCues}\nTopic: ${topic || '(from scenes)'}\nVisual style: ${format || 'default'}\n${sceneLines}`,
      maxTokens: isTalkingHead ? 800 : 1200,
      timeoutMs: 14000,
    });
    const text = typeof raw === 'string' ? raw : (raw?.text || JSON.stringify(raw || {}));
    const plan = parseJson ? parseJson(text) : JSON.parse(text);
    const scenes = Array.isArray(plan?.scenes) ? plan.scenes : [];
    if (!scenes.length) return { beats, concept: '' };
    console.log(`[SFX-DIRECTOR] Plan succeeded (${isTalkingHead ? 'talkingHead-sparse' : 'animation-scaled'}, ${inferredDuration.toFixed(1)}s, cap=${maxTotalCues}): "${plan.concept || topic || 'scene sound plan'}" across ${scenes.length} scene(s)`);

    const cueLimitPerShot = isTalkingHead ? 1 : 2;
    let remainingBudget = maxTotalCues;
    const next = beats.map((b, i) => {
      // 1. Honor explicit user cues and explicit empty arrays
      if (Array.isArray(b.sfxCues)) {
        if (b.sfxCues.length === 0) {
          // Explicit silence: preserve intentional empty array
          return { ...b, sfxCues: [] };
        }
        // Explicit cues already provided: retain them
        return b;
      }

      if (remainingBudget <= 0) {
        return { ...b, sfxCues: [] };
      }

      const sc = scenes.find((s) => Number(s?.i) === i) || scenes[i];
      if (!sc) return b;
      const dur = Math.max(0.5, (Number(b.end) || 0) - (Number(b.start) || 0));
      const cues = (Array.isArray(sc.cues) ? sc.cues : [])
        .filter((c) => c && typeof c.query === 'string' && c.query.trim().length > 2)
        .slice(0, Math.min(cueLimitPerShot, remainingBudget))
        .map((c) => {
          let off = typeof c.offsetSec === 'number' ? c.offsetSec : (Number(c.at) || 0) * dur;
          off = Math.min(dur - 0.08, Math.max(0, off));
          const cueDur = Number(c.durationSec || c.durationSeconds);
          return {
            query: c.query.trim().slice(0, 220),
            category: ['foley', 'hard', 'design'].includes(c.layer) ? c.layer : 'hard',
            anchor: c.anchor === 'peak' ? 'peak' : 'onset',
            ...(c.sourceTag ? { sourceTag: String(c.sourceTag).slice(0, 40) } : {}),
            ...(Number.isFinite(cueDur) && cueDur > 0 ? { durationSec: Math.min(4.0, Math.max(0.25, +cueDur.toFixed(2))) } : {}),
            reason: String(c.reason || '').slice(0, 80),
            offsetSec: +off.toFixed(2),
          };
        });
      remainingBudget = Math.max(0, remainingBudget - cues.length);
      const ambience = isTalkingHead
        ? ''
        : (typeof sc.ambience === 'string' ? sc.ambience.trim().slice(0, 80) : '');
      return {
        ...b,
        sfxCues: cues,
        // string form of `sound` is appended to the renderer's scene context
        sound: [ambience, ...cues.map((c) => c.query)].filter(Boolean).join(', ') || b.sound,
      };
    });
    return { beats: next, concept: String(plan.concept || '') };
  } catch (err) {
    console.warn('[SFX-DIRECTOR] plan failed, using renderer defaults:', err?.message);
    return { beats, concept: '' };
  }
}
