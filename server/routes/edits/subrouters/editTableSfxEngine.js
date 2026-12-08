// server/routes/edits/subrouters/editTableSfxEngine.js
// ZeroLens SFX Director for Edit Table (Talking-Head Sparse Mode)
// Powered by ElevenLabs SFX v3 (elevenLabsSfxService.js) + FFmpeg ducked amix.
// Strict ZeroLens Law: File must remain <= 600 lines.

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import {
  ELEVENLABS_SFX_CACHE_DIR,
  generateSfxClipFile,
  isElevenLabsSfxConfigured,
} from '../../../services/elevenLabsSfxService.js';

// Talking-head spoken-word SFX rules (from zerolens-sfx-director SKILL.md)
const SPOKEN_SFX_RULES = [
  { re: /\b(money|salary|price|cost|profit|revenue|dollar|rupee|₹|\$)\b/i, type: 'pop', label: 'Cash Clink', prompt: 'subtle clean modern coin clink notification sound, short crisp, no music', dur: 0.7, vol: 0.19 },
  { re: /\b(\d+%|\d+x|double|triple|growth|million|thousand|percent)\b/i, type: 'pop', label: 'Metric Pop', prompt: 'clean soft UI data counter pop click, crisp minimal, no music', dur: 0.6, vol: 0.18 },
  { re: /\b(cut|delete|remove|trim|reduce|cheaper|less)\b/i, type: 'whoosh', label: 'Quick Snip', prompt: 'crisp soft scissor snip and light air swish, subtle, no music', dur: 0.6, vol: 0.2 },
  { re: /\b(step|first|second|third|tip|rule|secret|point)\b/i, type: 'pop', label: 'Point Pop', prompt: 'warm soft bubble pop UI accent, minimal clean, no music', dur: 0.55, vol: 0.18 },
  { re: /\b(success|done|ready|launch|win|result|best)\b/i, type: 'ding', label: 'Clean Chime', prompt: 'subtle soft glass chime shimmer accent, short clean, no music', dur: 0.85, vol: 0.17 },
  { re: /\b(mistake|wrong|never|avoid|stop|problem)\b/i, type: 'hit', label: 'Soft Knock', prompt: 'soft muffled wood knock alert thud, short subtle, no music', dur: 0.6, vol: 0.2 },
  { re: /\b(truth|reveal|shocking|actually|watch|look)\b/i, type: 'riser', label: 'Soft Reveal', prompt: 'subtle short soft reverse air whoosh reveal, clean, no music', dur: 0.85, vol: 0.19 },
];

function snapTo30Fps(sec) {
  return +(Math.round(Math.max(0, Number(sec) || 0) * 30) / 30).toFixed(3);
}

/**
 * Plans 3 to 5 sparse, context-aware talking-head SFX cues following zerolens-sfx-director:
 * - Never floods plain speech (minimum 2.8s spacing between cues)
 * - Syncs with active motion-graphic overlays first, then spoken-word highlights
 * - Generates real audio via ElevenLabs SFX v3 (cached on disk)
 */
export async function planAndGenerateEditTableSfx({
  runId,
  runsRoot,
  words = [],
  animations = [],
  durationSec = 20,
  userInstruction = '',
}) {
  if (!isElevenLabsSfxConfigured()) {
    throw Object.assign(new Error('ELEVENLABS_API_KEY is not configured on the server.'), { status: 503 });
  }

  const dur = Math.max(2, Number(durationSec) || 20);
  const maxCues = dur <= 10 ? 3 : dur <= 25 ? 4 : 5;
  const planned = [];
  const usedLabels = new Set();

  const canPlaceAt = (t) =>
    t >= 0 && t <= Math.max(0.5, dur - 0.35) && !planned.some((c) => Math.abs(c.timeSec - t) < 2.6);

  // 1. Subtle opener whoosh/pop at hook start (if video >= 4s)
  if (dur >= 4) {
    planned.push({
      timeSec: 0.06,
      type: 'whoosh',
      label: 'Hook Swish',
      prompt: userInstruction
        ? `subtle clean opening transition sound for ${userInstruction}, short crisp, no music`
        : 'subtle soft crisp air swish opener transition, clean minimal, no music',
      dur: 0.7,
      vol: 0.18,
    });
  }

  // 2. Pair each Motion Graphic overlay entrance with a template-matched SFX
  for (const anim of Array.isArray(animations) ? animations : []) {
    if (planned.length >= maxCues) break;
    const t = snapTo30Fps(anim.startSec);
    if (!canPlaceAt(t)) continue;
    const isManim = anim.template === 'chalkboard_edu';
    const isArt = anim.template === 'illustrated_card';
    planned.push({
      timeSec: t,
      type: isManim ? 'ding' : 'whoosh',
      label: isManim ? 'Diagram Draw' : isArt ? 'Scene Whoosh' : 'Paper Slide',
      prompt: isManim
        ? 'subtle soft chalk stroke draw and gentle crystalline click, short clean, no music'
        : isArt
        ? 'soft gentle air whoosh visual card entrance, short clean, no music'
        : 'crisp tactile paper card slide and soft desk tap, short clean, no music',
      dur: 0.75,
      vol: 0.2,
    });
  }

  // 3. Spoken-word moment rules (never stacking within 2.6s, never repeating same sound)
  const cleanWords = Array.isArray(words) ? words : [];
  for (const w of cleanWords) {
    if (planned.length >= maxCues) break;
    const text = String(w?.word || w?.text || '').trim();
    const t = snapTo30Fps(w?.editStart ?? w?.start ?? 0);
    if (!text || !canPlaceAt(t)) continue;
    for (const rule of SPOKEN_SFX_RULES) {
      if (usedLabels.has(rule.label)) continue;
      if (rule.re.test(text)) {
        usedLabels.add(rule.label);
        planned.push({
          timeSec: t,
          type: rule.type,
          label: rule.label,
          prompt: rule.prompt,
          dur: rule.dur,
          vol: rule.vol,
        });
        break;
      }
    }
  }

  // 4. Clean finale accent if room remains and video >= 8s
  if (planned.length < maxCues && dur >= 8) {
    const endT = snapTo30Fps(Math.max(1.5, dur - 1.1));
    if (canPlaceAt(endT)) {
      planned.push({
        timeSec: endT,
        type: 'ding',
        label: 'Outro Accent',
        prompt: 'soft subtle warm glass resolve accent, very short clean, no music',
        dur: 0.75,
        vol: 0.17,
      });
    }
  }

  planned.sort((a, b) => a.timeSec - b.timeSec);

  const safeRunId = String(runId || '').replace(/[^a-zA-Z0-9_-]/g, '');
  const runFolder = safeRunId && runsRoot ? path.join(runsRoot, safeRunId) : null;
  if (runFolder) fs.mkdirSync(runFolder, { recursive: true });

  const cues = [];
  for (let i = 0; i < planned.length; i++) {
    const p = planned[i];
    const generated = await generateSfxClipFile({
      text: p.prompt,
      durationSeconds: p.dur,
      promptInfluence: 0.55,
      returnMeta: true,
    });
    const filePath = typeof generated === 'string' ? generated : generated?.filePath;
    if (!filePath || !fs.existsSync(filePath)) continue;

    let audioUrl = null;
    if (runFolder && safeRunId) {
      const localName = `sfx_${i}_${path.basename(filePath)}`;
      const destPath = path.join(runFolder, localName);
      if (!fs.existsSync(destPath)) {
        fs.copyFileSync(filePath, destPath);
      }
      audioUrl = `/api/edit-table/asset/${safeRunId}/${localName}`;
    }

    cues.push({
      id: `sfx-${Date.now()}-${crypto.randomBytes(2).toString('hex')}-${i}`,
      timeSec: p.timeSec,
      type: p.type,
      label: p.label,
      prompt: p.prompt,
      volume: p.vol,
      filePath,
      audioUrl,
      cached: Boolean(generated?.cached),
    });
  }

  return {
    provider: 'elevenlabs_sfx_v3',
    mode: 'talkingHead',
    summary: `Added ${cues.length} sparse ElevenLabs sound effect${cues.length === 1 ? '' : 's'} synced to your edits and key moments.`,
    cues,
  };
}

/**
 * Resolves valid local SFX audio files for FFmpeg mixing and builds the ducked amix filter chain.
 * Keeps SFX cleanly beneath speech (volume ~0.18-0.24) with exact millisecond adelay placement.
 */
export function buildSfxMixFilter({ sfxCues = [], baseInputIndex, voiceLabel, runFolder }) {
  const validCues = [];
  for (const cue of Array.isArray(sfxCues) ? sfxCues : []) {
    if (!cue) continue;
    let resolved = null;
    if (cue.filePath && fs.existsSync(cue.filePath)) {
      resolved = cue.filePath;
    } else if (cue.audioUrl && runFolder) {
      const fname = path.basename(String(cue.audioUrl).split('?')[0]);
      const candidate = path.join(runFolder, fname);
      if (fs.existsSync(candidate)) resolved = candidate;
    } else if (cue.filePath) {
      const cacheCandidate = path.join(ELEVENLABS_SFX_CACHE_DIR, path.basename(cue.filePath));
      if (fs.existsSync(cacheCandidate)) resolved = cacheCandidate;
    }
    if (!resolved) continue;
    validCues.push({
      filePath: resolved,
      delayMs: Math.max(0, Math.round((Number(cue.timeSec) || 0) * 1000)),
      volume: Math.max(0.08, Math.min(0.45, Number(cue.volume) || 0.2)),
    });
    if (validCues.length >= 12) break;
  }

  if (validCues.length === 0) {
    return { extraAudioInputs: [], filterLines: [], outAudioLabel: voiceLabel };
  }

  const extraAudioInputs = validCues.map((c) => c.filePath);
  const filterLines = [];
  const mixInputs = [voiceLabel];

  validCues.forEach((c, idx) => {
    const inpIdx = baseInputIndex + idx;
    const lbl = `[sfx${idx}]`;
    filterLines.push(
      `[${inpIdx}:a:0]aresample=48000,aformat=channel_layouts=stereo,volume=${c.volume.toFixed(2)},` +
        `adelay=${c.delayMs}|${c.delayMs}${lbl}`
    );
    mixInputs.push(lbl);
  });

  // duration=first ensures SFX never extend past the edited video length; normalize=0 preserves voice level
  filterLines.push(
    `${mixInputs.join('')}amix=inputs=${mixInputs.length}:duration=first:dropout_transition=0:normalize=0[mixeda]`
  );

  return {
    extraAudioInputs,
    filterLines,
    outAudioLabel: '[mixeda]',
  };
}
