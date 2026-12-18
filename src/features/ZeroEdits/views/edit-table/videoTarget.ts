import type { ComputedTimelineClip, PinpointRange } from "./editTableTypes";

export function videoTarget(range: PinpointRange | null, clip: ComputedTimelineClip | null,
  playhead: number, duration: number, seconds: number) {
  const explicit = range && range.end > range.start ? range : null;
  const start = Math.max(0, Math.min(duration, explicit?.start ?? clip?.editStart ?? playhead));
  const end = Math.min(duration, start + 15, explicit?.end ?? clip?.editEnd ?? start + seconds);
  const outputSeconds = Math.min(15, Math.max(5, Math.ceil(+(end - start).toFixed(3))));
  return { start, end, outputSeconds, truncated: (explicit?.end ?? clip?.editEnd ?? end) > end + 0.001 };
}

export function videoSegments(clips: ComputedTimelineClip[], start: number, end: number) {
  return clips.flatMap(c => {
    const from = Math.max(start, c.editStart);
    const to = Math.min(end, c.editEnd);
    if (!c.enabled || to <= from) return [];
    const playbackRate = Math.max(0.5, Math.min(8, c.playbackRate || 1));
    const raw = (time: number) => time === c.editEnd ? c.rawEnd :
      Math.min(c.rawEnd, c.rawStart + (time - c.editStart) * playbackRate);
    const startSec = +raw(from).toFixed(3);
    const endSec = +raw(to).toFixed(3);
    return endSec > startSec ? [{ startSec, endSec, playbackRate }] : [];
  });
}
