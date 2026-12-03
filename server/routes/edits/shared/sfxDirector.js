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

const ANIMATION_SYSTEM_PROMPT = `You are an AI animation sound designer (SFX Director) implementing the 3-Layer Animation Sound model (.agents/skills/sfx-director/references/animation-layers.md) for ElevenLabs SFX v3.
Core Rules (ANIMATION — 3-Layer Context-Aware Sound Design, up to 30s):
1. CONTEXT-FIRST LAYERS (never flat single-sound edits, never >3 sounds at once):
   - BED (OPTIONAL — ONLY when a real physical outdoor/indoor location is visually depicted; MUST be "" empty string for studio/card/UI/text/explainer/chart/abstract animations so no random room or ocean-wave noise ever plays!): if a real location is shown, choose "envSlug" from: forest-day, forest-night, mountain-wind, snow-field, desert, beach-shore, river-stream, rain-light, storm, city-street, night-city, village-morning, market, cafe, kitchen, temple-hall, cave-dripping, space-ship, battlefield-distant. Otherwise leave "envSlug": "" and "ambience": "".
   - ACTION (2–3 per scene): what VISIBLY happens on screen (footsteps by surface, cloth, water, fire, object, creature, magic, sci-fi, vehicle) anchored to real timestamps ("offsetSec") with physical perspective & material.
   - ACCENT (0–1 per scene, max 4 total): scene transitions at cuts ("anchor":"peak"), hero reveal/payoff leader, or ending resolve.
2. ONE COHESIVE PALETTE per video matching template flavour: clay3d -> Organic Foley, toon3d -> Liquid & Rubber, anime -> Anime Impact, cinematic -> Cinematic Low, paper/storybook -> Analog Tape & Paper or Glass & Air, 3D/sci-fi -> Kinetic Synth or Digital Glitch.
3. FRESH, NOT STOCK: NEVER write banned stock words ("whoosh", "swoosh", "swish", "cinematic riser", "epic riser", "pop sound", "ui click", "ding", "notification sound"). Describe [physical source] + [gesture] + [texture/material] + [perspective] ending with ", isolated sound effect, no music, no speech, no background noise, dry, starts immediately". Never repeat the same sourceTag twice!
4. SHAPE THE ARC: quiet open (bed leads first 0.4–0.8s), build actions toward hero payoff, clear hero accent, smooth ending fade.
5. Honor explicit user cues and explicit empty arrays.

Return ONLY JSON:
{
  "concept": "palette name + one line sound arc",
  "palette": "Organic Foley",
  "scenes": [
    {
      "i": 0,
      "envSlug": "forest-day",
      "ambience": "continuous gentle forest ambience, leaves rustling in a light breeze, steady texture, no distinct one-off sounds, wide outdoor perspective, seamless",
      "cues": [
        {
          "layer": "action",
          "anchor": "onset",
          "sourceTag": "wet-stone-steps",
          "query": "three slow soft footsteps on damp forest leaves and mossy stone, close mic, isolated sound effect, no music, no speech, no background noise, dry, starts immediately",
          "offsetSec": 0.9,
          "durationSec": 1.1,
          "reason": "character walks across forest floor"
        },
        {
          "layer": "accent",
          "anchor": "peak",
          "sourceTag": "silk-ribbon",
          "query": "a silk ribbon snapped swiftly through the air left to right, soft fast sweep, isolated sound effect, no music, no speech, no background noise, dry, starts immediately",
          "offsetSec": 3.8,
          "durationSec": 0.8,
          "reason": "scene transition into next location"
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
    : Math.max(3, Math.min(14, Math.round(inferredDuration * 0.42)));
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
      userPrompt: `Mode: ${isTalkingHead ? 'EDITOR_TALKING_HEAD (sparse opener/transitions/ending only)' : 'ANIMATION_3_LAYER (1 environment bed per scene + 2-3 visible action sounds + 0-1 accent)'}\nDuration: ${inferredDuration.toFixed(1)}s\nMAX TOTAL SPOT SFX CUES ACROSS ENTIRE REEL: ${maxTotalCues}\nTopic: ${topic || '(from scenes)'}\nVisual style: ${format || 'default'}\n${sceneLines}`,
      maxTokens: isTalkingHead ? 800 : 1800,
      timeoutMs: 16000,
    });
    const text = typeof raw === 'string' ? raw : (raw?.text || JSON.stringify(raw || {}));
    const plan = parseJson ? parseJson(text) : JSON.parse(text);
    const scenes = Array.isArray(plan?.scenes) ? plan.scenes : [];
    if (!scenes.length) return { beats, concept: '' };
    console.log(`[SFX-DIRECTOR] Plan succeeded (${isTalkingHead ? 'talkingHead-sparse' : 'animation-3layer'}, ${inferredDuration.toFixed(1)}s, cap=${maxTotalCues}, palette="${plan.palette || 'auto'}"): "${plan.concept || topic || 'scene sound plan'}" across ${scenes.length} scene(s)`);

    const cueLimitPerShot = isTalkingHead ? 1 : 3;
    let remainingBudget = maxTotalCues;
    const next = beats.map((b, i) => {
      // 1. Honor explicit user cues and explicit empty arrays
      if (Array.isArray(b.sfxCues)) {
        if (b.sfxCues.length === 0) {
          return { ...b, sfxCues: [] };
        }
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
          const rawLayer = String(c.layer || '').toLowerCase();
          const normalizedLayer =
            rawLayer === 'accent' || rawLayer === 'design'
              ? 'accent'
              : 'action';
          return {
            query: c.query.trim().slice(0, 220),
            layer: normalizedLayer,
            category: ['foley', 'hard', 'design', 'action', 'accent'].includes(rawLayer) ? rawLayer : normalizedLayer,
            anchor: c.anchor === 'peak' ? 'peak' : 'onset',
            ...(c.sourceTag ? { sourceTag: String(c.sourceTag).slice(0, 40) } : {}),
            ...(Number.isFinite(cueDur) && cueDur > 0 ? { durationSec: Math.min(4.0, Math.max(0.4, +cueDur.toFixed(2))) } : {}),
            reason: String(c.reason || '').slice(0, 80),
            offsetSec: +off.toFixed(2),
          };
        });
      remainingBudget = Math.max(0, remainingBudget - cues.length);
      const envSlug = isTalkingHead ? '' : String(sc.envSlug || sc.env || '').trim().toLowerCase().slice(0, 40);
      const ambience = isTalkingHead
        ? ''
        : (typeof sc.ambience === 'string' ? sc.ambience.trim().slice(0, 220) : '');
      return {
        ...b,
        ...(envSlug ? { envSlug } : {}),
        ...(ambience ? { bedPrompt: ambience } : {}),
        ...(plan?.palette ? { sfxPalette: String(plan.palette).slice(0, 40) } : {}),
        sfxCues: cues,
        sound: [ambience, ...cues.map((c) => c.query)].filter(Boolean).join(', ') || b.sound,
      };
    });
    return { beats: next, concept: String(plan.concept || ''), palette: String(plan.palette || '') };
  } catch (err) {
    console.warn('[SFX-DIRECTOR] plan failed, using renderer defaults:', err?.message);
    return { beats, concept: '' };
  }
}
