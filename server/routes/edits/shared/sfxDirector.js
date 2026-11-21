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

const ANIMATION_SYSTEM_PROMPT = `You are an AI animation sound designer (SFX Director) producing cues for ElevenLabs SFX v3.
Core Rules (ANIMATION — Duration-Scaled Multi-Section & Transition Sound Design):
1. Read EVERY shot's visualDesc, script, world, motionBeats, and transition alongside the overall arc.
2. Strictly respect the duration-scaled MAX total SFX cues budget specified in the prompt (e.g., 5s-10s -> 1-2 cues max total, 15s-20s -> 3 cues max, 30s -> 4 cues max, 45s-60s -> max 5 cues total). Never emit 6-8+ cues on a short 5s or 10s reel!
3. Choose the highest-impact timestamps (offsetSec) evenly across the scenes:
   - Opening entrance / hero action
   - Key visual punch / motionBeat micro-pop or foley hit
   - Scene-to-scene TRANSITION swoosh near a major cut (offsetSec ≈ dur - 0.2, layer: "design").
4. Carry continuous spatial ambience in "ambience" only when the physical setting clearly has environmental sound (ocean, rain, wind, forest, street, fire, space) and budget allows; otherwise "".
5. Honor explicit user cues and explicit empty arrays.
6. Describe concrete physical or UI sounds ending with ", no music, no voices" — never buzzwords ("energy", "hook", "brand").

Return ONLY JSON:
{
  "concept": "one line sound design direction",
  "scenes": [
    {
      "i": 0,
      "ambience": "gentle ocean waves" or "",
      "cues": [
        {
          "layer": "foley|hard|design",
          "query": "concrete ElevenLabs SFX description, no music, no voices",
          "offsetSec": 0.1,
          "durationSec": 1.1,
          "reason": "visible action / transition marker"
        }
      ]
    }
  ]
}`;

const TALKING_HEAD_SYSTEM_PROMPT = `You are an AI talking-head editor sound designer (ElevenLabs SFX v3).
Core Rules (TALKING HEAD EDITOR — Context-First, Sparse, Voice-First):
1. First understand the ENTIRE video's context (opening hook, major visual cutaways/overlays, ending CTA/payoff).
2. DO NOT fill every shot or beat! Routine speaking shots MUST return "cues": [] (silence so the speaker breathes cleanly).
3. Place ONLY 1 subtle clean sound at genuinely necessary structural moments (at most 3–6 total cues across the entire reel):
   - Video opener / hook reveal (only if visual/hook)
   - Transitions into major visual overlays or full-screen cutaways (1 crisp soft whoosh or UI pop)
   - Ending resolution / payoff (1 soft clean chime).
4. NEVER add ambience beds or busy minute micro-ticks over talking-head speech. Keep cues short (0.6–1.2s), dry, and voice-safe.
5. Honor explicit user cues and explicit empty arrays.

Return ONLY JSON:
{
  "concept": "sparse context-led sound direction",
  "scenes": [
    {
      "i": 0,
      "ambience": "",
      "cues": [
        {
          "layer": "design|foley",
          "query": "short dry studio UI/transition sound, no music, no voices",
          "offsetSec": 0.0,
          "durationSec": 0.8,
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
            query: c.query.trim().slice(0, 140),
            category: ['foley', 'hard', 'design'].includes(c.layer) ? c.layer : 'hard',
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
