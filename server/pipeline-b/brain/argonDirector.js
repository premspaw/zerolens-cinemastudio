// server/pipeline-b/brain/argonDirector.js — Gemini 4 Argon Creative Director & Editor
// Strict ZeroLens Law: File must remain <= 600 lines.

import fs from 'fs';
import path from 'path';
import { spawnSync } from 'child_process';
import { GoogleGenAI } from '@google/genai';
import { GoogleAuth } from 'google-auth-library';
import { ARGON_AUTO_EDIT_SYSTEM_PROMPT } from './argonPrompts.js';
import {
  EDIT_MANIFEST_JSON_SCHEMA,
  CALIBRATED_DEFAULT_MANIFEST,
  validateAndSanitizeManifest,
} from './manifestSchema.js';
import { buildWordDrivenCutEdl, buildCaptionSegments } from '../media/wordTranscriber.js';
import { extractGeminiUsage } from '../../lib/vertexTokenPricing.js';
import { inferVisualDirection } from '../media/motionStyleProfiles.js';
import { selectSmartGeminiModels, normalizeBrainKey } from '../../routes/edits/shared/llm.js';

const KEY_FILE_PATH = [
  path.join(process.cwd(), 'zerolensai-sa.json'),
  path.join(process.cwd(), 'new-zerolens-api.json'),
].find((p) => fs.existsSync(p)) || path.join(process.cwd(), 'zerolensai-sa.json');
const _forbiddenArgonModelsUntil = new Map();
const FORBIDDEN_MODEL_TTL_MS = 30 * 60 * 1000;

function isArgonModelTemporarilyForbidden(modelName = '') {
  const exp = _forbiddenArgonModelsUntil.get(modelName);
  if (!exp) return false;
  if (Date.now() > exp) {
    _forbiddenArgonModelsUntil.delete(modelName);
    return false;
  }
  return true;
}

function markArgonModelForbidden(modelName = '') {
  if (modelName) _forbiddenArgonModelsUntil.set(modelName, Date.now() + FORBIDDEN_MODEL_TTL_MS);
}

/**
 * Returns an authenticated GoogleGenAI client (Vertex AI or API Key).
 */
/**
 * Resolves the exact working Vertex AI multi-region for each Gemini model:
 * - gemini-4-neon -> 'eu' (avoids 403 on 'global' / 'us')
 * - gemini-4-hydrogen / argon / carbon -> 'us' (avoids 429 on 'global')
 * - gemini-3.8-* -> 'global'
 * - gemini-2.5-* / 1.5-* -> 'us-central1'
 */
export function resolveArgonModelLocation(model) {
  const m = String(model || '').trim().toLowerCase();
  if (m.includes('neon')) return 'eu';
  if (m.includes('hydrogen') || m.includes('argon') || m.includes('carbon')) return 'us';
  if (m.includes('3.8')) return 'global';
  if (m.includes('2.5') || m.includes('1.5')) return 'us-central1';
  return 'us';
}

export async function getArgonGenAIClient({ model, vertexLocation, requireVertex = false, timeoutMs } = {}) {
  // 1. PRIMARY: Google AI Studio Prepay Key (`GEMINI_API_KEY`) — supports Gemini 4 Hydrogen, Neon, Carbon + Files API video upload
  const aiStudioKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_STUDIO_API_KEY || '').trim();
  if (!requireVertex && aiStudioKey && aiStudioKey !== 'VERTEX_AI_CLIENT') {
    return {
      client: new GoogleGenAI({
        apiKey: aiStudioKey,
        ...(Number.isFinite(Number(timeoutMs)) && Number(timeoutMs) > 0
          ? { httpOptions: { timeout: Number(timeoutMs) } }
          : {}),
      }),
      mode: 'ai-studio',
      location: 'global',
      token: null,
    };
  }

  const rawJson = (process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON || process.env.GOOGLE_APPLICATION_CREDENTIALS_J || process.env.NEW_GOOGLE_APPLICATION_CREDENTIALS_JSON || '').trim();
  const keyFilePath = process.env.GOOGLE_APPLICATION_CREDENTIALS || KEY_FILE_PATH;
  let vertexSetupError = null;
  let authOptions = null;

  if (rawJson) {
    try {
      let clean = rawJson.replace(/^['"]|['"]$/g, '').trim();
      if (!clean.startsWith('{') && clean.length > 50) {
        const decoded = Buffer.from(clean, 'base64').toString('utf8').trim();
        if (decoded.startsWith('{')) clean = decoded;
      }
      const credentials = JSON.parse(clean);
      if (credentials.private_key) credentials.private_key = credentials.private_key.replace(/\\n/g, '\n');
      authOptions = { credentials };
    } catch (e) {
      vertexSetupError = e;
    }
  } else if (fs.existsSync(keyFilePath)) {
    process.env.GOOGLE_APPLICATION_CREDENTIALS = keyFilePath;
    authOptions = { keyFilename: keyFilePath };
  }

  if (authOptions) {
    try {
      const auth = new GoogleAuth({
        ...(authOptions.credentials ? { credentials: authOptions.credentials } : { keyFile: authOptions.keyFilename }),
        scopes: ['https://www.googleapis.com/auth/cloud-platform'],
      });
      const client = await auth.getClient();
      const tokenRes = await client.getAccessToken();
      const token = tokenRes.token || tokenRes;
      if (token) {
        let saProjectId = authOptions.credentials?.project_id || '';
        if (!saProjectId && authOptions.keyFilename && fs.existsSync(authOptions.keyFilename)) {
          try { saProjectId = JSON.parse(fs.readFileSync(authOptions.keyFilename, 'utf8'))?.project_id || ''; } catch (_) {}
        }
        const resolvedLocation = vertexLocation || resolveArgonModelLocation(model);
        return {
          client: new GoogleGenAI({
            vertexai: true,
            project: String(saProjectId || process.env.GOOGLE_PROJECT_ID || 'zerolensai').trim(),
            location: resolvedLocation,
            googleAuthOptions: authOptions,
            ...(Number.isFinite(Number(timeoutMs)) && Number(timeoutMs) > 0
              ? { httpOptions: { timeout: Number(timeoutMs) } }
              : {}),
          }),
          mode: 'vertex',
          location: resolvedLocation,
          token,
        };
      }
    } catch (vertexErr) {
      vertexSetupError = vertexErr;
      console.warn('[ARGON-DIRECTOR] Vertex client setup notice:', vertexErr.message);
    }
  } else if (!vertexSetupError) {
    vertexSetupError = new Error('Neither GOOGLE_APPLICATION_CREDENTIALS_JSON nor service-account JSON file was found.');
  }

  // Vertex AI only: Google AI Studio / API-key fallback is intentionally disabled.
  return { client: null, mode: 'vertex-unavailable', error: vertexSetupError };
}

/**
 * Live Google Search grounding tool for Argon 4
 */
export async function callArgonSearchTool(query) {
  const models = [...new Set([
    process.env.PRIMARY_MODEL || 'gemini-4-hydrogen',
    process.env.CARBON_MODEL || 'gemini-4-carbon',
    process.env.VIDEO_DIRECTOR_MODEL || 'gemini-4-neon',
  ].filter(Boolean))];
  for (const model of models) {
    try {
      const { client } = await getArgonGenAIClient({ model });
      if (!client) continue;
      const response = await client.models.generateContent({
        model,
        contents: query,
        config: {
          tools: [{ googleSearch: {} }],
        },
      });
      return {
        text: response.text,
        modelUsed: model,
      };
    } catch (err) {
      console.warn(`[ARGON-SEARCH] ${model} search failed:`, err.message);
    }
  }
  throw new Error('Argon search failed across candidate models');
}

/**
 * Safely extracts JSON text from a @google/genai response (handles thinking parts & markdown fences).
 */
function extractGeminiJsonText(rawResponse) {
  let txt = typeof rawResponse?.text === 'string' ? rawResponse.text : '';
  if (!txt.trim()) {
    const parts = rawResponse?.candidates?.[0]?.content?.parts;
    if (Array.isArray(parts)) {
      txt = parts
        .filter((p) => p && !p.thought && typeof p.text === 'string')
        .map((p) => p.text)
        .join('\n');
    }
  }
  return String(txt || '')
    .replace(/^\s*```(?:json)?\s*/i, '')
    .replace(/\s*```\s*$/i, '')
    .trim();
}

/**
 * Generates an EditManifest tailored to the user's script, topic context, and editing pace
 * when the external AI endpoint is unreachable.
 */
function createScriptCalibratedFallback(
  userScript,
  rawDuration = 30,
  rawWords = [],
  cuttingPace = 'normal',
  templateId = 'storyExplainer'
) {
  const fallback = JSON.parse(JSON.stringify(CALIBRATED_DEFAULT_MANIFEST));
  const cleanScript = String(userScript || '').trim();
  const safeDur = Math.max(1.5, Number(rawDuration) || 30);
  const wordText = Array.isArray(rawWords) && rawWords.length > 0 ? rawWords.map((w) => w.word).join(' ') : cleanScript;
  const dir = inferVisualDirection({ templateId, text: wordText });
  fallback.visualDirection = {
    domain: dir.domain,
    designStyle: dir.designStyle,
    paletteMood: dir.paletteMood,
    primaryAccent: dir.primaryAccent,
    secondaryAccent: dir.secondaryAccent,
    editingRhythmNote: `Context-calibrated ${cuttingPace} pace in ${dir.label} style`,
  };

  if (Array.isArray(rawWords) && rawWords.length > 0) {
    const wordEdl = buildWordDrivenCutEdl(rawWords, safeDur, undefined, cuttingPace);
    if (wordEdl.length > 0) {
      const heroIdx = wordEdl.length >= 4 ? Math.floor(wordEdl.length * 0.5) : -1;
      fallback.edlSegments = wordEdl.map((seg, i) => {
        const segDur = seg.editEnd - seg.editStart;
        const isHook = i === 0 && segDur >= 1.2;
        const isHero = i === heroIdx && segDur >= 2.0;
        const isCallout = !isHook && !isHero && segDur >= 1.6 && i % 3 === 1;
        const shouldAnimate = isHook || isHero || isCallout;
        return {
          ...seg,
          layout: isHero ? 'full_broll_cutaway' : shouldAnimate ? 'negative_space_overlay' : 'jump_cut_only',
          placement: isHero ? 'fullscreen' : shouldAnimate ? (i % 2 === 0 ? 'above_head' : 'below_chin') : 'none',
          tier: (isHook || isHero) ? 'tier3_hero' : isCallout ? 'tier2_callout' : 'tier1_rhythm',
          beatRole: isHook ? 'hook' : isHero ? 'explanation' : shouldAnimate ? 'emphasis' : 'clean_breath',
        };
      });
      fallback.scenes = fallback.edlSegments.map((seg, i) => {
        const segWords = rawWords.filter((w) => w.start >= seg.rawStart - 0.04 && w.start <= seg.rawEnd + 0.04);
        const phrase = segWords.map((w) => w.word).join(' ').trim() || `Beat ${i + 1}`;
        const shouldAnimate = seg.placement !== 'none';
        return {
          segIdx: i,
          tier: seg.tier,
          shouldAnimate,
          placement: seg.placement,
          visualStyle: dir.designStyle,
          beatRole: seg.beatRole,
          template: seg.placement === 'fullscreen' ? 'FULLSCREEN_EXPLAINER' : shouldAnimate ? 'CONCEPT_HOOK' : 'CLEAN_SPEAKER',
          title: phrase.split(/\s+/).slice(0, 4).join(' ').toUpperCase(),
          subtitle: phrase,
          motionIntent: shouldAnimate
            ? `${dir.label} (${cuttingPace} pace): visually illustrate "${phrase}" cleanly without clutter`
            : 'Clean unobstructed speaker delivery for natural breathing room',
          badgeText: i === 0 ? 'HOOK' : seg.placement === 'fullscreen' ? 'VISUAL STORY' : 'KEY POINT',
          accentColor: dir.primaryAccent,
          items: [],
        };
      });
      fallback.captions = buildCaptionSegments(rawWords).map((c) => ({
        start: c.start,
        end: c.end,
        words: c.words.map((w) => w.word),
      }));
      const validated = validateAndSanitizeManifest(fallback, safeDur);
      return validated.manifest;
    }
  }

  if (cleanScript) {
    const sentences = cleanScript
      .split(/[.!?]+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 2);

    if (sentences.length > 0) {
      fallback.scenes[0].title = sentences[0].slice(0, 32).toUpperCase();
      fallback.scenes[0].subtitle = sentences[0];
    }
    if (sentences.length > 1) {
      fallback.scenes[1].title = 'THE BREAKDOWN';
      fallback.scenes[1].subtitle = sentences[1];
    }
    if (sentences.length > 2) {
      fallback.scenes[2].title = 'KEY TAKEAWAYS';
      fallback.scenes[2].items = sentences.slice(2, 5).map((sent, i) => ({
        label: `${i + 1}. ${sent.slice(0, 24)}`,
        sublabel: sent.slice(24, 60),
        color: [dir.primaryAccent, dir.secondaryAccent, '#f59e0b'][i % 3],
      }));
    }
  }

  const durationScale = Math.max(0.2, Math.min(2.5, safeDur / 30));
  const zoomCycle = [1.0, 1.12, 1.04, 1.15];
  fallback.edlSegments = fallback.edlSegments
    .filter((seg) => seg.layout !== 'APPENDED_FULL_ANIMATION')
    .map((seg, i) => ({
      ...seg,
      layout: i === 2 ? 'full_broll_cutaway' : i % 2 === 1 ? 'negative_space_overlay' : 'jump_cut_only',
      placement: i === 2 ? 'fullscreen' : i % 2 === 1 ? 'above_head' : 'none',
      tier: i === 0 || i === 2 ? 'tier3_hero' : i % 2 === 1 ? 'tier2_callout' : 'tier1_rhythm',
      zoom: zoomCycle[i % zoomCycle.length],
      rawStart: Math.min(safeDur - 0.3, +(seg.rawStart * durationScale).toFixed(2)),
      rawEnd: Math.min(safeDur, +(seg.rawEnd * durationScale).toFixed(2)),
    }));
  fallback.scenes = fallback.scenes.map((sc, i) => ({
    ...sc,
    visualStyle: dir.designStyle,
    accentColor: dir.primaryAccent,
    shouldAnimate: fallback.edlSegments[i]?.placement !== 'none',
    placement: fallback.edlSegments[i]?.placement || 'above_head',
  }));

  const validated = validateAndSanitizeManifest(fallback, safeDur);
  return validated.manifest;
}

/**
 * Main Director function: Invokes Gemini 4 Argon to analyze video and ground-truth script.
 */
export async function analyzeVideoWithArgon({
  videoPath,
  cloudVideoUrl = '',
  mimeType = 'video/mp4',
  userScript = '',
  rawDuration = 30,
  wordTranscript = '',
  rawWords = [],
  retakeCandidates = [],
  cuttingPace = 'normal',
  templateId = 'storyExplainer',
  engine = '',
  modelOverride = '',
  onLog = () => {},
}) {
  onLog('ARGON_ANALYSIS_STARTED', { videoPath, cloudVideoUrl, hasScript: !!userScript, rawDuration, cuttingPace, templateId });

  const { client, mode } = await getArgonGenAIClient();
  if (!client) {
    onLog('ARGON_CLIENT_UNCONFIGURED', { reason: 'No valid Vertex or Gemini API key found' });
    const fb = createScriptCalibratedFallback(userScript, rawDuration, rawWords, cuttingPace, templateId);
    fb.fallbackUsed = true;
    return fb;
  }

  let tempAudioPath = null;
  try {
    let videoPart = null;

    // 1. Prepare multimodal video/audio payload for Gemini 4 Argon
    if (fs.existsSync(videoPath)) {
      const stats = fs.statSync(videoPath);

      // Strategy A: If Gemini File API is available (supports up to 2GB cloud files)
      if (client.files && typeof client.files.upload === 'function') {
        try {
          onLog('UPLOADING_VIDEO_TO_GEMINI_FILES_API', { videoPath, sizeBytes: stats.size });
          let uploadedFile = await client.files.upload({
            file: videoPath,
            mimeType: mimeType || 'video/mp4',
          });
          let pollAttempts = 0;
          while (uploadedFile.state === 'PROCESSING' && pollAttempts < 30) {
            await new Promise((r) => setTimeout(r, 1500));
            uploadedFile = await client.files.get({ name: uploadedFile.name });
            pollAttempts++;
          }
          if (uploadedFile.state === 'ACTIVE') {
            videoPart = {
              fileData: {
                fileUri: uploadedFile.uri,
                mimeType: uploadedFile.mimeType || 'video/mp4',
              },
            };
            onLog('GEMINI_FILE_ACTIVE', { fileUri: uploadedFile.uri });
          }
        } catch (fileErr) {
          onLog('GEMINI_FILE_UPLOAD_FAILED', { error: fileErr.message });
        }
      }

      // Strategy B: Cloud Storage URI (gs://) for Vertex AI native ingestion
      if (!videoPart && typeof cloudVideoUrl === 'string' && cloudVideoUrl.startsWith('gs://')) {
        videoPart = {
          fileData: {
            fileUri: cloudVideoUrl,
            mimeType: mimeType || 'video/mp4',
          },
        };
        onLog('USING_GCS_CLOUD_URI_FOR_VERTEX', { gcsUri: cloudVideoUrl });
      }

      // Strategy C: Inline base64 for files <= 20MB
      if (!videoPart && stats.size > 0 && stats.size <= 20 * 1024 * 1024) {
        onLog('ENCODING_INLINE_VIDEO_FOR_VERTEX', { sizeBytes: stats.size });
        const base64Data = fs.readFileSync(videoPath).toString('base64');
        videoPart = {
          inlineData: {
            mimeType: mimeType || 'video/mp4',
            data: base64Data,
          },
        };
      }

      // Strategy D: Compact low-res video+audio proxy for files > 20MB (keeps visual framing + retakes visible to Argon)
      if (!videoPart && stats.size > 20 * 1024 * 1024) {
        onLog('EXTRACTING_COMPACT_VIDEO_PROXY_FOR_ARGON', { originalSizeBytes: stats.size });
        const tempProxyPath = path.join(path.dirname(videoPath), `argon_proxy_${Date.now()}.mp4`);
        const proxyFps = rawDuration > 150 ? '2' : rawDuration > 75 ? '3' : '6';
        try {
          const proxyProc = spawnSync('ffmpeg', [
            '-y', '-i', videoPath,
            '-vf', "scale='min(480,iw)':-2", '-r', proxyFps,
            '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '34', '-pix_fmt', 'yuv420p',
            '-c:a', 'aac', '-b:a', '48k', '-ac', '1', '-ar', '16000',
            '-movflags', '+faststart',
            tempProxyPath,
          ], { timeout: 180000 });
          if (proxyProc.status === 0 && fs.existsSync(tempProxyPath)) {
            const proxyBytes = fs.statSync(tempProxyPath).size;
            if (proxyBytes > 0 && proxyBytes <= 18 * 1024 * 1024) {
              const proxyBase64 = fs.readFileSync(tempProxyPath).toString('base64');
              videoPart = { inlineData: { mimeType: 'video/mp4', data: proxyBase64 } };
              onLog('VIDEO_PROXY_ENCODED_FOR_ARGON', { proxySizeBytes: proxyBytes, proxyFps });
            }
          }
        } catch {}
        try { if (fs.existsSync(tempProxyPath)) fs.unlinkSync(tempProxyPath); } catch {}
      }

      // Strategy E: Safety audio-track fallback if video proxy was still too large or unavailable
      if (!videoPart && stats.size > 20 * 1024 * 1024) {
        onLog('EXTRACTING_COMPACT_AUDIO_TRACK_FOR_ARGON', { originalSizeBytes: stats.size });
        tempAudioPath = path.join(path.dirname(videoPath), `argon_audio_${Date.now()}.mp3`);
        const proc = spawnSync('ffmpeg', [
          '-y',
          '-i', videoPath,
          '-vn',
          '-ac', '1',
          '-ar', '16000',
          '-b:a', '64k',
          tempAudioPath,
        ], { timeout: 120000 });
        if (proc.status === 0 && fs.existsSync(tempAudioPath)) {
          const audioBase64 = fs.readFileSync(tempAudioPath).toString('base64');
          videoPart = {
            inlineData: {
              mimeType: 'audio/mp3',
              data: audioBase64,
            },
          };
          onLog('AUDIO_EXTRACTED_FOR_ARGON', { audioSizeBytes: fs.statSync(tempAudioPath).size });
        }
      }
    }

    // 2. Prepare user prompt with ground truth script (strip scratched/crossed-out words so they are cut)
    const rawUserScript = String(userScript || '').trim();
    const cleanedGroundTruthScript = rawUserScript
      .replace(/~~[\s\S]*?~~/g, ' ')
      .replace(/<(?:del|s|strike)\b[^>]*>[\s\S]*?<\/(?:del|s|strike)>/gi, ' ')
      .replace(/\[(?:scratch|cut|skip|omit)\s*:[^\]]*\]/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const paceDirective =
      cuttingPace === 'fast'
        ? 'FAST ENERGETIC EDITING: Cut EVERY pause/dead air >= 0.18s on razor-sharp word edges! Break longer sentences at natural clauses into snappy 1.2s-2.3s beats with alternating camera zooms (1.0 -> 1.18 -> 1.02 -> 1.22 -> 1.0) so zoom-in AND zoom-out cuts feel genuinely fast. Place punchy visual accents on hooks/numbers/contrasts, keep rapid bridge clauses clean (shouldAnimate: false, placement: "none"), and NEVER emit APPENDED_FULL_ANIMATION (rawStart === rawEnd) so voiceover never drops out.'
        : cuttingPace === 'slow'
          ? 'SLOW CINEMATIC EDITING: WAIT for the speaker to clearly finish every word and complete thought; keep 95ms+ breath tails and only cut dead air >= 0.70s. Place only 2-4 sustained, unhurried animations (3.5s-7.5s each) over real spoken words, and leave generous clean speaker face time (shouldAnimate: false, placement: "none"). NEVER emit APPENDED_FULL_ANIMATION with rawStart === rawEnd.'
          : 'NORMAL EDITORIAL EDITING: Cut awkward pauses >= 0.35s while keeping natural 45ms breath tails and alternating 1.0x <-> 1.12x camera zooms. Keep ~45-60% of beats as clean unobstructed speaker (shouldAnimate: false, placement: "none", layout: "jump_cut_only"), place compact floating speaker-safe overlays on key points, and use 1-2 full-screen animations (layout: "full_broll_cutaway", placement: "fullscreen") strictly over real spoken dialogue (NEVER silent APPENDED_FULL_ANIMATION).';

    const userPromptText = `
Analyze this talking-head video and audio stream with frame-level accuracy.
TOTAL RAW DURATION: ${rawDuration.toFixed(2)}s
CLOUD MEDIA REFERENCE: ${cloudVideoUrl || 'workspace-local'}
TEMPLATE PREFERENCE: ${templateId || 'storyExplainer'}
EDITING PACE: ${String(cuttingPace).toUpperCase()}
GROUND TRUTH SCRIPT:
"""
${cleanedGroundTruthScript || 'Deliver a punchy, confident, stumble-free explainer reel on the core subject.'}
"""

${wordTranscript ? `
REAL WORD-LEVEL TRANSCRIPT (ASR on the raw audio — this is the ground truth of what was actually said, with exact raw timestamps in seconds):
"""
${wordTranscript}
"""
` : ''}
${Array.isArray(retakeCandidates) && retakeCandidates.length > 0 ? `
DETERMINISTIC RETAKE CANDIDATES DETECTED (lexical similarity between adjacent takes — prefer keeping the LATER complete take and cutting the earlier aborted attempt):
${retakeCandidates.slice(0, 12).map((c, i) => `${i + 1}. EARLIER [${c.earlierStart}s-${c.earlierEnd}s]: "${c.earlierText}" -> RETAKE [${c.retakeStart}s-${c.retakeEnd}s]: "${c.retakeText}" (similarity=${c.similarity})`).join('\n')}
` : ''}
INSTRUCTIONS (Real Editor + Context-Aware Visual Direction):
1. Read the transcript sentence by sentence and understand the TRUE TOPIC & TONE (never force a technical/HUD style onto non-technical subjects).
2. Set top-level "visualDirection" (domain, designStyle, paletteMood, primaryAccent, secondaryAccent, editingRhythmNote) to fit the topic (and honor TEMPLATE PREFERENCE if explicit like paperCard or clay3d).
3. If the speaker repeats or restarts a sentence, KEEP ONLY the last complete, clean take and cut earlier aborted attempts entirely.
4. Cut fillers (um, uh, like, you know), stutters, false starts, pre-speech settling and long dead air. NEVER cut inside a kept sentence.
5. Group words into natural COMPLETE THOUGHTS / SENTENCES — never chop a thought into random bit-by-bit fragments just to spam animations.
6. EDL rawStart/rawEnd MUST land on word timestamps from the transcript (rawStart = first kept word's start, rawEnd = last kept word's end).
7. PACE DIRECTIVE: ${paceDirective}
8. For each scene: set "shouldAnimate" (true/false), "placement" ("none" | "above_head" | "below_chin" | "shoulder_left" | "shoulder_right" | "fullscreen"), "visualStyle", "beatRole", and a detailed "motionIntent" explaining the exact metaphor, objects, and smooth start->middle->exit choreography for those exact spoken words.
9. Output strict 1:1 duration EDL segments, matching scenes (segIdx aligned 1:1 to edlSegments[].idx), captions, and intentional \`sfxEvents\` (each with exact edited-timeline \`time\`, \`segIdx\`, \`type\`, vivid ElevenLabs \`prompt\`, \`durationSeconds\`, \`intensity\`, and \`reason\` strictly anchored to animated entrances, cutaways, or key visual/spoken beats — never on quiet plain-speaker cuts).
`.trim();

    const contents = [
      {
        role: 'user',
        parts: [
          ...(videoPart ? [videoPart] : []),
          { text: userPromptText },
        ],
      },
    ];

    // 3. Candidate models: strictly Gemini 4 Dual-Brain Adapter (`Hydrogen`, `Carbon`, `Neon` only — zero 3.x / Argon models)
    const normalizedEngine = normalizeBrainKey(engine);
    const rawCandidateModels = selectSmartGeminiModels({
      role: 'wonder',
      engine: normalizedEngine,
      // Keep explicit Hydrogen -> Carbon using Hydrogen on Brain 1; auto-upgrade Smart Auto (`gemini`) to Carbon when video is attached
      hasMultimodalMedia: Boolean(videoPart) && normalizedEngine === 'gemini',
      modelOverride: modelOverride || null,
    });
    const candidateModels = rawCandidateModels.filter((m) => !isArgonModelTemporarilyForbidden(m));
    if (candidateModels.length === 0) candidateModels.push(...rawCandidateModels);
    let lastError = null;

    for (const modelName of candidateModels) {
      try {
        const isThinking = /argon|hydrogen|neon|carbon|thinking/i.test(modelName);
        const modelLocation = resolveArgonModelLocation(modelName);
        const { client: modelClient } = await getArgonGenAIClient({ model: modelName, vertexLocation: modelLocation });
        const activeClient = modelClient || client;
        onLog('INVOKING_GEMINI_DIRECTOR', { model: modelName, location: modelLocation, isThinking, cuttingPace, templateId });

        const outputBudget = rawDuration > 75 ? 24576 : 16384;
        const config = {
          systemInstruction: ARGON_AUTO_EDIT_SYSTEM_PROMPT,
          ...(isThinking ? { thinkingConfig: { thinkingLevel: rawDuration <= 25 ? 'low' : 'medium' } } : {}),
          responseMimeType: 'application/json',
          responseSchema: EDIT_MANIFEST_JSON_SCHEMA,
          maxOutputTokens: outputBudget,
        };

        let responseText = '';
        let rawResponse = null;
        try {
          rawResponse = await activeClient.models.generateContent({
            model: modelName,
            contents,
            config,
          });
          responseText = extractGeminiJsonText(rawResponse);
          if (!responseText) {
            throw new Error(`Empty text from schema call (finishReason=${rawResponse?.candidates?.[0]?.finishReason || 'unknown'})`);
          }
        } catch (schemaErr) {
          if (/403|PERMISSION_DENIED|404|NOT_FOUND|not\s+found/i.test(schemaErr.message || '')) {
            markArgonModelForbidden(modelName);
            throw schemaErr;
          }
          const isRateLimit = /RESOURCE_EXHAUSTED|429/i.test(schemaErr.message);
          if (isRateLimit) {
            onLog('RATE_LIMIT_BACKOFF_WAIT', { model: modelName, delayMs: 2500 });
            await new Promise((r) => setTimeout(r, 2500));
          }
          const keepSchema = isRateLimit || !/schema|INVALID_ARGUMENT|400/i.test(schemaErr.message);
          onLog('SCHEMA_ATTEMPT_FALLBACK', { model: modelName, keepSchema, error: schemaErr.message });
          rawResponse = await activeClient.models.generateContent({
            model: modelName,
            contents,
            config: {
              systemInstruction: ARGON_AUTO_EDIT_SYSTEM_PROMPT,
              ...(isThinking ? { thinkingConfig: { thinkingLevel: 'low' } } : {}),
              responseMimeType: 'application/json',
              ...(keepSchema ? { responseSchema: EDIT_MANIFEST_JSON_SCHEMA } : {}),
              maxOutputTokens: outputBudget,
            },
          });
          responseText = extractGeminiJsonText(rawResponse);
        }

        if (!responseText) {
          throw new Error(`Argon returned empty JSON response (finishReason=${rawResponse?.candidates?.[0]?.finishReason || 'unknown'})`);
        }

        const tokenUsage = extractGeminiUsage(
          rawResponse,
          JSON.stringify(contents).length,
          String(responseText || '').length
        );
        const parsed = JSON.parse(responseText);
        const { valid, manifest, errors } = validateAndSanitizeManifest(parsed, rawDuration);

        onLog('ARGON_RESPONSE_PARSED', {
          modelUsed: modelName,
          valid,
          errorsCount: errors.length,
          totalDuration: manifest.totalDuration,
          segmentsCount: manifest.edlSegments.length,
          designStyle: manifest.visualDirection?.designStyle || 'auto',
          tokenUsage,
        });
        manifest.fallbackUsed = false;
        manifest.modelUsed = modelName;
        manifest.tokenUsage = tokenUsage;
        return manifest;
      } catch (modelErr) {
        lastError = modelErr;
        onLog('MODEL_ATTEMPT_FAILED', { model: modelName, error: modelErr.message });
        if (/RESOURCE_EXHAUSTED|429/i.test(modelErr.message)) {
          await new Promise((r) => setTimeout(r, 2500));
        }
      }
    }

    throw lastError || new Error('All candidate models failed');
  } catch (err) {
    onLog('ARGON_DIRECTOR_FAILED', { error: err.message, fallbackUsed: true });
    console.warn('[ARGON-DIRECTOR] Fallback activated due to error:', err.message);
    const fb = createScriptCalibratedFallback(userScript, rawDuration, rawWords, cuttingPace, templateId);
    fb.fallbackUsed = true;
    fb.fallbackError = err.message;
    return fb;
  } finally {
    if (tempAudioPath && fs.existsSync(tempAudioPath)) {
      try { fs.unlinkSync(tempAudioPath); } catch {}
    }
  }
}

