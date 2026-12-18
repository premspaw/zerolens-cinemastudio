// Meta Muse Video 2 (muse-video-2.0) prompt compiler for AI Studio (Pipeline C).
// Follows .agents/skills/meta-muse-ugc-director/SKILL.md:
// - Case-sensitive @Image1..@Image20 and @Audio1..@Audio5 tags bound to named subjects
// - Explicit setting lock ("The whole scene takes place in @ImageN.") so places never render as wall posters
// - Product lettering lock ("All lettering on the product is already printed before the shot begins...")
// - Positive, visual-only prose with ZERO production notes, JSON dumps, or Omni meta-directives
// - Seamless previous_video phrasing ("Continue seamlessly from the previous video...") without @Video1

const cleanText = (value) => String(value || '')
  .replace(/<START_FRAME>|<END_FRAME>/gi, '')
  .replace(/\[(?:Audio|Voice continuity|CONTINUOUS VOICE FLOW)[^\]]*\]/gi, '')
  .replace(/\s+/g, ' ')
  .trim();

export function normalizeMuseReferenceTags(text, { imageCount = 0, audioCount = 0, videoCount = 0 } = {}) {
  let out = String(text || '');
  out = out.replace(/@image(\d+)\b/gi, (_, numStr) => {
    const n = Number(numStr);
    return n >= 1 && n <= imageCount ? `@Image${n}` : '';
  });
  out = out.replace(/@audio(\d+)\b/gi, (_, numStr) => {
    const n = Number(numStr);
    return n >= 1 && n <= audioCount ? `@Audio${n}` : '';
  });
  out = out.replace(/@video(\d+)\b/gi, (_, numStr) => {
    const n = Number(numStr);
    return n >= 1 && n <= videoCount ? `@Video${n}` : '';
  });
  return out.replace(/\s{2,}/g, ' ').trim();
}

function buildReferenceBindings(references = []) {
  const sentences = [];
  for (let i = 0; i < references.length; i += 1) {
    const ref = references[i];
    const tag = `@Image${i + 1}`;
    const role = String(ref?.role || '').toLowerCase();

    if (ref?.beat) {
      const label = cleanText(ref.beat.label || `Beat ${ref.beat.id || i + 1}`);
      sentences.push(`Use ${tag} as the visual composition reference for ${label}.`);
      continue;
    }
    if (/product|prop/.test(role)) {
      sentences.push(
        `Use ${tag} for the exact product's shape, materials, colors, and existing lettering. All lettering on the product is already printed before the shot begins and remains unchanged through movement.`
      );
      continue;
    }
    if (/location|place|stage|setting/.test(role)) {
      sentences.push(`The whole scene takes place in ${tag}.`);
      continue;
    }
    if (/style|palette|storyboard/.test(role)) {
      sentences.push(`Match the color palette, lighting mood, and visual atmosphere of ${tag}.`);
      continue;
    }
    if (/cast|character|person|creator/.test(role)) {
      const named = String(ref?.role || '')
        .replace(/^(?:locked\s+cast|user\s+character\s+reference|character)\s*/i, '')
        .trim();
      const subject = named ? `${named} from ${tag}` : `the character from ${tag}`;
      sentences.push(`Preserve the exact face, hair, proportions, and wardrobe of ${subject}.`);
      continue;
    }
    sentences.push(`Match the visual appearance shown in ${tag}.`);
  }
  return sentences.join(' ');
}

function formatBeatForMuse(beat, { primaryCharacterTag = '', hasClonedAudio = false, voiceEnabled = true, isExternalVoiceTrack = false } = {}) {
  const parts = [];
  const visual = cleanText(beat?.text || beat?.visual || '');
  const camera = cleanText(beat?.cameraMove || '');
  if (visual) parts.push(visual.endsWith('.') ? visual : `${visual}.`);
  if (camera) parts.push(`Camera: ${camera.endsWith('.') ? camera : `${camera}.`}`);

  if (voiceEnabled && !isExternalVoiceTrack) {
    const spokenLines = Array.isArray(beat?.spokenLines) ? beat.spokenLines : [];
    if (spokenLines.length > 0) {
      for (const line of spokenLines) {
        const words = cleanText(line?.text);
        if (!words) continue;
        const speakerRaw = cleanText(line?.speakerId || '');
        const isNarrator = /^narrator$/i.test(speakerRaw);
        const speaker = isNarrator
          ? 'An off-screen narrator'
          : (primaryCharacterTag ? `The character from ${primaryCharacterTag}` : (speakerRaw || 'The speaker'));
        if (hasClonedAudio) {
          parts.push(`${speaker} speaks with the voice of @Audio1 and says, "${words}".`);
        } else {
          parts.push(`${speaker} says, "${words}".`);
        }
      }
    } else if (cleanText(beat?.narration)) {
      const words = cleanText(beat.narration);
      if (hasClonedAudio) {
        parts.push(`An off-screen narrator speaks with the voice of @Audio1 and says, "${words}".`);
      } else {
        parts.push(`An off-screen narrator says, "${words}".`);
      }
    } else if (cleanText(beat?.dialogue)) {
      const words = cleanText(beat.dialogue);
      parts.push(words.endsWith('.') ? words : `${words}.`);
    }
  }

  const audioCue = cleanText(beat?.audio || '');
  if (audioCue && !/no\s+music|no\s+speech/i.test(audioCue)) {
    parts.push(`Ambient sound: ${audioCue.endsWith('.') ? audioCue : `${audioCue}.`}`);
  }
  return parts.join(' ').trim();
}

/**
 * Compiles a clean, skill-compliant Meta Muse Video 2 prompt for a single 4–30s clip.
 */
export function buildMusePipelineClipPrompt({
  segmentFrames = [],
  references = [],
  durationSec = 10,
  styleSummary = '',
  topic = '',
  hasPreviousVideo = false,
  previousHandoffType = 'continuation',
  hasClonedAudio = false,
  voiceEnabled = true,
  isExternalVoiceTrack = false,
  soundEffectsEnabled = true,
  singleTake = false,
  changeRequest = '',
} = {}) {
  const sections = [];

  // 1. Continuation / opening hook (uses "the previous video", NEVER @Video1)
  if (hasPreviousVideo) {
    if (previousHandoffType === 'intentional_cut') {
      sections.push('Hard cut from the previous video into the next scene while preserving character identity, wardrobe, and product details.');
    } else {
      sections.push('Continue seamlessly from the previous video, preserving exact movement, positions, wardrobe, lighting, and atmosphere.');
    }
  }

  // 2. Reference bindings (@Image1..@Image20)
  const refBlock = buildReferenceBindings(references);
  if (refBlock) sections.push(refBlock);

  // 3. Visual style & look (positive prose only)
  const cleanStyle = cleanText(styleSummary);
  if (cleanStyle) {
    sections.push(cleanStyle.endsWith('.') ? cleanStyle : `${cleanStyle}.`);
  }

  // 4. Primary character tag for speaker binding
  const firstCharIdx = references.findIndex((r) => /cast|character|person|creator/i.test(String(r?.role || '')));
  const primaryCharacterTag = firstCharIdx >= 0 ? `@Image${firstCharIdx + 1}` : '';

  // 5. Chronological scene beats (or clean raw topic fallback for casual/random text prompts)
  const beatSentences = (segmentFrames || [])
    .map((frame) => formatBeatForMuse(frame?.beat || frame, {
      primaryCharacterTag,
      hasClonedAudio,
      voiceEnabled,
      isExternalVoiceTrack,
    }))
    .filter(Boolean);

  if (beatSentences.length > 0) {
    sections.push(beatSentences.join(' '));
  } else if (cleanText(topic)) {
    const cleanTopic = cleanText(topic);
    sections.push(cleanTopic.endsWith('.') ? cleanTopic : `${cleanTopic}.`);
  }

  // 6. Optional user revision request (for beat recreation)
  if (cleanText(changeRequest)) {
    const cleanChange = cleanText(changeRequest);
    sections.push(cleanChange.endsWith('.') ? cleanChange : `${cleanChange}.`);
  }

  // 7. Continuous single-take framing for long 20-30s shots when requested
  if (singleTake && Number(durationSec) >= 20) {
    sections.push('One continuous shot, no cuts.');
  }

  // 8. Sound constraints (Meta Muse 2 skill Section 4)
  if (isExternalVoiceTrack || !voiceEnabled) {
    sections.push(soundEffectsEnabled ? 'Natural ambient sound and subtle foley only. No speech. No music.' : 'No speech. No music.');
  } else {
    sections.push('No music.');
  }

  return normalizeMuseReferenceTags(sections.filter(Boolean).join(' '), {
    imageCount: references.length,
    audioCount: hasClonedAudio ? 1 : 0,
    videoCount: 0,
  });
}
