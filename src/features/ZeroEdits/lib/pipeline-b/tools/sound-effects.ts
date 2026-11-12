import fs from "fs";
import type { EditPlan, VisualOverlayItem } from "../types.ts";

const SAMPLE_RATE = 44_100;
const MIN_SPACING_SECONDS = 0.14;
const MAX_EVENTS_PER_TEN_SECONDS = 5;
const WHOOSH_MIN_SPACING_SECONDS = 1.1;
const TICK_MIN_SPACING_SECONDS = 1.4;

// Sound design follows the house skill table (hyperframes/references/sound.md):
// few and exact — every effect has a visible cause on screen.
//   pop            → a badge, chip or number landing (visual overlays with a sound cue)
//   whoosh         → a scene cut (join between kept segments), takes rotated
//   soft key tick  → kinetic text arriving (first word of a burst only)
//   riser → impact → the payoff (final kept segment), once per film
// The clip's original dialogue stays the main audio; effects are quiet and capped.

type SfxKind = "pop" | "whoosh" | "tick" | "riser" | "impact";
interface SfxCue { time: number; kind: SfxKind; seedKey: string; gain: number }

export function writeEditSoundEffectsWav(editPlan: EditPlan, outputPath: string): number {
  const cues = selectSoundEffectCues(editPlan);
  if (cues.length === 0) return 0;

  const frameCount = Math.max(1, Math.ceil(editPlan.cleanDuration * SAMPLE_RATE));
  const samples = new Float32Array(frameCount * 2);
  cues.forEach((cue, cueIndex) => renderCue(samples, frameCount, cue, cueIndex));

  fs.writeFileSync(outputPath, encodePcm16Wav(samples, SAMPLE_RATE, 2));
  return cues.length;
}

function selectSoundEffectCues(editPlan: EditPlan): SfxCue[] {
  const duration = editPlan.cleanDuration || 0;
  const candidates: SfxCue[] = [];

  // 1. Pops — explicit visual beats that already carry a sound cue in the plan.
  for (const item of (editPlan.visualPlan || []) as VisualOverlayItem[]) {
    if (!Number.isFinite(item.timestamp) || item.timestamp < 0 || item.timestamp >= duration) continue;
    const isExplicit = item.type === "sound_effect";
    const isCuedVisual = Boolean(item.soundName) && (item.type === "image_overlay" || item.type === "icon_badge");
    if (isExplicit || isCuedVisual) {
      candidates.push({ time: item.timestamp, kind: "pop", seedKey: item.id || `${item.timestamp}:${item.content}`, gain: 1 });
    } else if (item.type === "kinetic_word") {
      // 2. Soft ticks — text arriving; handled in the thinning pass below.
      candidates.push({ time: item.timestamp, kind: "tick", seedKey: item.id || `${item.timestamp}:${item.content}`, gain: 0.55 });
    }
  }

  // 3. Whooshes — joins between kept segments are the real cuts of the clean video.
  const joins = (editPlan.keepSegments || [])
    .map((s) => s.start)
    .filter((t) => Number.isFinite(t) && t > 0.4 && t < duration - 0.3)
    .sort((a, b) => a - b);
  joins.forEach((t, i) => candidates.push({ time: t, kind: "whoosh", seedKey: `cut-${i}-${t}`, gain: 0.8 }));

  // 4. Riser → impact — once, landing on the final kept segment (the payoff).
  if (duration >= 10 && joins.length) {
    const payoff = joins[joins.length - 1];
    if (payoff > duration * 0.45) {
      candidates.push({ time: Math.max(0, payoff - 0.38), kind: "riser", seedKey: "payoff-riser", gain: 0.7 });
      candidates.push({ time: payoff, kind: "impact", seedKey: "payoff-impact", gain: 0.9 });
    }
  }

  // Restraint pass (skill: too many effects read as a template): rolling 10 s cap,
  // minimum spacing, whooshes/ticks thinned harder, payoff sounds always win ties.
  const priority: Record<SfxKind, number> = { impact: 0, riser: 1, pop: 2, whoosh: 3, tick: 4 };
  const sorted = candidates.sort((a, b) => a.time - b.time || priority[a.kind] - priority[b.kind]);
  const selected: SfxCue[] = [];
  let lastWhoosh = -Infinity;
  let lastTick = -Infinity;
  for (const cue of sorted) {
    const last = selected[selected.length - 1];
    if (last && cue.time - last.time < MIN_SPACING_SECONDS && cue.kind !== "impact") continue;
    if (selected.filter((p) => p.time > cue.time - 10).length >= MAX_EVENTS_PER_TEN_SECONDS) continue;
    if (cue.kind === "whoosh") {
      if (cue.time - lastWhoosh < WHOOSH_MIN_SPACING_SECONDS) continue;
      lastWhoosh = cue.time;
    }
    if (cue.kind === "tick") {
      if (cue.time - lastTick < TICK_MIN_SPACING_SECONDS) continue;
      lastTick = cue.time;
    }
    selected.push(cue);
  }
  return selected;
}

function renderCue(samples: Float32Array, frameCount: number, cue: SfxCue, cueIndex: number): void {
  const length = cue.kind === "whoosh" ? 0.34 : cue.kind === "riser" ? 0.38 : cue.kind === "impact" ? 0.3 : cue.kind === "tick" ? 0.05 : 0.16;
  const firstFrame = Math.max(0, Math.round(cue.time * SAMPLE_RATE));
  const count = Math.min(Math.ceil(length * SAMPLE_RATE), frameCount - firstFrame);
  if (count <= 0) return;

  const pan = cueIndex % 2 === 0 ? -0.12 : 0.12;
  const leftGain = Math.sqrt((1 - pan) * 0.5);
  const rightGain = Math.sqrt((1 + pan) * 0.5);
  const seed = hashString(cue.seedKey);
  const phase = (seed % 6283) / 1000;
  // Rotate two whoosh takes so repeated cuts never sound copy-pasted.
  const take = seed % 2;
  let noiseState = seed || 1;
  const noise = () => {
    noiseState = (Math.imul(noiseState, 1664525) + 1013904223) >>> 0;
    return (noiseState / 0x100000000) * 2 - 1;
  };

  for (let i = 0; i < count; i++) {
    const t = i / SAMPLE_RATE;
    const p = t / length;
    let value = 0;
    let gain = 0.19;
    if (cue.kind === "pop") {
      const bodyEnvelope = Math.exp(-28 * t) * Math.min(1, t / 0.004);
      const body = Math.sin(2 * Math.PI * (680 * t - 1050 * t * t) + phase) * bodyEnvelope;
      const transient = i < SAMPLE_RATE * 0.018 ? Math.sin(2 * Math.PI * 3100 * t + phase) * Math.exp(-240 * t) : 0;
      const tail = Math.exp(-46 * t) * Math.sin(2 * Math.PI * 420 * t + phase * 0.37);
      value = (body * 0.72 + transient * 0.12 + tail * 0.16) * Math.min(1, 1.4 - p * 0.4);
    } else if (cue.kind === "whoosh") {
      const sweep = take === 0 ? 300 + 900 * p : 1200 - 800 * p;
      const envelope = Math.sin(Math.PI * p) ** 2;
      value = (noise() * 0.65 + Math.sin(2 * Math.PI * sweep * t + phase) * 0.35) * envelope;
      gain = 0.13;
    } else if (cue.kind === "tick") {
      value = (noise() * 0.5 + Math.sin(2 * Math.PI * 2400 * t + phase) * 0.5) * Math.exp(-70 * t);
      gain = 0.07;
    } else if (cue.kind === "riser") {
      const sweep = 220 + 660 * p * p;
      value = (Math.sin(2 * Math.PI * sweep * t + phase) * 0.6 + noise() * 0.4) * p * p;
      gain = 0.1;
    } else {
      // impact: low thump, felt more than heard on phone speakers
      const freq = 150 - 95 * p;
      value = (Math.sin(2 * Math.PI * freq * t + phase) * 0.8 + noise() * Math.exp(-60 * t) * 0.2) * Math.exp(-14 * t);
      gain = 0.24;
    }
    const scaled = value * gain * cue.gain;
    const frame = (firstFrame + i) * 2;
    samples[frame] += scaled * leftGain;
    samples[frame + 1] += scaled * rightGain;
  }
}

function hashString(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function encodePcm16Wav(samples: Float32Array, sampleRate: number, channels: number): Buffer {
  const dataBytes = samples.length * 2;
  const wav = Buffer.allocUnsafe(44 + dataBytes);
  wav.write("RIFF", 0);
  wav.writeUInt32LE(36 + dataBytes, 4);
  wav.write("WAVE", 8);
  wav.write("fmt ", 12);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(channels, 22);
  wav.writeUInt32LE(sampleRate, 24);
  wav.writeUInt32LE(sampleRate * channels * 2, 28);
  wav.writeUInt16LE(channels * 2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(dataBytes, 40);
  for (let i = 0; i < samples.length; i++) {
    const clipped = Math.max(-1, Math.min(1, samples[i]));
    wav.writeInt16LE(Math.round(clipped * 32767), 44 + i * 2);
  }
  return wav;
}
