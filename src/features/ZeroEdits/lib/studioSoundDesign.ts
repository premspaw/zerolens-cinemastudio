import type { Beat } from "../types";
import {
  SOUND_LABELS,
  type SceneSoundKind,
} from "../views/script-room/lib/sceneSoundDesign";

export interface StudioSoundCue {
  beatIndex: number;
  startSec: number;
  offsetSec: number;
  kind: SceneSoundKind;
  soundId?: string;
  label: string;
  description: string;
  reason: string;
  intensity: number;
  source: "ai-cue" | "story" | "arc";
}

const KIND_ALIASES: Record<string, SceneSoundKind> = {
  bell_chime: "chime",
  clay_pop: "pop",
  tick: "click",
  tonal: "chime",
  ambience: "whoosh",
};

const EARSHOT_SOUND_ID_TO_KIND: Record<string, SceneSoundKind> = {
  "drip/drop": "splash",
  "drip/bubble": "splash",
  "whoosh_big/gust": "whoosh",
  "whoosh_big/swell": "whoosh",
  "whoosh_fast/whip": "whoosh",
  "whoosh_fast/crisp": "whoosh",
  "swish/blade": "whoosh",
  "swish/bright": "whoosh",
  "impact/blast": "impact",
  "impact/deep": "impact",
  "impact/metal": "impact",
  "cut_hit/punch": "impact",
  "cut_hit/kick": "heartbeat",
  "sub_drop/808": "impact",
  "tap/knuckle": "fire_crackle",
  "shimmer/m1": "chime",
  "logo_sting/spark": "chime",
  "pluck/kalimba": "chime",
  "pluck/kalimba_soft": "chime",
  "mallet/glock": "coin_chime",
  "mallet/marimba": "chime",
  "typing_key/clicky": "keyboard",
  "typing_key/thock": "keyboard",
  "glitch/burst": "zap",
  "shutter/dslr": "camera_shutter",
  "toggle/rocker": "click",
  "pro_click/mouse": "click",
  "swipe/paper": "page_turn",
  "knock/wood": "click",
  "pro_tap/glass": "chime",
  "pro_pop_in/round": "pop",
  "ui_pop/soft": "pop",
  "notify/m1": "chime",
  "hover_tick/ping": "click",
  "riser/dark": "riser",
};

function normalizeKind(raw: unknown, soundId?: unknown): SceneSoundKind | null {
  const sid = String(soundId || "").trim().toLowerCase();
  if (sid && sid in EARSHOT_SOUND_ID_TO_KIND) {
    return EARSHOT_SOUND_ID_TO_KIND[sid]!;
  }
  const key = String(raw || "").toLowerCase().replace(/[\s-]+/g, "_");
  if (!key) return null;
  if (key in SOUND_LABELS) return key as SceneSoundKind;
  return KIND_ALIASES[key] || null;
}

type Rule = { kind: SceneSoundKind; pattern: RegExp; why: string };
const STORY_RULES: Rule[] = [
  { kind: "silence", pattern: /\b(no (?:sound|sfx|effect)|silence|silent)\b/i, why: "the scene asks for a held beat — silence before the next line" },
  { kind: "camera_shutter", pattern: /\b(camera|shutter|photo|photograph|snapshot|flash|lens|picture|portrait|selfie)\b/i, why: "a photo/camera moment is on screen — the shutter sells the frame" },
  { kind: "keyboard", pattern: /\b(type|typing|keyboard|code|coding|terminal|text message|chat)\b/i, why: "typing is the visible action — key taps ground the scene" },
  { kind: "coin_chime", pattern: /\b(money|cash|coin|revenue|profit|dollar|rupee|price|wealth|million|gold|paid|earn)\b/i, why: "money is the subject — a coin chime punctuates the value" },
  { kind: "page_turn", pattern: /\b(page|book|paper|letter|diary|journal|scroll|document|notebook)\b/i, why: "paper carries this beat — a page turn marks the reveal" },
  { kind: "heartbeat", pattern: /\b(heart|heartbeat|fear|afraid|danger|shock|tension|nervous|secret|scared|panic)\b/i, why: "the emotion spikes — a heartbeat puts the viewer inside the body" },
  { kind: "fire_crackle", pattern: /\b(fire|flame|burn|ember|candle|cook|torch)\b/i, why: "fire is in the scene — soft crackle adds warmth" },
  { kind: "rain", pattern: /\b(rain|raindrop|drizzle|downpour|monsoon)\b/i, why: "rain sets the scene — a short burst establishes the weather" },
  { kind: "footstep", pattern: /\b(footstep|footsteps|walking|walked|running|stomp|enters|approaches)\b/i, why: "someone moves through the frame — footsteps make it real" },
  { kind: "splash", pattern: /\b(splash|water|ocean|sea|river|wave|pour|tea|coffee|drink)\b/i, why: "water is the sensory anchor — a splash accents it" },
  { kind: "impact", pattern: /\b(thunder|explosion|impact|slam|boom|thud|crash|punch|fell|dropped|suddenly|twist|reveal)\b/i, why: "a shock moment — one low hit, felt more than heard" },
  { kind: "zap", pattern: /\b(zap|electric|glitch|laser|spark|static|neon|digital|notification)\b/i, why: "an electric/digital flash — a zap marks the glitch" },
  { kind: "chime", pattern: /\b(idea|discover|magic|unlock|solution|realis|realiz|understood|truth|eureka|finally|remembered)\b/i, why: "the realisation beat — a chime is the sound of it clicking" },
  { kind: "whoosh", pattern: /\b(whoosh|swoosh|swish|sweep|wind|transition|cut to|meanwhile|next (?:day|morning|scene)|later)\b/i, why: "the story jumps — a whoosh carries the viewer across the cut" },
  { kind: "click", pattern: /\b(click|tap|tick|button|door|lock|key)\b/i, why: "a small physical action — a click keeps it tactile" },
  { kind: "pop", pattern: /\b(pop|bubble|appear|arrive|show(?:s|ing)? up|new|introduc)\b/i, why: "something new lands on screen — a pop gives it weight" },
];

/**
 * Decide the sound for every scene of a video being generated in the
 * Studio Edit page — from the AI's own judged cues first, then from what
 * each scene's script/visual/motion demands, then from the story arc.
 */
export function planStudioSoundDesign(beats: Beat[]): StudioSoundCue[] {
  let elapsed = 0;
  let lastKind: SceneSoundKind | null = null;

  const planned = beats.map((beat, index) => {
    const startSec = typeof beat.start === "number" ? beat.start : elapsed;
    const endSec = typeof beat.end === "number" ? beat.end : startSec + (beat.durNum || 3);
    elapsed = Math.max(elapsed, endSec);
    const duration = Math.max(0.5, endSec - startSec);
    const isFirst = index === 0;
    const isLast = index === beats.length - 1;
    const isPrePayoff = index === beats.length - 2 && beats.length > 2;

    const soundText = typeof beat.sound === "string"
      ? beat.sound
      : beat.sound && typeof beat.sound === "object"
        ? Object.values(beat.sound).filter(Boolean).join(" ")
        : "";
    const aiCues = Array.isArray(beat.sfxCues) ? beat.sfxCues : [];

    let kind: SceneSoundKind | null = null;
    let soundId: string | undefined = undefined;
    let customLabel = "";
    let source: StudioSoundCue["source"] = "story";
    let reason = "";
    let description = "";

    // 1. The generating AI already judged a sound for this scene — honour it.
    for (const aiCue of aiCues) {
      const cueSoundId = String((aiCue as any)?.soundId || "").trim();
      const cueQuery = String(aiCue?.query || "").trim();
      const fromKind = normalizeKind(aiCue?.category, cueSoundId) || normalizeKind((aiCue as any)?.kind, cueSoundId);
      const fromQuery = !fromKind
        ? STORY_RULES.find((r) => r.pattern.test(`${cueQuery} ${cueSoundId}`))?.kind
        : null;
      const candidate = fromKind || fromQuery;
      if (candidate) {
        kind = candidate;
        soundId = cueSoundId || undefined;
        source = "ai-cue";
        customLabel = cueQuery
          ? cueQuery.charAt(0).toUpperCase() + cueQuery.slice(1)
          : SOUND_LABELS[candidate];
        reason = String(aiCue?.reason || cueQuery || "matched to the physical action in this scene");
        description = cueQuery || SOUND_LABELS[candidate];
        break;
      }
    }

    // 2. Read what the scene itself demands.
    if (!kind) {
      const context = [soundText, beat.script, beat.text, beat.visualDesc, beat.headline, beat.motion, beat.camera, beat.label]
        .filter(Boolean)
        .join(" ");
      for (const rule of STORY_RULES) {
        const hit = context.match(rule.pattern);
        if (hit) {
          kind = rule.kind;
          reason = `“${hit[0]}” in this scene — ${rule.why}`;
          description = soundText || `${SOUND_LABELS[kind]} — scene ${index + 1}`;
          break;
        }
      }
    }

    // 3. Story-arc shaping — ONLY pre-payoff and payoff. Any other scene
    // with no literal cause gets NO sound (silence beats an invented effect,
    // which is what made the old track continuous and random-feeling).
    if (!kind || kind === lastKind) {
      if (isPrePayoff && kind !== "riser") {
        kind = "riser"; source = "arc";
        reason = "this scene builds into the payoff — a riser raises the pulse before it lands";
      } else if (isLast && beats.length > 1 && kind !== "impact" && kind !== "silence") {
        kind = index % 2 ? "impact" : "chime"; source = "arc";
        reason = kind === "impact" ? "final scene is the payoff — one impact makes the ending feel final" : "final scene is the payoff — a warm chime lets it resolve";
      } else if (!kind) {
        lastKind = null;
        return null;
      }
      if (kind === lastKind && source !== "ai-cue") {
        lastKind = kind;
        return null;
      }
      description = description || `${SOUND_LABELS[kind]} — scene ${index + 1}: ${String(beat.headline || beat.script || "").slice(0, 44)}`;
    }

    const loud = /(!|suddenly|never|always|truth|secret|stop|wait)/i.test(String(beat.script || beat.text || ""));
    // Quiet under the voice — accents well below speech level, never hot.
    const intensity = kind === "silence" ? 0 : +Math.min(0.45, Math.max(0.15,
      (kind === "impact" ? 0.38 : kind === "riser" ? 0.3 : 0.22) + (loud ? 0.05 : 0) + (isLast ? 0.04 : 0))).toFixed(2);

    const aiOffset = Number(aiCues[0]?.offsetSec);
    const cue: StudioSoundCue = {
      beatIndex: index,
      startSec: +startSec.toFixed(2),
      offsetSec: Number.isFinite(aiOffset) && aiOffset > 0 ? Math.min(aiOffset, duration * 0.45) : isFirst ? 0.06 : +(Math.min(0.22, duration * 0.08)).toFixed(2),
      kind,
      soundId,
      label: customLabel || SOUND_LABELS[kind],
      description,
      reason,
      intensity,
      source,
    };
    lastKind = kind;
    return cue;
  });

  // Scenes with no demanded sound are intentionally silent — drop them.
  return planned.filter((c): c is StudioSoundCue => c !== null && c.kind !== "silence");
}

export function fmtTime(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec - m * 60;
  return m > 0 ? `${m}:${s.toFixed(1).padStart(4, "0")}` : `${s.toFixed(1).padStart(4, "0")}s`;
}
