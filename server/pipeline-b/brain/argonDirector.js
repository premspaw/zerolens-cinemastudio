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

const KEY_FILE_PATH = path.join(process.cwd(), 'new-zerolens-api.json');

/**
 * Returns an authenticated GoogleGenAI client (Vertex AI or API Key).
 */
export async function getArgonGenAIClient({ vertexLocation, requireVertex = false, timeoutMs } = {}) {
  const rawJson = (process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON || process.env.GOOGLE_APPLICATION_CREDENTIALS_J || process.env.NEW_GOOGLE_APPLICATION_CREDENTIALS_JSON || '').trim();
  const keyFilePath = process.env.GOOGLE_APPLICATION_CREDENTIALS || KEY_FILE_PATH;
  let vertexSetupError = null;
  let authOptions = null;

  if (rawJson) {
    try {
      const credentials = JSON.parse(rawJson.replace(/^['"]|['"]$/g, ''));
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
        return {
          client: new GoogleGenAI({
            vertexai: true,
            project: String(process.env.GOOGLE_PROJECT_ID || authOptions.credentials?.project_id || 'new-zerolens-api').trim(),
            location: vertexLocation || 'global', // gemini-4-argon is only published under 'global'
            googleAuthOptions: authOptions,
            ...(Number.isFinite(Number(timeoutMs)) && Number(timeoutMs) > 0
              ? { httpOptions: { timeout: Number(timeoutMs) } }
              : {}),
          }),
          mode: 'vertex',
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
  const { client } = await getArgonGenAIClient();
  if (!client) throw new Error('Argon GenAI client not configured');

  const models = ['gemini-4-argon'];
  for (const model of models) {
    try {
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
 * Generates an EditManifest tailored to the user's script and video duration
 * when the external AI endpoint is unreachable.
 */
function createScriptCalibratedFallback(userScript, rawDuration = 30, rawWords = [], cuttingPace = 'normal') {
  const fallback = JSON.parse(JSON.stringify(CALIBRATED_DEFAULT_MANIFEST));
  const cleanScript = String(userScript || '').trim();
  const safeDur = Math.max(1.5, Number(rawDuration) || 30);

  if (Array.isArray(rawWords) && rawWords.length > 0) {
    const wordEdl = buildWordDrivenCutEdl(rawWords, safeDur, undefined, cuttingPace);
    if (wordEdl.length > 0) {
      fallback.edlSegments = wordEdl;
      fallback.scenes = wordEdl.map((seg, i) => {
        const segWords = rawWords.filter((w) => w.start >= seg.rawStart - 0.04 && w.start <= seg.rawEnd + 0.04);
        const phrase = segWords.map((w) => w.word).join(' ').trim() || `Beat ${i + 1}`;
        return {
          segIdx: i,
          template: i === 0 ? 'CONCEPT_HOOK' : 'DUAL_CARDS',
          title: phrase.split(/\s+/).slice(0, 4).join(' ').toUpperCase(),
          subtitle: phrase,
          motionIntent: i === 0 ? 'Snappy hook zoom punch-in' : 'Dynamic word-synced Yapping callout',
          badgeText: i === 0 ? 'HOOK' : 'KEY BEAT',
          accentColor: ['#10b981', '#38bdf8', '#f59e0b', '#ec4899'][i % 4],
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
        color: ['#10b981', '#38bdf8', '#f59e0b'][i % 3],
      }));
    }
  }

  const durationScale = Math.max(0.2, Math.min(2.5, safeDur / 30));
  const zoomCycle = [1.0, 1.15, 1.04, 1.18];
  fallback.edlSegments = fallback.edlSegments
    .filter((seg) => seg.layout !== 'APPENDED_FULL_ANIMATION')
    .map((seg, i) => ({
      ...seg,
      layout: i % 2 === 1 ? 'negative_space_overlay' : 'jump_cut_only',
      zoom: zoomCycle[i % zoomCycle.length],
      rawStart: Math.min(safeDur - 0.3, +(seg.rawStart * durationScale).toFixed(2)),
      rawEnd: Math.min(safeDur, +(seg.rawEnd * durationScale).toFixed(2)),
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
  cuttingPace = 'normal',
  onLog = () => {},
}) {
  onLog('ARGON_ANALYSIS_STARTED', { videoPath, cloudVideoUrl, hasScript: !!userScript, rawDuration, cuttingPace });

  const { client, mode } = await getArgonGenAIClient();
  if (!client) {
    onLog('ARGON_CLIENT_UNCONFIGURED', { reason: 'No valid Vertex or Gemini API key found' });
    const fb = createScriptCalibratedFallback(userScript, rawDuration, rawWords, cuttingPace);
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

      // Strategy D: Safety audio-track fallback for large files when cloud file upload is not active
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
        ]);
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
    const userPromptText = `
Analyze this talking-head video and audio stream with frame-level accuracy.
TOTAL RAW DURATION: ${rawDuration.toFixed(2)}s
CLOUD MEDIA REFERENCE: ${cloudVideoUrl || 'workspace-local'}
GROUND TRUTH SCRIPT:
"""
${cleanedGroundTruthScript || 'Deliver a punchy, confident, stumble-free explainer reel on the core subject.'}
"""

${wordTranscript ? `
REAL WORD-LEVEL TRANSCRIPT (Whisper ASR on the raw audio — this is the ground truth of what was actually said, with exact raw timestamps in seconds):
"""
${wordTranscript}
"""
` : ''}
INSTRUCTIONS (Wonder editorial contract):
1. Read the transcript sentence by sentence. Group words into sentences/takes.
2. If the speaker repeats or restarts a sentence, KEEP ONLY the last complete, clean take and cut the earlier aborted attempts entirely.
3. Cut fillers (um, uh, like, you know), stutters, false starts, pre-speech settling and long dead air.
4. NEVER cut inside a kept sentence — never drop meaningful words. Every word of every kept take must survive.
5. EDL rawStart/rawEnd MUST land exactly on word timestamps from the transcript (rawStart = first kept word's start, rawEnd = last kept word's end).
6. Each scene's subtitle must quote the exact kept words of its segment (no paraphrasing), and each scene must carry a specific motion idea for those words.
7. CUTTING PACE DIRECTIVE (${String(cuttingPace).toUpperCase()}): ${cuttingPace === 'fast' ? 'Fast energetic cuts: trim any dead air >= 0.22s with tight word edges.' : cuttingPace === 'slow' ? 'Slow clean phrasing: WAIT for the speaker to clearly finish every word and complete sentence/thought before cutting; keep 95ms+ breath tails and only cut dead air >= 0.70s.' : 'Normal natural pace: cut awkward pauses >= 0.38s while preserving natural 50ms breath tails.'}
8. Output strict 1:1 duration EDL segments, alternating layout pacing, captions and sound effects.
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

    // 3. Candidate models with active Vertex gemini-2.5-flash
    const candidateModels = ['gemini-4-argon'];
    let lastError = null;

    for (const modelName of candidateModels) {
      try {
        const isThinking = /argon|thinking/i.test(modelName);
        onLog('INVOKING_GEMINI_DIRECTOR', { model: modelName, isThinking });

        const config = {
          systemInstruction: ARGON_AUTO_EDIT_SYSTEM_PROMPT,
          ...(isThinking ? { thinkingConfig: { thinkingLevel: 'medium' } } : {}),
          responseMimeType: 'application/json',
          responseSchema: EDIT_MANIFEST_JSON_SCHEMA,
        };

        let responseText = '';
        let rawResponse = null;
        try {
          rawResponse = await client.models.generateContent({
            model: modelName,
            contents,
            config,
          });
          responseText = rawResponse.text;
        } catch (schemaErr) {
          if (/RESOURCE_EXHAUSTED|429/i.test(schemaErr.message)) {
            onLog('RATE_LIMIT_BACKOFF_WAIT', { model: modelName, delayMs: 2500 });
            await new Promise((r) => setTimeout(r, 2500));
          }
          // If responseSchema or thinkingConfig is rejected, retry with standard JSON response
          onLog('SCHEMA_ATTEMPT_FALLBACK', { model: modelName, error: schemaErr.message });
          rawResponse = await client.models.generateContent({
            model: modelName,
            contents,
            config: {
              systemInstruction: ARGON_AUTO_EDIT_SYSTEM_PROMPT,
              responseMimeType: 'application/json',
            },
          });
          responseText = rawResponse.text;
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
    const fb = createScriptCalibratedFallback(userScript, rawDuration, rawWords, cuttingPace);
    fb.fallbackUsed = true;
    fb.fallbackError = err.message;
    return fb;
  } finally {
    if (tempAudioPath && fs.existsSync(tempAudioPath)) {
      try { fs.unlinkSync(tempAudioPath); } catch {}
    }
  }
}

