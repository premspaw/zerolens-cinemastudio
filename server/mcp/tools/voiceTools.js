import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { v4 as uuidv4 } from 'uuid';
import {
  elevenLabsTextToSpeech,
  elevenLabsGenerateSoundEffect,
  FALLBACK_ELEVENLABS_VOICES
} from '../../services/elevenLabsVoiceService.js';
import { extractSpeechAudio, transcribeWords } from '../../pipeline-b/media/wordTranscriber.js';
import { fetchAllowedProxyResource as defaultFetchAllowed } from '../../utils/safeProxy.js';
import {
  GEMINI_PREBUILT_VOICES,
  GEMINI_TTS_VOICE_PROFILES,
  resolveVoiceProfile
} from '../../routes/edits/shared/voiceProfiles.js';

const GOOGLE_TTS_COST = 1;
const ELEVENLABS_TTS_COST = 2;
const SFX_COST = 1;

const GOOGLE_VOICES_BY_LOWER = new Map(GEMINI_PREBUILT_VOICES.map((v) => [v.toLowerCase(), v]));

const SUPPORTED_LANGUAGES = [
  { code: 'kn-IN', label: 'Kannada (ಕನ್ನಡ)' },
  { code: 'hi-IN', label: 'Hindi (हिन्दी)' },
  { code: 'ta-IN', label: 'Tamil (தமிழ்)' },
  { code: 'te-IN', label: 'Telugu (తెలుగు)' },
  { code: 'ml-IN', label: 'Malayalam (മലയാളം)' },
  { code: 'mr-IN', label: 'Marathi (मराठी)' },
  { code: 'bn-IN', label: 'Bengali (বাংলা)' },
  { code: 'gu-IN', label: 'Gujarati (ગુજરાતી)' },
  { code: 'pa-IN', label: 'Punjabi (ਪੰਜਾਬੀ)' },
  { code: 'ur-IN', label: 'Urdu (اردو)' },
  { code: 'en-IN', label: 'English (India)' },
  { code: 'en-US', label: 'English (US)' },
  { code: 'en-GB', label: 'English (UK)' },
  { code: 'es-ES', label: 'Spanish' },
  { code: 'fr-FR', label: 'French' },
  { code: 'de-DE', label: 'German' },
  { code: 'ja-JP', label: 'Japanese' },
  { code: 'ko-KR', label: 'Korean' },
  { code: 'ar-XA', label: 'Arabic' },
  { code: 'pt-BR', label: 'Portuguese' }
];

function ensurePlayableWav(rawBuffer, mimeType = '') {
  if (rawBuffer.length >= 12 && rawBuffer.subarray(0, 4).toString('ascii') === 'RIFF') {
    return rawBuffer;
  }
  let sampleRate = 24000;
  const rateMatch = String(mimeType || '').match(/rate=(\d+)/i);
  if (rateMatch) sampleRate = Number(rateMatch[1]) || 24000;

  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = sampleRate * numChannels * (bitsPerSample / 8);
  const blockAlign = numChannels * (bitsPerSample / 8);
  const dataSize = rawBuffer.length;

  const header = Buffer.alloc(44);
  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(36 + dataSize, 4);
  header.write('WAVE', 8, 'ascii');
  header.write('fmt ', 12, 'ascii');
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36, 'ascii');
  header.writeUInt32LE(dataSize, 40);
  return Buffer.concat([header, rawBuffer]);
}

async function synthesizeGoogleTts({ text, language = 'en-IN', voice = 'Kore', style = 'natural cinematic narration', pace = 'normal' }, deps = {}) {
  if (deps.synthesizeGoogleTts) {
    return await deps.synthesizeGoogleTts({ text, language, voice, style, pace });
  }

  const rawVoice = String(voice || 'Kore').trim();
  const profile = GEMINI_TTS_VOICE_PROFILES[rawVoice.toUpperCase()] || (rawVoice.includes('-') ? resolveVoiceProfile(rawVoice) : null);
  const voiceName = GOOGLE_VOICES_BY_LOWER.get(rawVoice.toLowerCase())
    || GOOGLE_VOICES_BY_LOWER.get(String(profile?.geminiVoice || '').toLowerCase())
    || 'Kore';
  const effectiveStyle = profile?.directorNotes
    ? `${style}. ${profile.directorNotes}`
    : style;
  const directorPrompt = [
    `# AUDIO PROFILE`,
    `Language: ${language}`,
    `Style: ${effectiveStyle}`,
    `Pace: ${pace}`,
    ``,
    `# TRANSCRIPT`,
    text
  ].join('\n');

  const payload = {
    contents: [{ role: 'user', parts: [{ text: directorPrompt }] }],
    generationConfig: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName }
        }
      }
    }
  };

  const model = 'gemini-2.5-flash-preview-tts';
  let result = null;

  // 1. Try Vertex AI first if token helper is available
  if (typeof deps.getVertexToken === 'function') {
    try {
      const token = await deps.getVertexToken();
      const projectId = deps.VERTEX_PROJECT_ID || process.env.GOOGLE_PROJECT_ID || 'zerolensai';
      if (token && projectId) {
        const endpoint = `https://us-central1-aiplatform.googleapis.com/v1beta1/projects/${projectId}/locations/us-central1/publishers/google/models/${model}:generateContent`;
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(45_000)
        });
        if (res.ok) {
          result = await res.json();
        }
      }
    } catch {
      // fall back to Google AI Studio API key
    }
  }

  // 2. Fallback to Google AI Studio API key
  if (!result) {
    const apiKey = (
      process.env.ADMIN_GOOGLE_API_KEY ||
      process.env.GOOGLE_API_KEY ||
      process.env.VITE_GOOGLE_API_KEY ||
      process.env.GEMINI_API_KEY ||
      ''
    ).trim();
    if (!apiKey) {
      throw new Error('Google TTS is not configured on this server (missing Vertex AI credentials and GOOGLE_API_KEY).');
    }
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(45_000)
    });
    result = await res.json();
    if (!res.ok || result?.error) {
      throw new Error(result?.error?.message || `Google TTS failed (HTTP ${res.status})`);
    }
  }

  const audioPart = result?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
  if (!audioPart?.inlineData?.data) {
    throw new Error('Google TTS returned no audio data.');
  }

  const rawBuffer = Buffer.from(audioPart.inlineData.data, 'base64');
  const wavBuffer = ensurePlayableWav(rawBuffer, audioPart.inlineData.mimeType);
  return { audioBuffer: wavBuffer, contentType: 'audio/wav', ext: 'wav', voiceUsed: voiceName };
}

function resolveElevenLabsVoiceId(voiceInput = '') {
  const raw = String(voiceInput || '').trim();
  if (!raw) return FALLBACK_ELEVENLABS_VOICES[0].voice_id; // Rachel
  const byName = FALLBACK_ELEVENLABS_VOICES.find(
    (v) => v.name.toLowerCase() === raw.toLowerCase() || v.voice_id === raw
  );
  return byName ? byName.voice_id : raw;
}

// Once uploaded, audio remains usable even if the optional gallery index is down.
async function recordAudioAsset(deps, asset) {
  const dbClient = deps.supabaseAdmin || deps.supabase;
  if (!dbClient) return;
  try {
    const { error } = await dbClient.from('assets').insert([asset]);
    if (error) throw error;
  } catch (error) {
    console.warn('[MCP Voice] Could not index audio asset:', error.message);
  }
}

async function refundCreditsSafe(user, amount, reason, deps, jobId) {
  try {
    if (typeof deps.refundCredits === 'function') {
      await deps.refundCredits(user.id, amount, reason, { jobId });
    }
  } catch (err) {
    console.warn(`[MCP Voice] Refund warning (${reason}):`, err?.message || err);
  }
}

export function getVoiceToolDefinitions() {
  return [
    {
      name: 'generate_voiceover',
      description:
        'Generates a studio-quality AI voiceover (MP3/WAV) and returns a public HTTPS audio_url ready to pass into render_motion_video or stitch_movie_clips. Supports Google Gemini TTS (1⚡ credit — best for Kannada kn-IN, Hindi hi-IN, Tamil ta-IN, Telugu te-IN, Malayalam ml-IN, Marathi, Bengali, Gujarati, Punjabi, English, and 20+ global languages) and ElevenLabs Multilingual v2 (2⚡ credits — expressive storytelling voices: Rachel, Adam, Sarah, Charlotte, Josh, George, Jessica, Brian, Lily, Daniel). Confirm the script, language, engine, and credit cost before calling.',
      inputSchema: {
        type: 'object',
        properties: {
          text: {
            type: 'string',
            description: 'The spoken script / narration text (max 3000 characters). Write in the target language script (e.g., Kannada script for kn-IN, Devanagari for hi-IN, or natural English).'
          },
          language: {
            type: 'string',
            description: 'Language code or name: e.g. "kn-IN" (Kannada), "hi-IN" (Hindi), "ta-IN" (Tamil), "te-IN" (Telugu), "ml-IN" (Malayalam), "mr-IN" (Marathi), "bn-IN" (Bengali), "gu-IN" (Gujarati), "en-IN" (Indian English), "en-US", "en-GB", "es-ES", "fr-FR", "ja-JP". Default: "en-IN"',
            default: 'en-IN'
          },
          engine: {
            type: 'string',
            enum: ['google', 'elevenlabs'],
            description: '"google" (Google Gemini TTS — 1⚡, best for Kannada & all Indian/local languages) or "elevenlabs" (ElevenLabs Multilingual v2 — 2⚡, cinematic English/global voices). Default: "google"',
            default: 'google'
          },
          voice: {
            type: 'string',
            description:
              'Voice name or profile ID. Supports ALL 30 Google Gemini TTS prebuilt voices (Achernar, Achird, Algenib, Algieba, Alnilam, Aoede, Autonoe, Callirrhoe, Charon, Despina, Enceladus, Erinome, Fenrir, Gacrux, Iapetus, Kore, Laomedeia, Leda, Orus, Puck, Pulcherrima, Rasalgethi, Sadachbia, Sadaltager, Schedar, Sulafat, Umbriel, Vindemiatrix, Zephyr, Zubenelgenubi) PLUS regional profile IDs (EN-IN, IN-SLANG, IN-NEERJA, IN-KAVYA, IN-ARJUN, HI-VIHAAN, HI-ANANYA, IN-HINGLISH, TE-MOHAN, TE-SHRUTI, KN-*, TA-*, ML-*). ElevenLabs voices: Rachel, Adam, Sarah, Charlotte, Josh, George, Jessica, Brian, Lily, Daniel, Antoni, Eric.'
          },
          style: {
            type: 'string',
            description: 'Delivery style direction (e.g. "warm energetic reel narrator", "calm cinematic trailer", "conversational UGC creator"). Default: "natural engaging narration"',
            default: 'natural engaging narration'
          },
          pace: {
            type: 'string',
            enum: ['slow', 'normal', 'fast'],
            description: 'Speaking pace. Default: "normal"',
            default: 'normal'
          },
          project_id: {
            type: 'string',
            description: 'Target project or folder ID. Default: "default"'
          }
        },
        required: ['text']
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        openWorldHint: true
      },
      provided_tool_annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        openWorldHint: true
      }
    },
    {
      name: 'generate_sfx',
      description:
        'Generates a realistic sound effect (SFX / foley / ambience) via ElevenLabs Sound Effects and returns a public HTTPS audio_url ready for render_motion_video or stitch_movie_clips. Costs 1⚡ Shorts credit (refunded on failure).',
      inputSchema: {
        type: 'object',
        properties: {
          prompt: {
            type: 'string',
            description: 'Vivid sound effect description (e.g. "deep cinematic bass impact followed by shimmering glass", "warm rain on a cafe window", "crisp paper page turn and whoosh").'
          },
          duration_seconds: {
            type: 'number',
            description: 'Duration in seconds (0.5 to 22). Default: 4',
            default: 4
          },
          project_id: {
            type: 'string',
            description: 'Target project or folder ID. Default: "default"'
          }
        },
        required: ['prompt']
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        openWorldHint: true
      },
      provided_tool_annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        openWorldHint: true
      }
    },
    {
      name: 'transcribe_audio',
      description:
        'Transcribes a public HTTPS audio or video URL (e.g., from generate_voiceover or the user\'s ZeroLens project) and returns exact word-level timestamps (start/end seconds) plus the full transcript. Use this before render_motion_video so every animated scene, headline, and beat syncs frame-accurately to the spoken audio. Free (0 credits).',
      inputSchema: {
        type: 'object',
        properties: {
          audio_url: {
            type: 'string',
            description: 'Public HTTPS URL of an audio (MP3/WAV/M4A) or video (MP4/MOV) file to transcribe.'
          }
        },
        required: ['audio_url']
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        openWorldHint: true
      },
      provided_tool_annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        openWorldHint: true
      }
    }
  ];
}

export async function executeGenerateVoiceover(args, user, deps = {}) {
  if (!user || !user.id) {
    throw new Error('Authentication required: user context missing.');
  }

  const {
    text,
    language = 'en-IN',
    engine = 'google',
    voice = '',
    style = 'natural engaging narration',
    pace = 'normal',
    project_id = 'default'
  } = args || {};

  const cleanText = String(text || '').trim();
  if (!cleanText) throw new Error('Missing or empty text parameter.');
  if (cleanText.length > 3000) throw new Error('Voiceover text exceeds 3000 characters.');

  const safeEngine = engine === 'elevenlabs' ? 'elevenlabs' : 'google';
  const cost = safeEngine === 'elevenlabs' ? ELEVENLABS_TTS_COST : GOOGLE_TTS_COST;

  const jobId = `mcp_audio_${uuidv4()}`;
  await deps.consumeCredits(user.id, cost, `MCP Voiceover (${safeEngine}, ${language})`, { jobId });

  try {
    let audioBuffer;
    let contentType;
    let ext;
    let voiceUsed;

    if (safeEngine === 'elevenlabs') {
      const voiceId = resolveElevenLabsVoiceId(voice);
      const speedMap = { slow: 0.85, normal: 1.0, fast: 1.15 };
      const ttsFn = deps.elevenLabsTextToSpeech || elevenLabsTextToSpeech;
      const out = await ttsFn({
        text: cleanText,
        voiceId,
        modelId: 'eleven_multilingual_v2',
        speed: speedMap[pace] || 1.0
      });
      audioBuffer = out.audioBuffer;
      contentType = out.contentType || 'audio/mpeg';
      ext = out.ext || 'mp3';
      voiceUsed = voice || voiceId;
    } else {
      const out = await synthesizeGoogleTts({ text: cleanText, language, voice: voice || 'Kore', style, pace }, deps);
      audioBuffer = out.audioBuffer;
      contentType = out.contentType || 'audio/wav';
      ext = out.ext || 'wav';
      voiceUsed = out.voiceUsed || voice || 'Kore';
    }

    if (!deps.storageService || typeof deps.storageService.uploadToGCS !== 'function') {
      throw new Error('Audio storage service is not configured on this server.');
    }

    const shortId = randomBytes(6).toString('base64url');
    const fileName = `v/${shortId}.${ext}`;
    const audioUrl = await deps.storageService.uploadToGCS(audioBuffer, fileName, contentType);

    if (!audioUrl) throw new Error('Audio storage did not return a URL.');
    await recordAudioAsset(deps, {
      user_id: user.id,
      url: audioUrl,
      name: `voiceover_${language}.${ext}`,
      type: 'audio',
      metadata: { engine: safeEngine, language, voice: voiceUsed, projectId: project_id, source: 'mcp_voiceover' }
    });

    return {
      status: 'completed',
      audio_url: audioUrl,
      engine: safeEngine,
      language,
      voice: voiceUsed,
      credits_used: cost,
      supported_languages_count: SUPPORTED_LANGUAGES.length,
      next_step: `Pass "${audioUrl}" as audio_url into render_motion_video or stitch_movie_clips.`
    };
  } catch (err) {
    await refundCreditsSafe(user, cost, `MCP Voiceover failed refund (${safeEngine})`, deps, jobId);
    throw err;
  }
}

export async function executeGenerateSfx(args, user, deps = {}) {
  if (!user || !user.id) {
    throw new Error('Authentication required: user context missing.');
  }

  const { prompt, duration_seconds = 4, project_id = 'default' } = args || {};
  const cleanPrompt = String(prompt || '').trim();
  if (!cleanPrompt) throw new Error('Missing or empty prompt parameter.');

  const safeDuration = Math.max(0.5, Math.min(22, Number(duration_seconds) || 4));

  const jobId = `mcp_audio_${uuidv4()}`;
  await deps.consumeCredits(user.id, SFX_COST, `MCP SFX (${safeDuration}s)`, { jobId });

  try {
    const sfxFn = deps.elevenLabsGenerateSoundEffect || elevenLabsGenerateSoundEffect;
    const { audioBuffer, contentType = 'audio/mpeg', ext = 'mp3' } = await sfxFn({
      text: cleanPrompt,
      durationSeconds: safeDuration
    });

    if (!deps.storageService || typeof deps.storageService.uploadToGCS !== 'function') {
      throw new Error('Audio storage service is not configured on this server.');
    }

    const shortId = randomBytes(6).toString('base64url');
    const fileName = `s/${shortId}.${ext}`;
    const audioUrl = await deps.storageService.uploadToGCS(audioBuffer, fileName, contentType);

    if (!audioUrl) throw new Error('Audio storage did not return a URL.');
    await recordAudioAsset(deps, {
      user_id: user.id,
      url: audioUrl,
      name: `sfx_${Date.now()}.${ext}`,
      type: 'audio',
      metadata: { engine: 'elevenlabs-sfx', prompt: cleanPrompt, duration: safeDuration, projectId: project_id, source: 'mcp_sfx' }
    });

    return {
      status: 'completed',
      audio_url: audioUrl,
      engine: 'elevenlabs-sfx',
      duration_seconds: safeDuration,
      credits_used: SFX_COST,
      next_step: `Pass "${audioUrl}" as audio_url into render_motion_video or stitch_movie_clips.`
    };
  } catch (err) {
    await refundCreditsSafe(user, SFX_COST, 'MCP SFX failed refund', deps, jobId);
    throw err;
  }
}

export async function executeTranscribeAudio(args, user, deps = {}) {
  if (!user || !user.id) {
    throw new Error('Authentication required: user context missing.');
  }

  const audioUrl = String(args?.audio_url || '').trim();
  if (!audioUrl || !/^https:\/\//i.test(audioUrl)) {
    throw new Error('audio_url must be a valid public HTTPS URL.');
  }

  if (typeof deps.transcribeAudioUrl === 'function') {
    return await deps.transcribeAudioUrl(audioUrl);
  }

  const fetchSafe = deps.fetchAllowedProxyResource || defaultFetchAllowed;
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'zl-mcp-transcribe-'));
  try {
    const media = await fetchSafe(audioUrl, { maxBytes: 100 * 1024 * 1024 });
    const rawPath = path.join(workDir, 'input_media');
    const wavPath = path.join(workDir, 'speech_16k.wav');
    fs.writeFileSync(rawPath, media.buffer);

    await extractSpeechAudio(rawPath, wavPath);
    const result = await transcribeWords({
      videoPath: rawPath,
      preExtractedWavPath: wavPath,
      runDir: workDir
    });

    const words = Array.isArray(result?.words) ? result.words : [];
    const transcript = words.map((w) => w.word).join(' ').trim() || String(result?.text || '').trim();
    const durationSec = words.length ? Number(words[words.length - 1].end || 0) : Number(result?.duration || 0);

    return {
      status: 'completed',
      audio_url: audioUrl,
      duration_sec: Number(durationSec.toFixed(2)),
      word_count: words.length,
      transcript,
      words: words.slice(0, 600).map((w) => ({
        word: w.word,
        start: Number(Number(w.start || 0).toFixed(2)),
        end: Number(Number(w.end || 0).toFixed(2))
      })),
      next_step: 'Use these exact word timestamps to set data-start and data-duration on each HyperFrames scene, then call render_motion_video with this audio_url.'
    };
  } finally {
    try { fs.rmSync(workDir, { recursive: true, force: true }); } catch {}
  }
}
