/**
 * ElevenLabs Voice Studio Service
 * Wraps ElevenLabs REST APIs for:
 *  - Voice Library listing (premade + cloned voices)
 *  - Text-to-Speech (Multilingual v2, Flash v2.5, Turbo v2.5, v3)
 *  - Instant Voice Cloning (POST /v1/voices/add, DELETE /v1/voices/:id)
 *  - Voice Changer / Speech-to-Speech (POST /v1/speech-to-speech/:id)
 *  - Sound Effects (POST /v1/sound-generation)
 *  - Audio Isolation / Voice Isolator (POST /v1/audio-isolation)
 */

const ELEVENLABS_BASE = 'https://api.elevenlabs.io/v1';

// Curated fallback list of popular ElevenLabs premade voices shown when API key
// is not yet configured locally or before live fetch completes.
export const FALLBACK_ELEVENLABS_VOICES = [
  { voice_id: '21m00Tcm4TlvDq8ikWAM', name: 'Rachel', category: 'premade', gender: 'Female', accent: 'American', age: 'Young', use_case: 'Narration', description: 'Calm, articulate, warm storytelling voice', preview_url: '' },
  { voice_id: 'EXAVITQu4vr4xnSDxMaL', name: 'Sarah', category: 'premade', gender: 'Female', accent: 'American', age: 'Young', use_case: 'Conversational', description: 'Soft, friendly, natural news & podcast voice', preview_url: '' },
  { voice_id: 'XB0fDUnXU5powFXDhCwa', name: 'Charlotte', category: 'premade', gender: 'Female', accent: 'Swedish', age: 'Middle-aged', use_case: 'Characters', description: 'Expressive, dramatic, cinematic voice', preview_url: '' },
  { voice_id: 'pFZP5JQG7iQjIQuC4Bku', name: 'Lily', category: 'premade', gender: 'Female', accent: 'British', age: 'Middle-aged', use_case: 'Narration', description: 'Warm British narrator with crisp diction', preview_url: '' },
  { voice_id: 'cgSgspJ2msm6clMCkdW9', name: 'Jessica', category: 'premade', gender: 'Female', accent: 'American', age: 'Young', use_case: 'Social Media', description: 'Expressive, energetic, upbeat creator voice', preview_url: '' },
  { voice_id: 'pNInz6obpgDQGcFmaJgB', name: 'Adam', category: 'premade', gender: 'Male', accent: 'American', age: 'Middle-aged', use_case: 'Narration', description: 'Deep, authoritative, viral short-form narrator', preview_url: '' },
  { voice_id: 'ErXwobaYiN019PkySvjV', name: 'Antoni', category: 'premade', gender: 'Male', accent: 'American', age: 'Young', use_case: 'Conversational', description: 'Well-rounded, crisp, versatile voice', preview_url: '' },
  { voice_id: 'TxGEqnHWrfWFTfGW9XjX', name: 'Josh', category: 'premade', gender: 'Male', accent: 'American', age: 'Young', use_case: 'Narration', description: 'Deep, resonant, engaging documentary voice', preview_url: '' },
  { voice_id: 'onwK4e9ZLuTAKqWW03F9', name: 'Daniel', category: 'premade', gender: 'Male', accent: 'British', age: 'Middle-aged', use_case: 'News', description: 'Authoritative British broadcast presenter', preview_url: '' },
  { voice_id: 'nPczCjzI2devNBz1zQrb', name: 'Brian', category: 'premade', gender: 'Male', accent: 'American', age: 'Middle-aged', use_case: 'Narration', description: 'Deep, comforting, studio-grade narrator', preview_url: '' },
  { voice_id: 'JBFqnCBsd6RMkjVDRZzb', name: 'George', category: 'premade', gender: 'Male', accent: 'British', age: 'Middle-aged', use_case: 'Narration', description: 'Warm, raspy British storyteller', preview_url: '' },
  { voice_id: 'cjVigY5qzO86Huf0OWal', name: 'Eric', category: 'premade', gender: 'Male', accent: 'American', age: 'Middle-aged', use_case: 'Conversational', description: 'Friendly, trustworthy, smooth conversationalist', preview_url: '' },
];

export function getElevenLabsApiKey() {
  return String(process.env.ELEVENLABS_API_KEY || '').trim();
}

export function isElevenLabsConfigured() {
  return Boolean(getElevenLabsApiKey());
}

async function parseElevenLabsError(res, fallbackPrefix = 'ElevenLabs API error') {
  const raw = await res.text().catch(() => '');
  let detail = raw;
  try {
    const parsed = JSON.parse(raw);
    if (typeof parsed?.detail === 'string') detail = parsed.detail;
    else if (parsed?.detail?.message) detail = parsed.detail.message;
    else if (parsed?.message) detail = parsed.message;
  } catch {
    // keep raw text
  }
  const clean = String(detail || '').trim().slice(0, 260);
  return `${fallbackPrefix} (HTTP ${res.status})${clean ? `: ${clean}` : ''}`;
}

function normalizeVoice(v) {
  const labels = v?.labels || {};
  const rawGender = String(labels.gender || v?.gender || '').toLowerCase();
  const gender = rawGender === 'female' ? 'Female' : rawGender === 'male' ? 'Male' : 'Neutral';
  const tags = [labels.accent, labels.age, labels.descriptive, labels.use_case]
    .filter(Boolean)
    .map((t) => String(t).replace(/_/g, ' '));
  return {
    voice_id: v.voice_id,
    name: v.name || 'Unnamed Voice',
    category: v.category || 'premade',
    gender,
    accent: labels.accent || v.accent || '',
    age: labels.age || v.age || '',
    use_case: labels.use_case || v.use_case || '',
    description: v.description || '',
    preview_url: v.preview_url || '',
    tags: tags.length > 0 ? tags : [v.category || 'ElevenLabs'],
  };
}

let premadeVoicesCache = { voices: null, fetchedAt: 0 };
const VOICES_CACHE_TTL_MS = 5 * 60 * 1000;

/**
 * Fetches voices from ElevenLabs API. Returns normalized premade voices
 * plus all raw account voices so callers can filter user-owned clones.
 */
export async function listElevenLabsVoices({ forceRefresh = false } = {}) {
  const apiKey = getElevenLabsApiKey();
  if (!apiKey) {
    return {
      configured: false,
      voices: FALLBACK_ELEVENLABS_VOICES.map(normalizeVoice),
      allAccountVoices: [],
    };
  }

  if (!forceRefresh && premadeVoicesCache.voices && Date.now() - premadeVoicesCache.fetchedAt < VOICES_CACHE_TTL_MS) {
    return {
      configured: true,
      voices: premadeVoicesCache.voices,
      allAccountVoices: premadeVoicesCache.allAccountVoices || [],
    };
  }

  const res = await fetch(`${ELEVENLABS_BASE}/voices`, {
    method: 'GET',
    headers: {
      'xi-api-key': apiKey,
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(15000),
  });

  if (!res.ok) {
    throw new Error(await parseElevenLabsError(res, 'Failed to fetch ElevenLabs voices'));
  }

  const data = await res.json();
  const all = Array.isArray(data?.voices) ? data.voices.map(normalizeVoice) : [];
  const premade = all.filter((v) => v.category !== 'cloned' && v.category !== 'generated');

  premadeVoicesCache = {
    voices: premade.length > 0 ? premade : FALLBACK_ELEVENLABS_VOICES.map(normalizeVoice),
    allAccountVoices: all,
    fetchedAt: Date.now(),
  };

  return {
    configured: true,
    voices: premadeVoicesCache.voices,
    allAccountVoices: all,
  };
}

/**
 * Generates speech audio (MP3 Buffer) via ElevenLabs Text-to-Speech API.
 */
export async function elevenLabsTextToSpeech({
  text,
  voiceId,
  modelId = 'eleven_multilingual_v2',
  stability = 0.5,
  similarityBoost = 0.75,
  style = 0.0,
  useSpeakerBoost = true,
  speed = 1.0,
  languageCode = '',
  outputFormat = 'mp3_44100_128',
}) {
  const apiKey = getElevenLabsApiKey();
  if (!apiKey) {
    throw new Error('ELEVENLABS_API_KEY is not configured on the server.');
  }
  if (!voiceId) {
    throw new Error('An ElevenLabs voice ID is required.');
  }

  const clamp01 = (n, def) => {
    const val = Number(n);
    return Number.isFinite(val) ? Math.max(0, Math.min(1, val)) : def;
  };
  const clampedSpeed = Number.isFinite(Number(speed))
    ? Math.max(0.7, Math.min(1.2, Number(speed)))
    : 1.0;

  const body = {
    text: String(text || '').trim(),
    model_id: modelId || 'eleven_multilingual_v2',
    voice_settings: {
      stability: clamp01(stability, 0.5),
      similarity_boost: clamp01(similarityBoost, 0.75),
      style: clamp01(style, 0.0),
      use_speaker_boost: Boolean(useSpeakerBoost),
      speed: clampedSpeed,
    },
  };

  if (languageCode && (modelId === 'eleven_turbo_v2_5' || modelId === 'eleven_flash_v2_5')) {
    body.language_code = languageCode;
  }

  const res = await fetch(
    `${ELEVENLABS_BASE}/text-to-speech/${encodeURIComponent(voiceId)}?output_format=${encodeURIComponent(outputFormat)}`,
    {
      method: 'POST',
      headers: {
        'xi-api-key': apiKey,
        'Content-Type': 'application/json',
        Accept: 'audio/mpeg',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(45000),
    }
  );

  if (!res.ok) {
    throw new Error(await parseElevenLabsError(res, 'ElevenLabs TTS failed'));
  }

  const audioBuffer = Buffer.from(await res.arrayBuffer());
  if (!audioBuffer.length) {
    throw new Error('ElevenLabs TTS returned empty audio.');
  }
  const characterCost = Number(res.headers.get('character-cost')) || body.text.length;
  return { audioBuffer, contentType: 'audio/mpeg', ext: 'mp3', characterCost };
}

/**
 * Instant Voice Cloning (POST /v1/voices/add).
 * Accepts an array of uploaded file objects ({ buffer, originalname, mimetype }).
 */
export async function elevenLabsCloneVoice({
  name,
  description = '',
  files = [],
  labels = {},
  removeBackgroundNoise = false,
}) {
  const apiKey = getElevenLabsApiKey();
  if (!apiKey) {
    throw new Error('ELEVENLABS_API_KEY is not configured on the server.');
  }
  if (!name || !String(name).trim()) {
    throw new Error('Voice clone name is required.');
  }
  if (!Array.isArray(files) || files.length === 0) {
    throw new Error('At least one audio sample is required to clone a voice.');
  }

  const form = new FormData();
  form.append('name', String(name).trim().slice(0, 80));
  if (description && String(description).trim()) {
    form.append('description', String(description).trim().slice(0, 500));
  }
  if (labels && typeof labels === 'object' && Object.keys(labels).length > 0) {
    form.append('labels', JSON.stringify(labels));
  }
  form.append('remove_background_noise', removeBackgroundNoise ? 'true' : 'false');

  for (let i = 0; i < files.length; i++) {
    const f = files[i];
    const mime = f.mimetype || 'audio/mpeg';
    const filename = f.originalname || `sample_${i + 1}.mp3`;
    const blob = new Blob([f.buffer], { type: mime });
    form.append('files', blob, filename);
  }

  const res = await fetch(`${ELEVENLABS_BASE}/voices/add`, {
    method: 'POST',
    headers: {
      'xi-api-key': apiKey,
      Accept: 'application/json',
    },
    body: form,
    signal: AbortSignal.timeout(60000),
  });

  if (!res.ok) {
    throw new Error(await parseElevenLabsError(res, 'ElevenLabs Voice Clone failed'));
  }

  const data = await res.json();
  premadeVoicesCache.fetchedAt = 0; // invalidate cache
  return {
    voice_id: data.voice_id,
    requires_verification: Boolean(data.requires_verification),
  };
}

/**
 * Deletes a cloned voice from ElevenLabs (DELETE /v1/voices/:voice_id).
 */
export async function elevenLabsDeleteVoice(voiceId) {
  const apiKey = getElevenLabsApiKey();
  if (!apiKey) {
    throw new Error('ELEVENLABS_API_KEY is not configured on the server.');
  }
  const res = await fetch(`${ELEVENLABS_BASE}/voices/${encodeURIComponent(voiceId)}`, {
    method: 'DELETE',
    headers: {
      'xi-api-key': apiKey,
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok && res.status !== 404) {
    throw new Error(await parseElevenLabsError(res, 'Failed to delete cloned voice'));
  }
  premadeVoicesCache.fetchedAt = 0;
  return { deleted: true };
}

/**
 * Voice Changer / Speech-to-Speech (POST /v1/speech-to-speech/:voice_id).
 */
export async function elevenLabsSpeechToSpeech({
  voiceId,
  audioFile,
  modelId = 'eleven_multilingual_sts_v2',
  stability = 0.5,
  similarityBoost = 0.75,
  style = 0.0,
  useSpeakerBoost = true,
  removeBackgroundNoise = false,
  outputFormat = 'mp3_44100_128',
}) {
  const apiKey = getElevenLabsApiKey();
  if (!apiKey) {
    throw new Error('ELEVENLABS_API_KEY is not configured on the server.');
  }
  if (!voiceId) {
    throw new Error('Target voice ID is required for Voice Changer.');
  }
  if (!audioFile?.buffer) {
    throw new Error('Source audio file is required for Voice Changer.');
  }

  const clamp01 = (n, def) => {
    const val = Number(n);
    return Number.isFinite(val) ? Math.max(0, Math.min(1, val)) : def;
  };

  const form = new FormData();
  const blob = new Blob([audioFile.buffer], { type: audioFile.mimetype || 'audio/mpeg' });
  form.append('audio', blob, audioFile.originalname || 'input.mp3');
  form.append('model_id', modelId || 'eleven_multilingual_sts_v2');
  form.append(
    'voice_settings',
    JSON.stringify({
      stability: clamp01(stability, 0.5),
      similarity_boost: clamp01(similarityBoost, 0.75),
      style: clamp01(style, 0.0),
      use_speaker_boost: Boolean(useSpeakerBoost),
    })
  );
  form.append('remove_background_noise', removeBackgroundNoise ? 'true' : 'false');

  const res = await fetch(
    `${ELEVENLABS_BASE}/speech-to-speech/${encodeURIComponent(voiceId)}?output_format=${encodeURIComponent(outputFormat)}`,
    {
      method: 'POST',
      headers: {
        'xi-api-key': apiKey,
        Accept: 'audio/mpeg',
      },
      body: form,
      signal: AbortSignal.timeout(90000),
    }
  );

  if (!res.ok) {
    throw new Error(await parseElevenLabsError(res, 'ElevenLabs Voice Changer failed'));
  }

  const audioBuffer = Buffer.from(await res.arrayBuffer());
  if (!audioBuffer.length) {
    throw new Error('ElevenLabs Voice Changer returned empty audio.');
  }
  return { audioBuffer, contentType: 'audio/mpeg', ext: 'mp3' };
}

/**
 * Sound Effects Generator (POST /v1/sound-generation).
 */
export async function elevenLabsGenerateSoundEffect({
  text,
  durationSeconds = null,
  promptInfluence = 0.3,
  outputFormat = 'mp3_44100_128',
}) {
  const apiKey = getElevenLabsApiKey();
  if (!apiKey) {
    throw new Error('ELEVENLABS_API_KEY is not configured on the server.');
  }
  const cleanText = String(text || '').trim();
  if (!cleanText) {
    throw new Error('A sound effect description is required.');
  }

  const body = {
    text: cleanText,
    prompt_influence: Math.max(0, Math.min(1, Number(promptInfluence) || 0.3)),
  };
  if (durationSeconds !== null && durationSeconds !== '' && Number.isFinite(Number(durationSeconds))) {
    body.duration_seconds = Math.max(0.5, Math.min(22, Number(durationSeconds)));
  }

  const res = await fetch(
    `${ELEVENLABS_BASE}/sound-generation?output_format=${encodeURIComponent(outputFormat)}`,
    {
      method: 'POST',
      headers: {
        'xi-api-key': apiKey,
        'Content-Type': 'application/json',
        Accept: 'audio/mpeg',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(45000),
    }
  );

  if (!res.ok) {
    throw new Error(await parseElevenLabsError(res, 'ElevenLabs Sound Effect generation failed'));
  }

  const audioBuffer = Buffer.from(await res.arrayBuffer());
  if (!audioBuffer.length) {
    throw new Error('ElevenLabs Sound Effect generation returned empty audio.');
  }
  return { audioBuffer, contentType: 'audio/mpeg', ext: 'mp3' };
}

/**
 * Audio Isolation / Voice Isolator (POST /v1/audio-isolation).
 */
export async function elevenLabsAudioIsolation({ audioFile }) {
  const apiKey = getElevenLabsApiKey();
  if (!apiKey) {
    throw new Error('ELEVENLABS_API_KEY is not configured on the server.');
  }
  if (!audioFile?.buffer) {
    throw new Error('An audio file is required for Voice Isolator.');
  }

  const form = new FormData();
  const blob = new Blob([audioFile.buffer], { type: audioFile.mimetype || 'audio/mpeg' });
  form.append('audio', blob, audioFile.originalname || 'noisy.mp3');

  const res = await fetch(`${ELEVENLABS_BASE}/audio-isolation`, {
    method: 'POST',
    headers: {
      'xi-api-key': apiKey,
      Accept: 'audio/mpeg',
    },
    body: form,
    signal: AbortSignal.timeout(90000),
  });

  if (!res.ok) {
    throw new Error(await parseElevenLabsError(res, 'ElevenLabs Voice Isolator failed'));
  }

  const audioBuffer = Buffer.from(await res.arrayBuffer());
  if (!audioBuffer.length) {
    throw new Error('ElevenLabs Voice Isolator returned empty audio.');
  }
  return { audioBuffer, contentType: 'audio/mpeg', ext: 'mp3' };
}

