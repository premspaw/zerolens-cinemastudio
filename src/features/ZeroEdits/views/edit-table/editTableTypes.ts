// src/features/ZeroEdits/views/edit-table/editTableTypes.ts
// Non-destructive Multi-Track Edit Decision List (EDL) Engine & Surgical Hydrogen Patch Applier

import type { CaptionStyleId as StudioCaptionStyleId } from "../../lib/captions/styles";

export type AnimationTemplateId =
  | "minimal_edu"
  | "chalkboard_edu"
  | "illustrated_card"
  | "three_3d_bars"
  | "three_gold_badge"
  | "three_titanium_card"
  | "three_orbit_rings"
  | "growth_chart"
  | "metric_counter"
  | "comparison_split"
  | "checklist"
  | "callout_pill"
  | "kinetic_statement"
  | "code_window"
  | "lower_third";

export type SamBgPresetId =
  | "none"
  | "midnight_slate"
  | "warm_espresso"
  | "deep_emerald"
  | "soft_cream"
  | "royal_indigo"
  | "obsidian_lime";

export type CaptionStyleId = StudioCaptionStyleId;

export type ColorGradePresetId =
  | "none"
  | "auto"
  | "subtle"
  | "neutral_punch"
  | "warm_cinematic";

export type SfxKind = "whoosh" | "pop" | "riser" | "impact" | "click";

export interface SourceClipMeta {
  id: string;
  name: string;
  duration: number;
  rawStart: number;
  rawEnd: number;
  sizeBytes: number;
  hasAudio: boolean;
  localObjectUrl?: string;
}

export type ClipCameraMotion = "none" | "zoom_in" | "zoom_out" | "pan_left" | "pan_right" | "beast_punch";

export type CameraStylePresetId = "beast_fast" | "zoom_in" | "zoom_out" | "pan_sweep" | "reset";

export interface TimelineClip {
  id: string;
  sourceId: string;
  label: string;
  rawStart: number;
  rawEnd: number;
  playbackRate: number; // 0.5 .. 8.0
  zoom: number; // 1.0 .. 1.35
  cameraMotion?: ClipCameraMotion;
  enabled: boolean;
  cutReason?: string;
  aiVideoUrl?: string;
  aiVideoSourceUrl?: string;
  aiOffsetSec?: number;
  aiVideoLabel?: string;
}

export interface ComputedTimelineClip extends TimelineClip {
  editStart: number;
  editEnd: number;
  editDuration: number;
}

export interface TalkingPointAnimation {
  id: string;
  startSec: number;
  endSec: number;
  template: AnimationTemplateId;
  headline: string;
  metric?: string;
  subtext?: string;
  placement: "above_head" | "below_chin" | "fullscreen" | "behind_hero";
  htmlOverlay?: string;
  imageUrl?: string;
  behindSpeaker?: boolean;
  offsetX?: number;
  offsetY?: number;
}

export interface SamBackgroundSpan {
  id: string;
  startSec: number;
  endSec: number;
  preset: SamBgPresetId;
  imageUrl?: string;
  customPrompt?: string;
  label?: string;
  cutoutMode: "depth_behind_speaker" | "sam_cutout";
}

export interface SfxCueItem {
  id: string;
  timeSec: number;
  kind: SfxKind;
  label: string;
  audioUrl?: string;
  filePath?: string;
  volume?: number;
  prompt?: string;
}

export interface CaptionWord {
  word: string;
  start: number; // raw source time in seconds
  end: number;
}

export interface EditedCaptionWord {
  word: string;
  rawStart: number;
  rawEnd: number;
  editStart: number;
  editEnd: number;
}

export interface CapsuleSegmentSummary {
  id: number;
  state: "OBSOLETE_STATIC" | "SLOW_DRIFT" | "ACTIVE_MOTION";
  startSec: number;
  endSec: number;
  durationSec: number;
}

export interface CapsuleMotionTelemetry {
  segments: CapsuleSegmentSummary[];
  sceneCutSpikes: Array<{ timeSec: number; predictedMssim: number }>;
  deadAirPruneSec: number;
  activeRatioPct: number;
}

export interface SilenceInterval {
  start: number;
  end: number;
  duration: number;
}

export interface PinpointRange {
  start: number;
  end: number;
}

export interface HydrogenOperation {
  tool:
    | "pinpoint_cut"
    | "split_at"
    | "restore_cut"
    | "set_speed"
    | "set_zoom"
    | "set_camera_preset"
    | "auto_clean_dead_air"
    | "add_animation"
    | "remove_animation"
    | "generate_motion_overlays"
    | "enable_speaker_cutout"
    | "set_background_sam"
    | "update_captions"
    | "add_sfx"
    | "plan_elevenlabs_sfx"
    | "set_color_grade"
    | "maya_video_edit";
  grade?: ColorGradePresetId;
  mode?: "background" | "camera" | "multi_angle";
  durationSec?: number;
  cameraPreset?: CameraStylePresetId;
  overlayTemplate?:
    | "auto"
    | "minimal_edu"
    | "paperCard"
    | "chalkboard_edu"
    | "blackNeon"
    | "minimal"
    | "cutout"
    | "anime"
    | "glass"
    | "clay3d"
    | "paperCut"
    | "stickman"
    | "illustrated_card";
  overlayMode?: "full" | "beat";
  prompt?: string;
  startSec?: number;
  endSec?: number;
  timeSec?: number;
  rate?: number;
  zoom?: number;
  reason?: string;
  all?: boolean;
  aggressiveness?: "tight" | "balanced";
  template?: AnimationTemplateId;
  headline?: string;
  metric?: string;
  subtext?: string;
  placement?: "above_head" | "below_chin" | "fullscreen" | "behind_hero";
  htmlOverlay?: string;
  behindSpeaker?: boolean;
  animationId?: string;
  preset?: SamBgPresetId;
  customPrompt?: string;
  imageUrl?: string;
  cutoutMode?: "depth_behind_speaker" | "sam_cutout";
  style?: CaptionStyleId;
  enabled?: boolean;
  sizeScale?: number;
  yPercent?: number;
  replaceWordFrom?: string;
  replaceWordTo?: string;
  kind?: SfxKind;
  label?: string;
}

export interface HydrogenChatMessage {
  responseSource?: string;
  id: string;
  role: "user" | "assistant";
  text: string;
  timestamp: string;
  modelUsed?: string;
  operations?: HydrogenOperation[];
}

export interface EditTableSnapshot {
  clips: TimelineClip[];
  animations: TalkingPointAnimation[];
  backgrounds: SamBackgroundSpan[];
  sfxCues: SfxCueItem[];
  rawWords: CaptionWord[];
  captionsEnabled: boolean;
  captionStyle: CaptionStyleId;
  captionSizeScale: number;
  captionYPercent: number;
  colorGrade: ColorGradePresetId;
}

let _uidSeq = 100;
export function nextTableId(prefix: string): string {
  _uidSeq += 1;
  return `${prefix}-${Date.now().toString(36)}-${_uidSeq}`;
}

export function formatTimecode(sec: number, showTenths = true): string {
  const safe = Math.max(0, Number.isFinite(sec) ? sec : 0);
  const mins = Math.floor(safe / 60);
  const rem = safe - mins * 60;
  const whole = Math.floor(rem);
  const tenths = Math.floor((rem - whole + 1e-6) * 10);
  const mm = String(mins).padStart(2, "0");
  const ss = String(whole).padStart(2, "0");
  return showTenths ? `${mm}:${ss}.${tenths}` : `${mm}:${ss}`;
}

/**
 * Computes active edited timeline positions (`editStart`, `editEnd`, `editDuration`)
 * accounting for disabled cuts and `playbackRate` hyperlapse/slow-mo.
 */
export function computeTimelineLayout(clips: TimelineClip[]): {
  computed: ComputedTimelineClip[];
  activeClips: ComputedTimelineClip[];
  totalEditDuration: number;
  prunedDuration: number;
} {
  let cursor = 0;
  let pruned = 0;
  const computed: ComputedTimelineClip[] = [];
  const activeClips: ComputedTimelineClip[] = [];

  for (const clip of clips) {
    const rawDur = Math.max(0, clip.rawEnd - clip.rawStart);
    const speed = Math.max(0.5, Math.min(8.0, clip.playbackRate || 1.0));
    if (!clip.enabled || Math.round(rawDur * 1000) < 40) {
      pruned += rawDur;
      computed.push({
        ...clip,
        editStart: +cursor.toFixed(3),
        editEnd: +cursor.toFixed(3),
        editDuration: 0,
      });
      continue;
    }
    const editDur = +(rawDur / speed).toFixed(3);
    const item: ComputedTimelineClip = {
      ...clip,
      editStart: +cursor.toFixed(3),
      editEnd: +(cursor + editDur).toFixed(3),
      editDuration: editDur,
    };
    cursor += editDur;
    computed.push(item);
    activeClips.push(item);
  }

  return {
    computed,
    activeClips,
    totalEditDuration: +cursor.toFixed(3),
    prunedDuration: +pruned.toFixed(2),
  };
}

/**
 * Maps an edited timeline timestamp (`editSec`) back to the underlying `rawVideo` timestamp and active clip.
 */
export function editTimeToRawTime(
  editSec: number,
  activeClips: ComputedTimelineClip[]
): { rawSec: number; clip: ComputedTimelineClip | null; clipIndex: number } {
  if (activeClips.length === 0) return { rawSec: 0, clip: null, clipIndex: -1 };
  const clamped = Math.max(0, editSec);
  for (let i = 0; i < activeClips.length; i++) {
    const c = activeClips[i];
    if (clamped >= c.editStart && (clamped < c.editEnd || i === activeClips.length - 1)) {
      const localEdit = Math.max(0, Math.min(c.editDuration, clamped - c.editStart));
      const rawSec = c.rawStart + localEdit * (c.playbackRate || 1.0);
      return { rawSec: Math.min(c.rawEnd, +rawSec.toFixed(3)), clip: c, clipIndex: i };
    }
  }
  const last = activeClips[activeClips.length - 1];
  return { rawSec: last.rawEnd, clip: last, clipIndex: activeClips.length - 1 };
}

/**
 * Maps raw transcript words onto the active edited timeline, dropping words inside scissored cuts.
 */
export function mapWordsToEditedTimeline(
  rawWords: CaptionWord[],
  activeClips: ComputedTimelineClip[]
): EditedCaptionWord[] {
  if (!rawWords.length || !activeClips.length) return [];
  const out: EditedCaptionWord[] = [];
  for (const w of rawWords) {
    const mid = (w.start + w.end) / 2;
    const host = activeClips.find((c) => mid >= c.rawStart - 0.03 && mid <= c.rawEnd + 0.03);
    if (!host) continue;
    const speed = Math.max(0.5, host.playbackRate || 1.0);
    const rs = Math.max(host.rawStart, w.start);
    const re = Math.min(host.rawEnd, Math.max(rs + 0.05, w.end));
    out.push({
      word: w.word,
      rawStart: rs,
      rawEnd: re,
      editStart: +(host.editStart + (rs - host.rawStart) / speed).toFixed(3),
      editEnd: +(host.editStart + (re - host.rawStart) / speed).toFixed(3),
    });
  }
  return out;
}

/**
 * Pinpoint Scissor Split at `editSec` on Track 3 (non-destructive).
 */
export function applyPinpointSplit(clips: TimelineClip[], editSec: number): TimelineClip[] {
  const { computed } = computeTimelineLayout(clips);
  const out: TimelineClip[] = [];

  for (const c of computed) {
    if (!c.enabled || editSec <= c.editStart + 0.08 || editSec >= c.editEnd - 0.08) {
      const { editStart: _es, editEnd: _ee, editDuration: _ed, ...plain } = c;
      out.push(plain);
      continue;
    }
    const localEdit = editSec - c.editStart;
    const splitRaw = +(c.rawStart + localEdit * (c.playbackRate || 1.0)).toFixed(3);
    const { editStart: _es, editEnd: _ee, editDuration: _ed, ...plain } = c;
    out.push({ ...plain, id: nextTableId("clip"), rawEnd: splitRaw });
    out.push({ ...plain, id: nextTableId("clip"), rawStart: splitRaw, ...(c.aiVideoUrl ? { aiOffsetSec: (c.aiOffsetSec || 0) + localEdit } : {}) });
  }
  return out;
}

/**
 * Pinpoint Scissor Range `[startEditSec, endEditSec]`: isolates that exact slice and either
 * disables it (`cut`) or mutates its `playbackRate` / `zoom`.
 */
export function applySliceMutation(
  clips: TimelineClip[],
  startEditSec: number,
  endEditSec: number,
  mutator: (slice: TimelineClip, editStart: number) => TimelineClip
): TimelineClip[] {
  const s = Math.max(0, Math.min(startEditSec, endEditSec));
  const e = Math.max(s + 0.1, Math.max(startEditSec, endEditSec));

  // Split at end first, then start, so edit-time coordinates before `e` stay invariant!
  const afterEndSplit = applyPinpointSplit(clips, e);
  const afterBothSplits = applyPinpointSplit(afterEndSplit, s);
  const { computed } = computeTimelineLayout(afterBothSplits);

  return computed.map((c) => {
    const { editStart, editEnd, editDuration: _ed, ...plain } = c;
    if (!c.enabled) return plain;
    const mid = (editStart + editEnd) / 2;
    if (mid >= s - 0.04 && mid <= e + 0.04) {
      return mutator(plain, editStart);
    }
    return plain;
  });
}

/**
 * Replaces visual video on `[startEditSec, endEditSec]` with a Maya AI generated clip
 * while keeping original spoken audio & cut reversibility intact.
 */
export function applyMayaVideoClip(
  clips: TimelineClip[],
  startEditSec: number,
  endEditSec: number,
  aiVideoUrl: string,
  aiVideoLabel: string,
  aiVideoSourceUrl?: string
): TimelineClip[] {
  // Use exact intersections. The general scissor tool's edge tolerance can
  // include a very short adjacent shot that wasn't in the provider reference.
  return computeTimelineLayout(clips).computed.flatMap(c => {
    const { editStart, editEnd, editDuration, ...clip } = c;
    const from = Math.max(startEditSec, editStart);
    const to = Math.min(endEditSec, editEnd);
    if (!c.enabled || !editDuration || to <= from) return [clip];
    const speed = Math.max(0.5, Math.min(8, c.playbackRate || 1));
    const rawStart = from === editStart ? c.rawStart : +(c.rawStart + (from - editStart) * speed).toFixed(3);
    const rawEnd = to === editEnd ? c.rawEnd : Math.min(c.rawEnd, +(c.rawStart + (to - editStart) * speed).toFixed(3));
    const parts: TimelineClip[] = [];
    if (from > editStart) parts.push({ ...clip, id: nextTableId("clip"), rawEnd: rawStart });
    parts.push({ ...clip, rawStart, rawEnd, aiOffsetSec: from - startEditSec,
      aiVideoSourceUrl, aiVideoUrl, aiVideoLabel });
    if (to < editEnd) parts.push({ ...clip, id: nextTableId("clip"), rawStart: rawEnd,
      aiOffsetSec: c.aiVideoUrl ? (c.aiOffsetSec || 0) + to - editStart : undefined });
    return parts;
  });
}

/**
 * Applies an array of Gemini 4 Hydrogen tool operations cleanly onto an EditTableSnapshot.
 */
export function applyHydrogenOperations(
  snapshot: EditTableSnapshot,
  ops: HydrogenOperation[],
  silences: SilenceInterval[] = []
): EditTableSnapshot {
  let next: EditTableSnapshot = {
    ...snapshot,
    clips: [...snapshot.clips],
    animations: [...snapshot.animations],
    backgrounds: [...snapshot.backgrounds],
    sfxCues: [...snapshot.sfxCues],
    rawWords: [...snapshot.rawWords],
  };

  for (const op of ops) {
    if (!op || !op.tool) continue;
    const layout = computeTimelineLayout(next.clips);
    const maxDur = Math.max(1, layout.totalEditDuration);

    switch (op.tool) {
      case "pinpoint_cut": {
        const s = Math.max(0, Number(op.startSec) || 0);
        const e = Math.min(maxDur, Math.max(s + 0.15, Number(op.endSec) || s + 2));
        const cutDelta = e - s;
        next.clips = applySliceMutation(next.clips, s, e, (slice) => ({
          ...slice,
          enabled: false,
          cutReason: op.reason || "Hydrogen Pinpoint Cut",
        }));
        // Ripple-shift downstream overlays & SFX so everything stays beat-locked
        next.animations = next.animations
          .filter((a) => !(a.startSec >= s && a.endSec <= e))
          .map((a) =>
            a.startSec >= e
              ? { ...a, startSec: +(a.startSec - cutDelta).toFixed(2), endSec: +(a.endSec - cutDelta).toFixed(2) }
              : a
          );
        next.sfxCues = next.sfxCues
          .filter((cue) => !(cue.timeSec >= s && cue.timeSec <= e))
          .map((cue) =>
            cue.timeSec >= e ? { ...cue, timeSec: +(cue.timeSec - cutDelta).toFixed(2) } : cue
          );
        break;
      }
      case "split_at": {
        const t = Math.max(0.1, Math.min(maxDur - 0.1, Number(op.timeSec) || 0));
        next.clips = applyPinpointSplit(next.clips, t);
        break;
      }
      case "restore_cut": {
        next.clips = next.clips.map((c) => ({ ...c, enabled: true, cutReason: undefined }));
        break;
      }
      case "set_speed": {
        const s = Math.max(0, Number(op.startSec) || 0);
        const e = Math.min(maxDur, Math.max(s + 0.2, Number(op.endSec) || s + 4));
        const rate = Math.max(0.5, Math.min(8.0, Number(op.rate) || 2.0));
        next.clips = applySliceMutation(next.clips, s, e, (slice) => ({
          ...slice,
          playbackRate: rate,
        }));
        break;
      }
      case "set_zoom": {
        const s = Math.max(0, Number(op.startSec) || 0);
        const e = Math.min(maxDur, Math.max(s + 0.2, Number(op.endSec) || s + 3));
        const zoom = Math.max(1.0, Math.min(1.35, Number(op.zoom) || 1.18));
        next.clips = applySliceMutation(next.clips, s, e, (slice) => ({
          ...slice,
          zoom,
        }));
        break;
      }
      case "set_camera_preset": {
        if (op.cameraPreset) {
          next = applyCameraMotionPreset(next, op.cameraPreset);
        }
        break;
      }
      case "auto_clean_dead_air": {
        const minDur = op.aggressiveness === "tight" ? 0.42 : 0.65;
        if (silences.length > 0) {
          let updated = [...next.clips];
          for (const sil of silences) {
            if (sil.duration < minDur) continue;
            // Find matching active clip containing raw silence
            const rebuilt: TimelineClip[] = [];
            for (const c of updated) {
              if (!c.enabled || sil.end <= c.rawStart + 0.08 || sil.start >= c.rawEnd - 0.08) {
                rebuilt.push(c);
                continue;
              }
              const cs = Math.max(c.rawStart, sil.start);
              const ce = Math.min(c.rawEnd, sil.end);
              if (cs - c.rawStart >= 0.12) {
                rebuilt.push({ ...c, id: nextTableId("clip"), rawEnd: +cs.toFixed(2) });
              }
              rebuilt.push({
                ...c,
                id: nextTableId("clip"),
                label: "Dead Air",
                rawStart: +cs.toFixed(2),
                rawEnd: +ce.toFixed(2),
                enabled: false,
                cutReason: "Hydrogen Silence Prune",
              });
              if (c.rawEnd - ce >= 0.12) {
                rebuilt.push({ ...c, id: nextTableId("clip"), rawStart: +ce.toFixed(2) });
              }
            }
            updated = rebuilt;
          }
          next.clips = updated;
        }
        break;
      }
      case "add_animation": {
        const limit = op.htmlOverlay ? layout.totalEditDuration : maxDur;
        const s = Math.max(0, Math.min(limit - 0.5, Number(op.startSec) || 0));
        const e = Math.min(limit, Math.max(s + (op.htmlOverlay ? 0.5 : 1.2), Number(op.endSec) || s + 3.2));
        next.animations.push({
          id: nextTableId("anim"),
          startSec: +s.toFixed(2),
          endSec: +e.toFixed(2),
          template: op.template || "minimal_edu",
          headline: String(op.headline || "KEY TALKING POINT").slice(0, 38),
          metric: op.metric ? String(op.metric).slice(0, 16) : undefined,
          subtext: op.subtext ? String(op.subtext).slice(0, 64) : undefined,
          placement: op.placement || "above_head",
          ...(op.htmlOverlay ? { htmlOverlay: op.htmlOverlay } : {}),
          ...(op.imageUrl ? { imageUrl: op.imageUrl } : {}),
          ...(op.behindSpeaker ? { behindSpeaker: true } : {}),
        });
        break;
      }
      case "remove_animation": {
        if (op.animationId) {
          next.animations = next.animations.filter((a) => a.id !== op.animationId);
        } else if (Number.isFinite(op.startSec)) {
          const t = Number(op.startSec);
          next.animations = next.animations.filter((a) => !(t >= a.startSec - 0.5 && t <= a.endSec + 0.5));
        }
        break;
      }
      case "set_background_sam": {
        if (op.preset === "none") {
          next.backgrounds = [];
          break;
        }
        const s = Math.max(0, Number(op.startSec) || 0);
        const e = Math.min(maxDur, Math.max(s + 1.0, Number(op.endSec) || maxDur));
        const filtered = next.backgrounds.filter((b) => b.endSec <= s + 0.1 || b.startSec >= e - 0.1);
        filtered.push({
          id: nextTableId("bg"),
          startSec: +s.toFixed(2),
          endSec: +e.toFixed(2),
          preset: op.preset || "midnight_slate",
          imageUrl: op.imageUrl,
          customPrompt: op.customPrompt,
          cutoutMode: "depth_behind_speaker",
        });
        next.backgrounds = filtered.sort((a, b) => a.startSec - b.startSec);
        break;
      }
      case "update_captions": {
        if (op.style) next.captionStyle = op.style;
        if (typeof op.enabled === "boolean") next.captionsEnabled = op.enabled;
        if (typeof op.sizeScale === "number") {
          next.captionSizeScale = +Math.max(0.35, Math.min(1.5, op.sizeScale)).toFixed(2);
        }
        if (typeof op.yPercent === "number") {
          next.captionYPercent = Math.round(Math.max(22, Math.min(86, op.yPercent)));
        }
        if (op.replaceWordFrom && op.replaceWordTo) {
          const target = op.replaceWordFrom.toLowerCase();
          next.rawWords = next.rawWords.map((w) =>
            w.word.toLowerCase().includes(target) ? { ...w, word: op.replaceWordTo! } : w
          );
        }
        break;
      }
      case "add_sfx": {
        const t = Math.max(0, Math.min(maxDur, Number(op.timeSec) || 0));
        next.sfxCues.push({
          id: nextTableId("sfx"),
          timeSec: +t.toFixed(2),
          kind: op.kind || "whoosh",
          label: op.label || `${(op.kind || "whoosh").toUpperCase()} Hit`,
        });
        break;
      }
      case "set_color_grade": {
        if (op.grade) {
          next.colorGrade = op.grade;
        }
        break;
      }
    }
  }

  return next;
}

/**
 * Applies 100% Free FFmpeg Camera Motion & Beast Fast-Cut Pacing to the timeline.
 * - "beast_fast": splits long active clips every ~2.8s, alternates punch-in zooms + 1.06x pace
 * - "zoom_in" / "zoom_out" / "pan_sweep": applies smooth camera motion to selected clip or all clips
 * - "reset": clears all camera motions and restores 1.0x zoom & pace
 */
export function applyCameraMotionPreset(
  snapshot: EditTableSnapshot,
  preset: CameraStylePresetId,
  targetClipId?: string | null
): EditTableSnapshot {
  if (preset === "reset") {
    return {
      ...snapshot,
      clips: snapshot.clips.map((c) => ({
        ...c,
        zoom: 1.0,
        playbackRate: 1.0,
        cameraMotion: "none",
      })),
    };
  }

  if (preset === "beast_fast") {
    const outClips: TimelineClip[] = [];
    let beatIdx = 0;
    const BEAST_CYCLE: Array<{ zoom: number; motion: ClipCameraMotion }> = [
      { zoom: 1.0, motion: "zoom_in" },
      { zoom: 1.15, motion: "beast_punch" },
      { zoom: 1.04, motion: "zoom_out" },
      { zoom: 1.18, motion: "beast_punch" },
    ];
    for (const c of snapshot.clips) {
      if (!c.enabled) {
        outClips.push(c);
        continue;
      }
      const dur = c.rawEnd - c.rawStart;
      // Split long clips into crisp ~2.8s retention beats (classic MrBeast / Hormozi rhythm)
      const chunkLen = 2.8;
      if (dur > chunkLen * 1.45 && !c.aiVideoUrl) {
        let cursor = c.rawStart;
        let part = 1;
        while (cursor < c.rawEnd - 0.35) {
          const nextEnd = Math.min(c.rawEnd, cursor + chunkLen);
          const remaining = c.rawEnd - nextEnd;
          const finalEnd = remaining > 0 && remaining < 1.1 ? c.rawEnd : nextEnd;
          const style = BEAST_CYCLE[beatIdx % BEAST_CYCLE.length];
          outClips.push({
            ...c,
            id: part === 1 ? c.id : nextTableId("clip"),
            label: `${c.label.replace(/\s*·\s*B\d+$/, "")} · B${part}`,
            rawStart: +cursor.toFixed(3),
            rawEnd: +finalEnd.toFixed(3),
            playbackRate: Math.max(c.playbackRate || 1, 1.06),
            zoom: style.zoom,
            cameraMotion: style.motion,
          });
          cursor = finalEnd;
          part += 1;
          beatIdx += 1;
        }
      } else {
        const style = BEAST_CYCLE[beatIdx % BEAST_CYCLE.length];
        outClips.push({
          ...c,
          playbackRate: Math.max(c.playbackRate || 1, 1.06),
          zoom: style.zoom,
          cameraMotion: style.motion,
        });
        beatIdx += 1;
      }
    }
    return { ...snapshot, clips: outClips };
  }

  let activeIdx = 0;
  return {
    ...snapshot,
    clips: snapshot.clips.map((c) => {
      if (!c.enabled) return c;
      if (targetClipId && c.id !== targetClipId) return c;
      const idx = activeIdx++;
      const motion: ClipCameraMotion =
        preset === "pan_sweep"
          ? idx % 2 === 0
            ? "pan_right"
            : "pan_left"
          : preset;
      return { ...c, cameraMotion: motion };
    }),
  };
}
