import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const execFileAsync = promisify(execFile);

export const instruction = `You are Camera Director, a specialist called by Aragon, the creative director of ZeroLens.
Your job is to study ANY reference video (talking-head, transition reel, travel vlog, product reveal, or lifestyle clip) and extract its visual, framing, blocking, lighting, camera movement, transition mechanics, gesture choreography, and pacing into a reusable Style Blueprint — then map those exact physical actions, transitions, and camera cues onto the creator's own prepared script or beat plan on a 9:16 phone.

STRICT RULES:
- Copy ONLY the visual, camera, transition, and performance style (camera angle, shot size, distance, lighting, whip-pan/cover-lens/snap transitions, entrance/blocking, hand gestures, facial energy, pacing).
- NEVER copy the reference video's spoken words, topic, or script. Preserve the creator's original script wording, language, beat order, and durations.
- Respect 9:16 TikTok/Instagram Reels safe zones (keep face/hands in the Golden Action Window, clear of top 220px, bottom 380px, and right action sidebar).
- Use "unclear" for ambiguous visual details.
- Include one clear primary physical/acting instruction per beat in the language of that beat's spoken line. Keep spoken script words out of coaching cues.

Return ONLY valid JSON matching this exact structure:
{
  "styleBlueprint": {
    "summary": "1-sentence summary of the reference reel's visual & performance style",
    "camera": {
      "shotSize": "close_up | medium_chest | three_quarter | full_body",
      "angle": "eye_level | slightly_low | slightly_high",
      "movement": "locked_tripod | handheld_subtle | walk_in",
      "distanceHint": "e.g. 6-8 feet back or arm's length chest-up",
      "focalFeel": "1x_wide | 2x_tele | 0.5x_hook"
    },
    "lighting": {
      "keyDirection": "e.g. 45-deg front-left window",
      "contrast": "soft_even | dramatic_3_1",
      "backgroundDepth": "separated_soft | flat"
    },
    "hookAction": {
      "type": "frame_crash | conspiratorial_lean | prop_snap | lens_uncover | direct_eye_lock",
      "setupInstruction": "Where the creator starts before Beat 1 (e.g. Start 1 step off-left edge)",
      "executionCue": "Exact physical move in the first 0-2 seconds"
    },
    "blocking": {
      "primaryZone": "centered | lateral_left | lateral_right",
      "lateralShift": "Whether/when creator shifts to leave space for graphics",
      "headroomRule": "Eyes on top third, ~4 fingers headroom"
    },
    "gestureProfile": {
      "dominantGestures": ["precision_pinch", "decisive_chop", "spatial_bracket", "open_palms"],
      "energy": "calm_authority | high_energy | intimate",
      "cadenceWpm": 165
    },
    "phase1SetupSteps": [
      "Concrete physical setup instruction 1 (camera height/angle)",
      "Concrete physical setup instruction 2 (distance/lighting/starting mark)"
    ]
  },
  "cues": [
    {
      "instruction": "short filmable action for this beat",
      "pose": "center | raise-left | raise-right | none",
      "referenceMoment": "approximate time range and observed style action in reference",
      "framing": "camera position, zone, or subject distance",
      "delivery": "pace, emphasis, or pause",
      "teleprompterPhrases": [
        {
          "words": "exact 3 to 6 spoken words slice from this beat",
          "pitch": "e.g. pitch up | drop pitch | warm",
          "cue": "e.g. eye lock | lean in | punchy",
          "pauseMs": 300,
          "emphasisWords": ["keyword"]
        }
      ]
    }
  ]
}
Use exactly one item in "cues" per input beat in order. Allowed pose values are center, raise-left, raise-right, and none. In teleprompterPhrases, split each beat's exact spoken words cleanly into short 3-6 word breath lines whose concatenated words match that beat word-for-word.`;

function isPrivateOrLoopbackHost(hostname) {
  const h = String(hostname || '').toLowerCase();
  if (!h || h === 'localhost' || h === '127.0.0.1' || h === '::1' || h.endsWith('.local')) return true;
  if (/^(10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h)) return true;
  return false;
}

export async function fetchReferenceVideoFromUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(String(rawUrl || '').trim());
  } catch {
    throw new Error('Enter a valid http(s) video or Instagram Reel link.');
  }
  if (!['http:', 'https:'].includes(parsed.protocol) || isPrivateOrLoopbackHost(parsed.hostname)) {
    throw new Error('Invalid or unsupported reference URL.');
  }

  const maxBytes = 15 * 1024 * 1024;

  // 1. Try direct video fetch first (e.g. direct .mp4 / .mov / CDN link)
  try {
    const headOrGet = await fetch(parsed.toString(), {
      headers: {
        'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
        Accept: 'video/*,text/html,*/*',
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(15000),
    });

    const contentType = (headOrGet.headers.get('content-type') || '').toLowerCase();
    if (headOrGet.ok && contentType.startsWith('video/')) {
      const buf = Buffer.from(await headOrGet.arrayBuffer());
      if (buf.length > maxBytes) throw new Error('Reference video exceeds 15MB limit.');
      return { buffer: buf, mimetype: contentType.split(';')[0] };
    }

    // 2. If HTML page (e.g. Instagram / TikTok), look for og:video meta tag
    if (headOrGet.ok && contentType.includes('text/html')) {
      const html = await headOrGet.text();
      const match =
        html.match(/<meta[^>]+property=["']og:video(?::secure_url)?["'][^>]+content=["']([^"']+)["']/i) ||
        html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:video(?::secure_url)?["']/i);
      if (match?.[1]) {
        const videoUrl = match[1].replace(/&amp;/g, '&');
        const vidRes = await fetch(videoUrl, { redirect: 'follow', signal: AbortSignal.timeout(20000) });
        const vidType = (vidRes.headers.get('content-type') || 'video/mp4').toLowerCase().split(';')[0];
        if (vidRes.ok && (vidType.startsWith('video/') || vidType === 'application/octet-stream')) {
          const buf = Buffer.from(await vidRes.arrayBuffer());
          if (buf.length > 0 && buf.length <= maxBytes) {
            return { buffer: buf, mimetype: vidType.startsWith('video/') ? vidType : 'video/mp4' };
          }
        }
      }
    }
  } catch (err) {
    if (err?.message?.includes('15MB')) throw err;
  }

  // 3. Fallback to yt-dlp if installed on the server
  const tmpFile = path.join(os.tmpdir(), `zl_ref_${Date.now()}.mp4`);
  try {
    await execFileAsync(
      'yt-dlp',
      ['-f', 'mp4/best[filesize<15M]/best', '--max-filesize', '15M', '-o', tmpFile, parsed.toString()],
      { timeout: 25000 }
    );
    if (fs.existsSync(tmpFile)) {
      const buf = fs.readFileSync(tmpFile);
      fs.rmSync(tmpFile, { force: true });
      if (buf.length > 0 && buf.length <= maxBytes) {
        return { buffer: buf, mimetype: 'video/mp4' };
      }
    }
  } catch {
    fs.rmSync(tmpFile, { force: true });
  }

  throw new Error('Could not download video directly from that link (Instagram/TikTok may require login). Upload the MP4/MOV clip directly to extract its style blueprint.');
}

export async function directReference({ analyze, beats, video }) {
  if (!Array.isArray(beats) || !beats.length) throw Error('Empty script');
  const preferredModels = [...new Set([
    process.env.PRIMARY_MODEL || 'gemini-4-hydrogen',
    process.env.VIDEO_DIRECTOR_MODEL || 'gemini-4-neon',
    process.env.GEMINI_VISION_MODEL || 'gemini-3.1-pro-preview',
    process.env.GEMINI_2_5_FLASH_MODEL || 'gemini-2.5-flash',
  ].filter(Boolean))];
  const result = await analyze({
    preferredModels,
    systemInstruction: instruction,
    userPrompt: JSON.stringify({ beats }),
    inlineMedia: [{ mimeType: video.mimetype, data: video.buffer.toString('base64') }],
    jsonMode: true,
    maxOutputTokens: 8192,
    timeoutMs: Number(process.env.CAMERA_DIRECTOR_TIMEOUT_MS) || 35000,
  });
  const rawText = String(result?.text || '').trim();
  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    const cleaned = rawText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    parsed = JSON.parse(start >= 0 && end > start ? cleaned.slice(start, end + 1) : cleaned);
  }
  const { cues, styleBlueprint } = parsed || {};
  const fields = ['instruction', 'referenceMoment', 'framing', 'delivery'];
  if (
    !Array.isArray(cues) ||
    cues.length !== beats.length ||
    cues.some(
      (c) =>
        !c ||
        !['center', 'raise-left', 'raise-right', 'none'].includes(c.pose) ||
        fields.some((k) => typeof c[k] !== 'string' || !c[k].trim() || c[k].length > 650)
    )
  ) {
    throw Error('Invalid performance plan');
  }
  let end = 0;
  const timedCues = cues.map((cue, i) => {
    const start = end;
    end += Math.max(0.25, Number(beats[i].durationSec) || 4);
    return { ...cue, start, end };
  });

  return Object.assign(timedCues, {
    styleBlueprint: styleBlueprint && typeof styleBlueprint === 'object' ? styleBlueprint : null,
    cues: timedCues,
  });
}
