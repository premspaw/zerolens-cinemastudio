import { HAPPYWAN_STANDARD_VIDEO_MODEL, getCinemaVideoGenerationMaxDuration } from '../../config/cinemaVideoEngines.js';

export const NEW_VIDEO_DEFAULTS = Object.freeze({
  templateId: null, templateName: 'No Template', studioMode: 'manual',
  agentMode: false, videoEngine: HAPPYWAN_STANDARD_VIDEO_MODEL,
});

export function videoPromptInfo(value) {
  const text = String(value || '').trim();
  const brief = text.replace(/^```(?:json|text|markdown)?\s*/i, '').replace(/\s*```$/, '');
  let seconds;
  let structured = false;
  if (brief.startsWith('{')) {
    try {
      const data = JSON.parse(brief);
      seconds = parseFloat(data.totalDurationSec ?? data.durationSec ?? data.duration_seconds ?? data.duration);
      structured = Boolean(data.characters || data.scenes || data.shots || data.prompt || data.video_prompt);
    } catch { /* A pasted brief may contain incomplete JSON. Keep its original text. */ }
  }
  const fields = brief.match(/^[ \t#*_-]*(?:characters?|character description|cast|locations?|setting|camera|lighting|visual style|dialogue|video prompt|prompt|duration|shot list)\s*[*:=-]/gim) || [];
  const declared = brief.match(/\b(?:total\s+|video\s+)?(?:duration|runtime|length)\s*[:=*-]*\s*(\d+(?:\.\d+)?)\s*(?:s(?:ec(?:ond)?s?)?\b|$)/im);
  const request = brief.match(/\b(\d+(?:\.\d+)?)\s*[- ]?\s*s(?:ec(?:ond)?s?)?\s+(?:long\s+)?(?:cinematic\s+|product\s+|ai\s+)?(?:video|film|ad|commercial|reel|short|clip|animation)\b/i);
  const ranges = [...brief.matchAll(/(?:^|[\s[(])(\d{1,2}(?::\d{2})?)\s*s?\s*(?:-|–|—|to)\s*(\d{1,2}(?::\d{2})?)\s*(?:s(?:ec(?:ond)?s?)?\b|(?<=:\d{2})\b)/gi)];
  const end = ranges.at(-1)?.[2];
  const endSec = end?.includes(':') ? Number(end.split(':')[0]) * 60 + Number(end.split(':')[1]) : Number(end);
  const single = brief.match(/\b(\d+)\s*[- ]?\s*s(?:ec(?:ond)?s?)?\b/gi);
  const duration = Math.ceil(seconds || Number(declared?.[1] || request?.[1]) || endSec || (single?.length === 1 ? parseInt(single[0], 10) : 0));
  return {
    structured: structured || fields.length >= 2 || ranges.length >= 2,
    duration: duration >= 4 && duration <= 60 ? duration : null,
  };
}

export function plannedClipLengths(seconds, engine, resolution) {
  const total = Math.max(4, Math.min(60, Math.ceil(seconds)));
  const count = Math.ceil(total / getCinemaVideoGenerationMaxDuration(engine, resolution));
  return Array.from({ length: count }, (_, i) => Math.floor(total / count) + Number(i < total % count));
}

export function promptTiming(seconds, engine, resolution) {
  const count = plannedClipLengths(seconds, engine, resolution).length;
  return count > 1 ? `${seconds}s · ${count} clips joined automatically` : `${seconds}s · 1 clip`;
}
