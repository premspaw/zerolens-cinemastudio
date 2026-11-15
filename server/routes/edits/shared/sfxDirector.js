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
export async function renderOnce(key, render, { force = false } = {}) {
  if (!force && cache.has(key)) return { ...cache.get(key), cached: true };
  if (!force && inflight.has(key)) return inflight.get(key);
  const p = (async () => {
    try {
      const out = await render();
      if (out?.success) {
        // `file` points at a shared "latest" wav that the next render overwrites -
        // cache only the self-contained data URL so a cache hit can never replay another reel's audio.
        cache.set(key, { ...out, file: undefined });
        while (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value);
      }
      return out;
    } finally {
      inflight.delete(key);
    }
  })();
  inflight.set(key, p);
  return p;
}

const SYSTEM_PROMPT = `You are an AI film sound designer (SFX Director).
Core Rules:
1. Read the planned visuals and motionBeats for each shot alongside the narration.
2. For each candidate sound, identify its visible or established source and the exact event that makes it audible.
3. Anchor the cue to that event’s marker (offsetSec), such as first keypress, object contact, notification arrival, or button tap. Never use an arbitrary blind offset.
4. Use silence when a phrase is metaphorical (e.g. "your money grows" over a rising chart), when a change is purely graphical, or when an accent would distract from the spoken line.
5. Treat 1–2 foreground cues as a typical budget per shot.
6. Carry continuous ambience across shots while the location/world remains the same.
7. Honor explicit user cues and explicit empty arrays.

Describe real sounds, never music or voices; never abstract buzzwords (energy, hook, growth, success, brand).
Sync-critical sounds belong on the visible action marker.

Return ONLY JSON:
{
  "concept": "one line sound design direction",
  "scenes": [
    {
      "i": 0,
      "ambience": "ocean waves" or "",
      "cues": [
        {
          "layer": "foley|hard|design",
          "query": "concrete searchable sound description (2-6 words)",
          "offsetSec": 2.4,
          "reason": "visible action / event marker"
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
export async function planSceneSoundCues({ topic = '', beats = [], format = '', callLLM, parseJson }) {
  if (!Array.isArray(beats) || beats.length === 0 || typeof callLLM !== 'function') return { beats, concept: '' };
  try {
    const sceneLines = beats
      .map((b, i) => {
        const dur = Math.max(0.5, (Number(b.end) || 0) - (Number(b.start) || 0));
        const mbList = Array.isArray(b.motionBeats) ? b.motionBeats : [];
        const mbSummary = mbList.length
          ? mbList.map((m) => `[t=${m.startSec}s: ${m.action} on ${m.target || 'stage'}]`).join(', ')
          : '(no sub-motion)';
        return `Shot ${i} (${dur.toFixed(1)}s, world="${b.world || 'studio'}"): headline="${b.headline || ''}" | spoken="${String(b.script || '').slice(0, 220)}" | visual="${String(b.visualDesc || '').slice(0, 260)}" | motionBeats="${mbSummary}"`;
      })
      .join('\n');
    const raw = await callLLM({
      systemPrompt: SYSTEM_PROMPT,
      userPrompt: `Topic: ${topic || '(from scenes)'}\nVisual style: ${format || 'default'}\n${sceneLines}`,
      maxTokens: 900,
      timeoutMs: 12000,
    });
    const text = typeof raw === 'string' ? raw : (raw?.text || JSON.stringify(raw || {}));
    const plan = parseJson ? parseJson(text) : JSON.parse(text);
    const scenes = Array.isArray(plan?.scenes) ? plan.scenes : [];
    if (!scenes.length) return { beats, concept: '' };
    console.log(`[SFX-DIRECTOR] Plan succeeded: "${plan.concept || topic || 'scene sound plan'}" across ${scenes.length} scene(s)`);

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

      const sc = scenes.find((s) => Number(s?.i) === i) || scenes[i];
      if (!sc) return b;
      const dur = Math.max(0.5, (Number(b.end) || 0) - (Number(b.start) || 0));
      const cues = (Array.isArray(sc.cues) ? sc.cues : [])
        .filter((c) => c && typeof c.query === 'string' && c.query.trim().length > 2)
        .slice(0, 2) // Budget: 1-2 foreground cues per shot
        .map((c) => {
          let off = typeof c.offsetSec === 'number' ? c.offsetSec : (Number(c.at) || 0) * dur;
          off = Math.min(dur - 0.08, Math.max(0, off));
          return {
            query: c.query.trim().slice(0, 80),
            category: ['foley', 'hard', 'design'].includes(c.layer) ? c.layer : 'hard',
            reason: String(c.reason || '').slice(0, 80),
            offsetSec: +off.toFixed(2),
          };
        });
      const ambience = typeof sc.ambience === 'string' ? sc.ambience.trim().slice(0, 60) : '';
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
