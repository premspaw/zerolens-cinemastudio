import type { ScriptDraft } from "../types";

/**
 * Scene Sound Design — the "Claude-like" sound director for the Edit page.
 *
 * It reads what the story *demands* in each scene — the spoken line, the
 * visual cutaway, the delivery cue and the scene's own `[SFX: …]` lines —
 * and decides: which sound, why, exactly when, and how loud. No sound is
 * placed without a visible/story cause, consecutive scenes never repeat
 * the same effect, and the arc is shaped (hook accent → build → payoff).
 */

export type SceneSoundKind =
  | "whoosh"
  | "pop"
  | "impact"
  | "chime"
  | "riser"
  | "rain"
  | "footstep"
  | "splash"
  | "click"
  | "zap"
  | "page_turn"
  | "camera_shutter"
  | "keyboard"
  | "coin_chime"
  | "heartbeat"
  | "fire_crackle"
  | "silence";

export interface SceneSoundCue {
  beatIndex: number;
  /** Absolute time (s) of the scene start in the draft timeline. */
  startSec: number;
  /** Seconds into the scene where the sound lands. */
  offsetSec: number;
  kind: SceneSoundKind;
  /** Human label, e.g. "Soft whoosh transition". */
  label: string;
  /** The exact sound the generator should render. */
  description: string;
  /** Why the story demands this sound here. */
  reason: string;
  /** 0..1 loudness under the voice. */
  intensity: number;
  source: "scene-cue" | "story" | "arc";
}

export const SOUND_LABELS: Record<SceneSoundKind, string> = {
  whoosh: "Soft whoosh transition",
  pop: "Pop accent",
  impact: "Low impact hit",
  chime: "Bright chime reveal",
  riser: "Tension riser",
  rain: "Rain ambience burst",
  footstep: "Footsteps",
  splash: "Water splash",
  click: "Soft click / tap",
  zap: "Electric zap",
  page_turn: "Page turn",
  camera_shutter: "Camera shutter",
  keyboard: "Keyboard typing",
  coin_chime: "Coin chime",
  heartbeat: "Heartbeat pulse",
  fire_crackle: "Fire crackle",
  silence: "Intentional silence",
};

type Rule = { kind: SceneSoundKind; pattern: RegExp; why: string };

// Ordered: the first story cause found wins. Mirrors the server Earshot
// table (server/routes/editsRoutes.js `sfxKindFor`) so the preview the
// creator hears matches what export renders.
const STORY_RULES: Rule[] = [
  { kind: "silence", pattern: /\b(no (?:sound|sfx|effect)|silence|silent|pause and hold)\b/i, why: "the scene asks for a held beat — silence makes the next line land harder" },
  { kind: "camera_shutter", pattern: /\b(camera|shutter|photo|photograph|snap(?:shot)?|flash|lens|picture|portrait|selfie)\b/i, why: "a photo/camera moment is on screen, so the shutter sells the frame" },
  { kind: "keyboard", pattern: /\b(type|typing|keyboard|code|coding|terminal|text message|chat|writing on (?:a )?laptop)\b/i, why: "typing is the visible action — key taps ground the scene in reality" },
  { kind: "coin_chime", pattern: /\b(money|cash|coin|revenue|profit|dollar|rupee|price|wealth|million|gold|paid|earn)\b/i, why: "money is the subject of this beat, so a coin chime punctuates the value" },
  { kind: "page_turn", pattern: /\b(page|book|paper|letter|diary|journal|scroll|document|notebook|read(?:ing)? the)\b/i, why: "paper/a book carries this beat — a page turn marks the reveal" },
  { kind: "heartbeat", pattern: /\b(heart|heartbeat|fear|afraid|danger|shock|tension|nervous|secret|scared|panic)\b/i, why: "the emotion spikes here — a heartbeat puts the viewer inside the body" },
  { kind: "fire_crackle", pattern: /\b(fire|flame|burn|ember|candle|cook|kitchen flame|torch)\b/i, why: "fire is present in the scene, so soft crackle adds warmth and texture" },
  { kind: "rain", pattern: /\b(rain|raindrop|drizzle|downpour|monsoon|storm clouds)\b/i, why: "rain sets this scene — a short rain burst establishes the weather" },
  { kind: "footstep", pattern: /\b(footstep|footsteps|walking|walked|running steps|stomp|entered the room|walks in|approaches)\b/i, why: "someone moves through the frame — footsteps make the movement real" },
  { kind: "splash", pattern: /\b(splash|water|ocean|sea|river|wave|pour|tea|coffee|drink|rain puddle)\b/i, why: "water is the sensory anchor of this beat, so a splash accents it" },
  { kind: "impact", pattern: /\b(thunder|explosion|impact|slam|boom|thud|crash|punch|fell|dropped|suddenly|shock reveal|plot twist)\b/i, why: "this is a shock/impact moment — one low hit, felt more than heard" },
  { kind: "zap", pattern: /\b(zap|electric|glitch|laser|spark|static|neon|digital|phone buzz|notification)\b/i, why: "an electric/digital moment flashes here, so a zap marks the glitch" },
  { kind: "chime", pattern: /\b(idea|discover|magic|unlock|solution|realis|realiz|understood|truth|eureka|finally|remembered|clicked)\b/i, why: "this is the realisation beat — a chime is the sound of it clicking" },
  { kind: "whoosh", pattern: /\b(whoosh|swoosh|swish|sweep|wind|transition|cut to|meanwhile|next (?:day|morning|scene)|later)\b/i, why: "the story jumps in time/place — a whoosh carries the viewer across the cut" },
  { kind: "click", pattern: /\b(click|tap|tick|button|door (?:opens|closes)|lock|key turn)\b/i, why: "a small physical action happens here — a click keeps it tactile" },
  { kind: "pop", pattern: /\b(pop|bubble|appear|arrive|show(?:s|ing)? up|new|introduc)\b/i, why: "something new lands on screen — a pop gives it weight" },
];

const ARC_POOL: SceneSoundKind[] = ["whoosh", "pop", "page_turn", "chime", "camera_shutter", "click", "splash", "coin_chime"];

function beatContext(draft: ScriptDraft, index: number): string {
  const beat = draft.beats[index];
  const scene = draft.scenes?.[index];
  const sceneCues = (scene?.lines || [])
    .filter((l) => l.kind === "sound_cue")
    .map((l) => l.text)
    .join(" ");
  return [
    sceneCues,
    beat?.phase || "",
    beat?.spokenLine || "",
    beat?.visualCutaway || "",
    beat?.deliveryCue || "",
    beat?.bRollWindow || "",
    scene?.action || "",
    scene?.purpose || "",
    scene?.turn || "",
  ].join(" ");
}

export function planSceneSoundDesign(draft: ScriptDraft): SceneSoundCue[] {
  const cues: SceneSoundCue[] = [];
  let elapsed = 0;
  let lastKind: SceneSoundKind | null = null;

  draft.beats.forEach((beat, index) => {
    const duration = Number(beat.durationSec) || 6;
    const startSec = elapsed;
    elapsed += duration;
    const isFirst = index === 0;
    const isLast = index === draft.beats.length - 1;
    const isPrePayoff = index === draft.beats.length - 2 && draft.beats.length > 2;
    const scene = draft.scenes?.[index];
    const explicit = (scene?.lines || []).find((l) => l.kind === "sound_cue")?.text?.trim();
    const context = beatContext(draft, index);

    let kind: SceneSoundKind | null = null;
    let source: SceneSoundCue["source"] = "story";
    let reason = "";
    let matched = "";

    if (explicit) {
      const rule = STORY_RULES.find((r) => r.pattern.test(explicit));
      kind = rule?.kind || "pop";
      source = "scene-cue";
      reason = `the script itself calls for it — [SFX: ${explicit}]`;
      matched = explicit;
    } else {
      for (const rule of STORY_RULES) {
        const hit = context.match(rule.pattern);
        if (hit) {
          kind = rule.kind;
          reason = rule.why;
          matched = hit[0];
          break;
        }
      }
    }

    // Story-arc shaping — ONLY the two moments an arc truly needs.
    // Every other scene with no literal cause gets NO sound: silence is a
    // valid design choice, and inventing an effect per scene is what made
    // the track feel random, continuous and loud.
    if (!kind || kind === lastKind) {
      if (isPrePayoff && kind !== "riser") {
        kind = "riser";
        source = "arc";
        reason = "this scene builds into the payoff — a riser raises the pulse before it lands";
      } else if (isLast && draft.beats.length > 1 && kind !== "impact" && kind !== "silence") {
        kind = index % 2 ? "impact" : "chime";
        source = "arc";
        reason = kind === "impact"
          ? "the final beat is the payoff — one impact makes the ending feel final"
          : "the final beat is the payoff — a warm chime lets the ending resolve";
      } else if (!kind) {
        // No cause, not an arc moment → this scene stays silent.
        lastKind = null;
        return;
      }
      // kind === lastKind on a non-arc scene: keep the story-caused sound
      // only if it is an explicit script cue, otherwise drop the repeat.
      if (kind === lastKind && source !== "scene-cue") {
        lastKind = kind;
        return;
      }
    }

    const loudWords = /(!|suddenly|never|always|truth|secret|stop|wait)/i.test(beat.spokenLine || "");
    // Quiet under the voice: accents sit around -14 dB under speech, never near full scale.
    const intensity = kind === "silence" ? 0 : Math.min(0.45, Math.max(0.15,
      (kind === "impact" ? 0.38 : kind === "riser" ? 0.3 : 0.22) + (loudWords ? 0.05 : 0) + (isLast ? 0.04 : 0)));

    cues.push({
      beatIndex: index,
      startSec: +startSec.toFixed(2),
      offsetSec: isFirst ? 0.06 : +(Math.min(0.22, duration * 0.08)).toFixed(2),
      kind,
      label: SOUND_LABELS[kind],
      description: explicit || `${SOUND_LABELS[kind]} — scene ${index + 1}: ${(beat.phase || beat.spokenLine || "").slice(0, 48)}`,
      reason: matched && source === "story" ? `“${matched}” in this scene — ${reason}` : reason,
      intensity: +intensity.toFixed(2),
      source,
    });
    lastKind = kind;
  });

  return cues;
}

/** Next alternative sound for the "swap" button — never the same twice in a row. */
export function nextSoundKind(current: SceneSoundKind, beatIndex: number): SceneSoundKind {
  const idx = ARC_POOL.indexOf(current as (typeof ARC_POOL)[number]);
  if (idx >= 0) return ARC_POOL[(idx + 1) % ARC_POOL.length]!;
  const pool: SceneSoundKind[] = ["pop", "whoosh", "chime", "click", "impact", "page_turn"];
  return pool[beatIndex % pool.length] === current ? "whoosh" : pool[beatIndex % pool.length]!;
}

// ---------------------------------------------------------------------------
// In-browser preview synth (WebAudio) — hears the same decision the server
// Earshot engine renders on export, without waiting for a render.
// ---------------------------------------------------------------------------

let sharedCtx: AudioContext | null = null;
function audioCtx(): AudioContext | null {
  try {
    if (!sharedCtx) sharedCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    if (sharedCtx.state === "suspended") void sharedCtx.resume();
    return sharedCtx;
  } catch {
    return null;
  }
}

function noiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
  const buffer = ctx.createBuffer(1, Math.max(1, Math.floor(ctx.sampleRate * seconds)), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

export function playSceneSound(kind: SceneSoundKind, intensity = 0.6): void {
  const ctx = audioCtx();
  if (!ctx || kind === "silence") return;
  const t0 = ctx.currentTime;
  const master = ctx.createGain();
  // Preview at true under-voice level — what you hear is what export renders.
  master.gain.value = Math.max(0.03, Math.min(0.45, intensity)) * 0.35;
  master.connect(ctx.destination);

  const noise = (dur: number, freqFrom: number, freqTo: number, peak: number, type: BiquadFilterType = "bandpass") => {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(ctx, dur);
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freqFrom, t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqTo), t0 + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(peak, t0 + dur * 0.35);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter).connect(gain).connect(master);
    src.start(t0);
    src.stop(t0 + dur);
  };
  const tone = (freqFrom: number, freqTo: number, dur: number, peak: number, type: OscillatorType = "sine", delay = 0) => {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, t0 + delay);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqTo), t0 + delay + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t0 + delay);
    gain.gain.linearRampToValueAtTime(peak, t0 + delay + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + delay + dur);
    osc.connect(gain).connect(master);
    osc.start(t0 + delay);
    osc.stop(t0 + delay + dur + 0.05);
  };

  switch (kind) {
    case "whoosh": noise(0.42, 300, 1400, 0.7); break;
    case "pop": tone(720, 280, 0.18, 0.8); break;
    case "impact": tone(150, 45, 0.34, 1); noise(0.1, 900, 200, 0.4, "lowpass"); break;
    case "chime": tone(880, 880, 0.55, 0.5); tone(1318, 1318, 0.5, 0.3, "sine", 0.03); break;
    case "riser": tone(220, 880, 0.45, 0.45, "sawtooth"); noise(0.45, 400, 2400, 0.25); break;
    case "rain": noise(0.75, 1800, 1200, 0.35, "highpass"); break;
    case "footstep": tone(110, 55, 0.12, 0.7); tone(100, 50, 0.12, 0.6, "sine", 0.28); break;
    case "splash": noise(0.45, 900, 300, 0.6); tone(430, 180, 0.3, 0.2); break;
    case "click": noise(0.07, 2400, 1800, 0.8); break;
    case "zap": tone(1750, 220, 0.28, 0.55, "sawtooth"); break;
    case "page_turn": noise(0.32, 1200, 700, 0.55); break;
    case "camera_shutter": noise(0.05, 2600, 2000, 0.9); setTimeout(() => playSceneSound("click", intensity * 0.7), 60); break;
    case "keyboard": [0, 0.09, 0.18, 0.27].forEach((d) => tone(1500 + Math.random() * 500, 900, 0.05, 0.35, "square", d)); break;
    case "coin_chime": tone(2637, 2637, 0.4, 0.4); tone(3520, 3520, 0.45, 0.35, "sine", 0.06); break;
    case "heartbeat": tone(70, 40, 0.16, 1); tone(65, 38, 0.14, 0.8, "sine", 0.22); break;
    case "fire_crackle": noise(0.6, 700, 500, 0.3, "lowpass"); noise(0.08, 2000, 1500, 0.4); break;
    default: tone(600, 300, 0.2, 0.6);
  }
}

/** Play every cue in timeline order (each at its scene start + offset). */
export function playSoundDesignSequence(cues: SceneSoundCue[], draft: ScriptDraft): () => void {
  const timers: number[] = [];
  cues.forEach((cue) => {
    if (cue.kind === "silence") return;
    const atMs = Math.max(0, (cue.startSec + cue.offsetSec) * 1000);
    // Cap a preview pass at 30s so a long script doesn't drone on.
    if (atMs > 30_000) return;
    timers.push(window.setTimeout(() => playSceneSound(cue.kind, cue.intensity), atMs));
  });
  void draft;
  return () => timers.forEach((t) => window.clearTimeout(t));
}
