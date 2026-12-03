// ─────────────────────────────────────────────────────────────────────────────
// SHARED MEDIA ENGINE — Python/Edge-TTS helpers, Vertex Gemini TTS, ffprobe
// duration probing and Gemini audio transcription with word timestamps.
// Template-free; Storyteller, Procedural, voiceover and transcribe use it.
// ─────────────────────────────────────────────────────────────────────────────
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { GoogleGenAI } from '@google/genai';
import { GoogleAuth } from 'google-auth-library';
import { callGeminiModel } from './llm.js';
import { extractJsonObject } from './llmParsers.js';
import { buildSegmentWordTimestamps, buildEvenWordTimestamps, detectTextLanguage } from './timeline.js';
import {
  GEMINI_TTS_VOICE_PROFILES,
  EDGE_VOICE_MAP,
  resolveVoiceProfile,
} from './voiceProfiles.js';

export { GEMINI_TTS_VOICE_PROFILES, EDGE_VOICE_MAP, resolveVoiceProfile };

const execFileAsync = promisify(execFile);

export function resolvePythonBin() {
  const candidates = [
    process.env.PYTHON_BIN,
    path.join(process.cwd(), '.venv', 'Scripts', 'python.exe'),
    path.join(process.cwd(), 'venv', 'Scripts', 'python.exe'),
    'C:\\Users\\Hemanth\\AppData\\Local\\Programs\\Python\\Python311\\python.exe',
    'C:\\Users\\Hemanth\\AppData\\Local\\Programs\\Python\\Python312\\python.exe',
    'python',
  ].filter(Boolean);

  for (const c of candidates) {
    if (c === 'python' || fs.existsSync(c)) return c;
  }
  return 'python';
}

// (GEMINI_TTS_VOICE_PROFILES and EDGE_VOICE_MAP are imported from ./voiceProfiles.js above)

export function pcmToWavBuffer(pcmBuffer, sampleRate = 24000, numChannels = 1, bitsPerSample = 16) {
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = pcmBuffer.length;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + dataSize, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16); // PCM chunk size
  header.writeUInt16LE(1, 20);  // PCM format = 1
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(dataSize, 40);
  return Buffer.concat([header, pcmBuffer]);
}

export async function probeMediaDurationSec(filePath) {
  try {
    const { stdout } = await execFileAsync(
      'ffprobe',
      [
        '-v',
        'error',
        '-show_entries',
        'format=duration',
        '-of',
        'default=noprint_wrappers=1:nokey=1',
        filePath,
      ],
      { timeout: 12000 }
    );
    const d = parseFloat(String(stdout || '').trim());
    return Number.isFinite(d) && d > 0 ? +d.toFixed(2) : null;
  } catch {
    return null;
  }
}

export const GEMINI_TTS_MODEL = process.env.GEMINI_TTS_MODEL || 'gemini-3.8-flash-tts';
export const GEMINI_TTS_FALLBACK_MODEL = process.env.GEMINI_TTS_FALLBACK_MODEL || 'gemini-3.8-flash-lite-tts';

// ── Google Vertex AI TTS ────────────────────────────────────────────────────
// Text-to-speech runs on Vertex AI (aiplatform.googleapis.com) with the
// service-account OAuth token — same project/credentials as the rest of
// the Vertex stack — using Gemini 3.1 Flash TTS (Preview). The old Google
// AI Studio API-key endpoint is kept only as a last-resort fallback.
export const VERTEX_TTS_LOCATION = process.env.VERTEX_TTS_LOCATION || 'global';
export const VERTEX_TTS_PROJECT =
  process.env.VERTEX_PROJECT_ID || process.env.GOOGLE_PROJECT_ID || 'zerolensai';

function resolveVertexKeyFile() {
  const candidates = [
    process.env.GOOGLE_APPLICATION_CREDENTIALS,
    process.env.VERTEX_KEY_FILE,
    path.join(process.cwd(), 'zerolensai-sa.json'),
    path.join(process.cwd(), 'new-zerolens-api.json'),
    path.join(process.cwd(), 'server', 'config', 'vertexKey.json'),
    path.join(process.cwd(), 'server', 'config', 'new-zerolens-api.json'),
    path.join(process.cwd(), 'project-c0b5ea74-5ba2-4e68-8ab.json'),
    path.join(process.cwd(), 'freeeapi-499012-fd14302639c7.json'),
    path.join(process.cwd(), '.google-credentials-temp.json'),
  ].filter(Boolean);
  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate)) return candidate;
    } catch { /* keep looking */ }
  }
  return null;
}

let _vertexTtsAuth = null;
let _vertexTtsTokenCache = { token: null, expiry: 0 };

async function getVertexTtsAccessToken() {
  const now = Date.now();
  if (_vertexTtsTokenCache.token && _vertexTtsTokenCache.expiry > now + 60_000) {
    return _vertexTtsTokenCache.token;
  }
  if (!_vertexTtsAuth) {
    const keyFile = resolveVertexKeyFile();
    _vertexTtsAuth = new GoogleAuth({
      ...(keyFile ? { keyFile } : {}),
      scopes: ['https://www.googleapis.com/auth/cloud-platform'],
    });
  }
  const client = await _vertexTtsAuth.getClient();
  const tokenResponse = await client.getAccessToken();
  const token = tokenResponse?.token || tokenResponse;
  if (!token) throw new Error('Vertex AI returned no access token.');
  _vertexTtsTokenCache = { token, expiry: now + 50 * 60 * 1000 };
  return token;
}

function vertexTtsProjectId() {
  const keyFile = resolveVertexKeyFile();
  if (keyFile) {
    try {
      const parsed = JSON.parse(fs.readFileSync(keyFile, 'utf8'));
      if (parsed?.project_id) return parsed.project_id;
    } catch { /* fall through to env/default */ }
  }
  return VERTEX_TTS_PROJECT;
}

/** Call Gemini 3.8 Flash TTS on Vertex AI with 3.8 Flash-Lite Fallback; returns the REST JSON or throws. */
async function generateVertexTtsContent({ directorPrompt, geminiVoiceName }) {
  const token = await getVertexTtsAccessToken();
  const projectId = vertexTtsProjectId();
  const locations = [...new Set([VERTEX_TTS_LOCATION, 'global', 'us-central1'])];
  const models = [...new Set([GEMINI_TTS_MODEL, GEMINI_TTS_FALLBACK_MODEL])];
  let lastError = null;

  for (const model of models) {
    for (const location of locations) {
      const host = location === 'global' ? 'aiplatform.googleapis.com' : `${location}-aiplatform.googleapis.com`;
      const url = `https://${host}/v1beta1/projects/${projectId}/locations/${location}/publishers/google/models/${model}:generateContent`;
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: directorPrompt }] }],
            generationConfig: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: geminiVoiceName },
                },
              },
            },
          }),
          signal: AbortSignal.timeout(120_000),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok || data?.error) {
          throw new Error(`Vertex TTS (${model} @ ${location}) HTTP ${res.status}: ${data?.error?.message || 'unknown error'}`);
        }
        const parts = data?.candidates?.[0]?.content?.parts || [];
        if (!parts.some((p) => p?.inlineData?.data)) {
          throw new Error(`Vertex TTS (${model} @ ${location}) returned no audio.`);
        }
        console.log(`[Vertex AI TTS] ✅ ${model} · project=${projectId} · location=${location} · voice=${geminiVoiceName}`);
        return { parts, location, projectId, model };
      } catch (err) {
        lastError = err;
        console.warn(`[Vertex AI TTS] ${model} @ ${location} failed:`, err?.message || err);
      }
    }
  }
  throw lastError || new Error('Vertex AI TTS failed in all models and locations.');
}

export async function synthesizeGeminiTtsAudio({ text = '', voice = 'IN-SLANG', slangNotes = '', outputPath }) {
  const cleanText = String(text || '').replace(/[\r\n]+/g, ' ').trim();
  if (!cleanText) return { ok: false, duration: 0 };

  const profile = resolveVoiceProfile(voice);
  const geminiVoiceName = profile.geminiVoice || 'Kore';
  const directorPrompt = [
    '# AUDIO PROFILE: ZeroLens Story Narrator',
    '### DIRECTOR\'S NOTES',
    profile.directorNotes,
    slangNotes ? `Additional Style / Slang Direction: ${slangNotes}` : '',
    'Keep pacing natural, expressive, and locked to short-form storytelling without robotic pauses.',
    '### TRANSCRIPT',
    cleanText,
  ]
    .filter(Boolean)
    .join('\n');

  const saveAudioParts = async (parts, provider) => {
    for (const part of parts) {
      if (part?.inlineData?.data) {
        const rawBuf = Buffer.from(part.inlineData.data, 'base64');
        const mime = String(part.inlineData.mimeType || '').toLowerCase();
        const isWavOrMp3 =
          rawBuf.slice(0, 4).toString('ascii') === 'RIFF' ||
          rawBuf.slice(0, 3).toString('ascii') === 'ID3';
        const finalBuf =
          isWavOrMp3 || mime.includes('mp3') || mime.includes('wav')
            ? rawBuf
            : pcmToWavBuffer(rawBuf, 24000, 1, 16);

        const pyDir = path.dirname(outputPath);
        if (!fs.existsSync(pyDir)) fs.mkdirSync(pyDir, { recursive: true });
        fs.writeFileSync(outputPath, finalBuf);

        if (fs.existsSync(outputPath) && fs.statSync(outputPath).size > 200) {
          const pcmDurEstimate = +(rawBuf.length / (24000 * 2)).toFixed(2);
          const dur =
            (await probeMediaDurationSec(outputPath)) ||
            (pcmDurEstimate > 0.4 ? pcmDurEstimate : Math.max(2.0, +(cleanText.split(/\s+/).length / 2.6).toFixed(2)));
          return {
            ok: true,
            duration: dur,
            provider,
            model: GEMINI_TTS_MODEL,
            voiceId: `${provider}:${GEMINI_TTS_MODEL}:${geminiVoiceName}`,
            mimeType: 'audio/wav',
          };
        }
      }
    }
    return null;
  };

  // 1. PRIMARY: Google Vertex AI — Gemini 3.1 Flash TTS (Preview)
  try {
    const vertex = await generateVertexTtsContent({ directorPrompt, geminiVoiceName });
    const saved = await saveAudioParts(vertex.parts, 'vertex-ai');
    if (saved) return saved;
  } catch (err) {
    console.warn(`[Vertex AI TTS (${GEMINI_TTS_MODEL})] error:`, err?.message);
  }

  // 2. FALLBACK: Google AI Studio API key (only if Vertex is unavailable)
  const apiKey =
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_API_KEY ||
    process.env.VITE_GEMINI_API_KEY ||
    '';
  if (apiKey) {
    try {
      const ai = new GoogleGenAI({ apiKey });
      const response = await ai.models.generateContent({
        model: GEMINI_TTS_MODEL,
        contents: [{ parts: [{ text: directorPrompt }] }],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: geminiVoiceName },
            },
          },
        },
      });
      const parts = response?.candidates?.[0]?.content?.parts || [];
      const saved = await saveAudioParts(parts, 'google-ai-studio-fallback');
      if (saved) return saved;
    } catch (err) {
      console.warn(`[Gemini TTS fallback (${GEMINI_TTS_MODEL})] error:`, err?.message);
    }
  }

  return {
    ok: false,
    duration: Math.max(2.2, +(cleanText.split(/\s+/).length / 2.6).toFixed(2)),
    provider: 'vertex-ai',
    model: GEMINI_TTS_MODEL,
    voiceId: `vertex-ai:${GEMINI_TTS_MODEL}:${geminiVoiceName}`,
    mimeType: 'audio/wav',
  };
}

export async function synthesizeEdgeTtsAudio({ text = '', voice = 'IN-SLANG', slangNotes = '', outputPath }) {
  return synthesizeGeminiTtsAudio({ text, voice, slangNotes, outputPath });
}

export function isVideoUpload(file) {
  if (!file) return false;
  const mime = String(file.mimetype || '').toLowerCase();
  const name = String(file.originalname || '').toLowerCase();
  return mime.startsWith('video/') || /\.(mp4|mov|m4v|mkv|avi|webm)$/i.test(name);
}

export async function extractAudioOnlyFromFile(inputPath, outMp3Path) {
  await execFileAsync(
    'ffmpeg',
    ['-y', '-i', inputPath, '-vn', '-acodec', 'libmp3lame', '-q:a', '2', outMp3Path],
    { timeout: 60000 }
  );
  if (!fs.existsSync(outMp3Path) || fs.statSync(outMp3Path).size === 0) {
    throw new Error('Could not extract an audio track from the uploaded video.');
  }
  return outMp3Path;
}

export function ensureMultiBeatAudioSegments(rawSegments = [], rawWords = [], transcript = '', durationSec = 15) {
  const totalDur = Math.max(1, Number(durationSec) || 15);
  const cleanSegs = (Array.isArray(rawSegments) ? rawSegments : [])
    .map((s) => ({
      start: Math.max(0, +Number(s?.start || 0).toFixed(3)),
      end: Math.min(totalDur, +Number(s?.end || 0).toFixed(3)),
      text: String(s?.text || '').trim(),
    }))
    .filter((s) => s.text && s.end > s.start)
    .sort((a, b) => a.start - b.start);

  const words = (Array.isArray(rawWords) ? rawWords : [])
    .map((w) => ({
      word: String(w?.word || w?.text || '').trim(),
      start: Math.max(0, +Number(w?.start || 0).toFixed(3)),
      end: Math.min(totalDur, +Number(w?.end || 0).toFixed(3)),
    }))
    .filter((w) => w.word && Number.isFinite(w.start) && Number.isFinite(w.end) && w.end >= w.start);

  // Aim for crisp ~2.5s–2.8s spoken phrase beats (e.g. 15s->6, 30s->11, 44s->16, 60s->20)
  const desiredMinBeats = totalDur < 4.5 ? 1 : Math.max(2, Math.min(20, Math.round(totalDur / 2.75)));
  const longestSeg = cleanSegs.reduce((m, s) => Math.max(m, s.end - s.start), 0);

  // Helper: guarantee no single segment ever holds on 1 visual frame for > 4.4s (e.g. sparse ASR, pauses, or music tails)
  const capSegmentDurations = (segList) => {
    if (!Array.isArray(segList) || segList.length === 0 || totalDur < 5.0) return segList;
    const capped = [];
    for (let idx = 0; idx < segList.length; idx++) {
      const s = segList[idx];
      const start = Math.max(0, Number(s.start) || 0);
      const isLastSeg = idx === segList.length - 1;
      const end = isLastSeg && totalDur - (Number(s.end) || 0) > 3.8
        ? totalDur
        : Math.min(totalDur, Math.max(start + 0.25, Number(s.end) || start + 0.25));
      const dur = end - start;
      if (dur <= 4.4 || capped.length >= 19) {
        capped.push({ ...s, start: +start.toFixed(3), end: +end.toFixed(3) });
        continue;
      }
      const parts = Math.min(Math.max(2, Math.ceil(dur / 3.1)), Math.max(2, 20 - capped.length));
      const sWords = Array.isArray(s.words) && s.words.length > 0 ? s.words : null;
      const toks = String(s.text || '').split(/\s+/).filter(Boolean);
      for (let k = 0; k < parts; k++) {
        const subStart = +(start + (k / parts) * dur).toFixed(3);
        const subEnd = +(start + ((k + 1) / parts) * dur).toFixed(3);
        if (sWords) {
          const inWin = sWords.filter((w) => {
            const mid = (w.start + w.end) / 2;
            return k === parts - 1 ? mid >= subStart && mid <= subEnd + 0.05 : mid >= subStart && mid < subEnd;
          });
          const fallbackTok = toks.length
            ? toks.slice(Math.floor((k / parts) * toks.length), Math.ceil(((k + 1) / parts) * toks.length)).join(' ')
            : s.text;
          capped.push({
            start: subStart,
            end: subEnd,
            text: (inWin.map((w) => w.word).join(' ').trim() || fallbackTok || s.text || '').trim(),
            words: inWin,
          });
        } else {
          const perTok = Math.max(1, Math.ceil(toks.length / parts));
          const sliceText = toks.slice(k * perTok, (k + 1) * perTok).join(' ').trim() || s.text;
          capped.push({ start: subStart, end: subEnd, text: sliceText });
        }
      }
    }
    return capped;
  };

  // If ASR already produced enough crisp phrase segments with no overly long holds, keep them
  if (cleanSegs.length >= desiredMinBeats && longestSeg <= 4.0) {
    return capSegmentDurations(cleanSegs);
  }

  // Build crisp phrase-level segments directly from word timestamps (handles continuous 1-utterance Deepgram audio!)
  if (words.length >= 4 && desiredMinBeats >= 2) {
    const targetDur = totalDur / desiredMinBeats;
    const built = [];
    let bucket = [];
    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      bucket.push(w);
      const isLast = i === words.length - 1;
      if (isLast) break;
      const nextW = words[i + 1];
      const curDur = w.end - bucket[0].start;
      const pauseGap = Math.max(0, nextW.start - w.end);
      const endsPunct = /[.!?;:—]$/.test(w.word);
      const endsComma = /[,]$/.test(w.word);
      const remainingWords = words.length - 1 - i;
      const remainingSlots = desiredMinBeats - built.length - 1;
      const canStillFillRemaining = remainingWords >= Math.max(1, remainingSlots * 2);

      const shouldCut =
        built.length < desiredMinBeats - 1 &&
        canStillFillRemaining &&
        bucket.length >= 2 &&
        ((curDur >= targetDur * 0.58 && (endsPunct || pauseGap >= 0.2)) ||
          (curDur >= targetDur * 0.78 && (endsComma || pauseGap >= 0.12)) ||
          curDur >= targetDur * 1.05 ||
          pauseGap >= 1.8);

      if (shouldCut) {
        built.push({
          start: +bucket[0].start.toFixed(3),
          end: +Math.max(bucket[0].start + 0.25, w.end).toFixed(3),
          text: bucket.map((x) => x.word).join(' ').trim(),
          words: bucket.map((x) => ({ word: x.word, start: x.start, end: x.end })),
        });
        bucket = [];
      }
    }
    if (bucket.length > 0) {
      built.push({
        start: +bucket[0].start.toFixed(3),
        end: +Math.max(bucket[0].start + 0.25, bucket[bucket.length - 1].end).toFixed(3),
        text: bucket.map((x) => x.word).join(' ').trim(),
        words: bucket.map((x) => ({ word: x.word, start: x.start, end: x.end })),
      });
    }
    if (built.length >= 2) return capSegmentDurations(built);
  }

  // If ASR returned a few coarse segments (e.g. 2-3 long segments across 44s) without word timestamps,
  // subdivide any long segment (> 4.0s) proportionally by its words so it never stays stuck at 3 beats!
  if (cleanSegs.length > 0 && desiredMinBeats >= 2) {
    const subdivided = [];
    for (const seg of cleanSegs) {
      const segDur = Math.max(0.4, seg.end - seg.start);
      const segTokens = seg.text.split(/\s+/).filter(Boolean);
      const subCount = segDur > 4.0 && segTokens.length >= 2
        ? Math.min(Math.max(2, Math.round(segDur / 2.8)), Math.max(2, segTokens.length))
        : 1;
      if (subCount <= 1) {
        subdivided.push(seg);
      } else {
        const perSub = Math.ceil(segTokens.length / subCount);
        for (let k = 0; k < subCount; k++) {
          const slice = segTokens.slice(k * perSub, (k + 1) * perSub);
          if (!slice.length) break;
          subdivided.push({
            start: +(seg.start + (k / subCount) * segDur).toFixed(3),
            end: +(seg.start + ((k + 1) / subCount) * segDur).toFixed(3),
            text: slice.join(' '),
          });
        }
      }
    }
    if (subdivided.length >= Math.min(desiredMinBeats, 3)) {
      return capSegmentDurations(subdivided);
    }
  }

  // Fallback: split transcript text proportionally across totalDur
  const textSrc = String(transcript || cleanSegs.map((s) => s.text).join(' ')).trim();
  if (textSrc && desiredMinBeats >= 2) {
    const tokens = textSrc.split(/\s+/).filter(Boolean);
    if (tokens.length >= 4) {
      const count = Math.min(desiredMinBeats, Math.max(2, Math.floor(tokens.length / 2)));
      const perChunk = Math.ceil(tokens.length / count);
      const out = [];
      for (let i = 0; i < count; i++) {
        const slice = tokens.slice(i * perChunk, (i + 1) * perChunk);
        if (!slice.length) break;
        out.push({
          start: +((i / count) * totalDur).toFixed(3),
          end: +(((i + 1) / count) * totalDur).toFixed(3),
          text: slice.join(' '),
        });
      }
      if (out.length >= 2) return capSegmentDurations(out);
    }
  }

  return capSegmentDurations(cleanSegs);
}

export async function transcribeAudioBuffer({ deps = {}, audioBuffer, mimeType = 'audio/mpeg', durationSec = 15, nova3Only = false }) {
  if (!audioBuffer || audioBuffer.length === 0) {
    return { transcript: '', words: [], segments: [], englishSummary: '' };
  }

  let sparseFallbackCandidate = null;

  // 1. PRIMARY: Deepgram Nova-3 (fast, word-accurate ASR — use `language=multi` for Hinglish/multilingual code-switching!)
  const deepgramKey = (process.env.DEEPGRAM_API_KEY || '').trim();
  if (nova3Only && !deepgramKey) {
    throw new Error('DEEPGRAM_API_KEY is not configured; Deepgram Nova-3 is required for this transcription.');
  }
  if (deepgramKey) {
    try {
      const model = nova3Only ? 'nova-3' : (process.env.DEEPGRAM_MODEL || 'nova-3');
      const qs = new URLSearchParams({
        model,
        smart_format: 'true',
        punctuate: 'true',
        utterances: 'true',
      });
      if (process.env.DEEPGRAM_LANGUAGE) {
        qs.set('language', process.env.DEEPGRAM_LANGUAGE);
      } else if (/^nova-[23]/i.test(model)) {
        qs.set('language', 'multi');
      } else {
        qs.set('detect_language', 'true');
      }
      const dgRes = await fetch(`https://api.deepgram.com/v1/listen?${qs.toString()}`, {
        method: 'POST',
        headers: {
          Authorization: `Token ${deepgramKey}`,
          'Content-Type': mimeType || 'audio/mpeg',
        },
        body: audioBuffer,
        signal: AbortSignal.timeout(60000),
      });
      if (!dgRes.ok) {
        throw new Error(`Deepgram HTTP ${dgRes.status}: ${(await dgRes.text().catch(() => '')).slice(0, 180)}`);
      }
      const dgJson = await dgRes.json();
      const maxDur = Number(dgJson?.metadata?.duration) || durationSec || Infinity;
      const ch = dgJson?.results?.channels?.[0];
      const alt = ch?.alternatives?.[0] || {};
      const words = (Array.isArray(alt.words) ? alt.words : [])
        .map((w) => {
          const start = Math.max(0, +Number(w.start).toFixed(3));
          const rawEnd = Math.min(maxDur, +Number(w.end).toFixed(3));
          return {
            word: String(w.punctuated_word || w.word || '').trim(),
            start,
            end: rawEnd <= start ? +Math.min(maxDur, start + 0.08).toFixed(3) : rawEnd,
          };
        })
        .filter((w) => w.word && Number.isFinite(w.start) && Number.isFinite(w.end));
      const utterances = Array.isArray(dgJson?.results?.utterances) ? dgJson.results.utterances : [];
      const segments = utterances
        .map((u) => ({
          start: +Number(u.start || 0).toFixed(3),
          end: +Number(u.end || 0).toFixed(3),
          text: String(u.transcript || '').trim(),
        }))
        .filter((s) => s.text && s.end > s.start);
      const transcript = String(alt.transcript || words.map((w) => w.word).join(' ')).trim();
      if (transcript && words.length > 0) {
        const effectiveDur = Number(dgJson?.metadata?.duration) || durationSec || (words[words.length - 1]?.end || 15);
        const multiSegments = ensureMultiBeatAudioSegments(segments, words, transcript, effectiveDur);
        const dgCandidate = {
          transcript,
          englishSummary: '',
          words,
          segments: multiSegments,
          language: ch?.detected_language || detectTextLanguage(transcript),
          timingSource: 'deepgram-nova-3',
        };
        const rawWordConfidences = (Array.isArray(alt.words) ? alt.words : [])
          .map((w) => Number(w?.confidence))
          .filter((c) => Number.isFinite(c) && c > 0);
        const avgConfidence = rawWordConfidences.length > 0
          ? rawWordConfidences.reduce((a, b) => a + b, 0) / rawWordConfidences.length
          : Number(alt?.confidence) || 1;
        const lastWordEnd = words[words.length - 1]?.end || 0;
        const isLowConfidenceRegional = !nova3Only && avgConfidence < 0.72;
        const isSuspiciouslySparse =
          !nova3Only &&
          effectiveDur >= 8 &&
          (words.length < Math.max(5, Math.floor(effectiveDur * 0.45)) ||
            effectiveDur - lastWordEnd > Math.max(8.5, effectiveDur * 0.42));
        if (!isSuspiciouslySparse && !isLowConfidenceRegional) {
          return dgCandidate;
        }
        console.warn(
          `[transcribeAudioBuffer Deepgram Nova-3] ${isLowConfidenceRegional ? `Low confidence (${avgConfidence.toFixed(2)} — likely Kannada/Telugu/Tamil/Malayalam/regional language)` : `Sparse transcript (${words.length} words across ${effectiveDur.toFixed(1)}s)`} — checking Gemini Transcribe / Whisper for full Indian & regional speech...`
        );
        sparseFallbackCandidate = { ...dgCandidate, _lowConfidence: isLowConfidenceRegional };
      }
    } catch (dgErr) {
      if (nova3Only) {
        throw new Error(`Deepgram Nova-3 transcription failed: ${dgErr?.message || dgErr}`);
      }
      console.warn('[transcribeAudioBuffer Deepgram Nova-3] fallback to Whisper:', dgErr?.message);
    }
    if (nova3Only) {
      throw new Error('Deepgram Nova-3 returned no word timestamps for this audio.');
    }
  }

  // 2. FALLBACK 1: OpenAI Whisper (word-level timestamp_granularities)
  const openAiKey = (process.env.OPENAI_API_KEY || '').trim();
  if (openAiKey) {
    try {
      const model = process.env.PIPELINE_B_ASR_MODEL || 'whisper-1';
      const form = new FormData();
      const ext = String(mimeType || '').includes('wav') ? 'wav' : 'mp3';
      form.append('file', new Blob([audioBuffer], { type: mimeType || 'audio/mpeg' }), `speech.${ext}`);
      form.append('model', model);
      form.append('response_format', 'verbose_json');
      form.append('timestamp_granularities[]', 'word');
      form.append('timestamp_granularities[]', 'segment');
      const wRes = await fetch('https://api.openai.com/v1/audio/transcriptions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${openAiKey}` },
        body: form,
        signal: AbortSignal.timeout(90000),
      });
      if (!wRes.ok) {
        throw new Error(`Whisper HTTP ${wRes.status}: ${(await wRes.text().catch(() => '')).slice(0, 180)}`);
      }
      const wJson = await wRes.json();
      const transcript = String(wJson?.text || '').trim();
      const segments = (Array.isArray(wJson?.segments) ? wJson.segments : [])
        .map((s) => ({
          start: +Number(s.start || 0).toFixed(3),
          end: +Number(s.end || 0).toFixed(3),
          text: String(s.text || '').trim(),
        }))
        .filter((s) => s.text && s.end > s.start);
      let words = (Array.isArray(wJson?.words) ? wJson.words : [])
        .map((w) => {
          const start = Math.max(0, +Number(w.start).toFixed(3));
          const rawEnd = +Number(w.end).toFixed(3);
          return {
            word: String(w.word || '').trim(),
            start,
            end: rawEnd <= start ? +(start + 0.08).toFixed(3) : rawEnd,
          };
        })
        .filter((w) => w.word && Number.isFinite(w.start) && Number.isFinite(w.end));
      if (words.length === 0 && segments.length > 0) {
        words = buildSegmentWordTimestamps(segments);
      }
      if (transcript && words.length > 0) {
        const effectiveDur = Number(wJson?.duration) || durationSec || (words[words.length - 1]?.end || 15);
        const multiSegments = ensureMultiBeatAudioSegments(segments, words, transcript, effectiveDur);
        const whisperCandidate = {
          transcript,
          englishSummary: '',
          words,
          segments: multiSegments,
          language: wJson?.language || detectTextLanguage(transcript),
          timingSource: 'openai-whisper',
        };
        if (!sparseFallbackCandidate || whisperCandidate.words.length >= sparseFallbackCandidate.words.length) {
          const lastWEnd = words[words.length - 1]?.end || 0;
          const stillSparse =
            effectiveDur >= 8 &&
            (words.length < Math.max(5, Math.floor(effectiveDur * 0.45)) ||
              effectiveDur - lastWEnd > Math.max(8.5, effectiveDur * 0.42));
          if (!stillSparse) return whisperCandidate;
          sparseFallbackCandidate = whisperCandidate;
        }
      }
    } catch (wErr) {
      console.warn('[transcribeAudioBuffer OpenAI Whisper] fallback to Gemini:', wErr?.message);
    }
  }

  // 2. PRIMARY REGIONAL / MULTILINGUAL FALLBACK: Gemini 3.5 Transcribe + Gemini 4 Hydrogen
  // Excels at Kannada, Telugu, Tamil, Malayalam, Marathi, Gujarati, Bengali, Punjabi, Urdu, Hindi & Kanglish/Tenglish/Tanglish/Hinglish!
  try {
    const base64Audio = audioBuffer.toString('base64');
    const res = await callGeminiModel({
      deps,
      userPrompt: `You are a precision Indian & global multilingual speech-to-text transcriber. Accurately transcribe ANY spoken language or mixed/code-switched speech including Kannada (ಕನ್ನಡ / Kanglish), Telugu (తెలుగు / Tenglish), Tamil (தமிழ் / Tanglish), Malayalam (മലയാളം), Hindi (हिन्दी / Hinglish), Marathi, Gujarati, Bengali, Punjabi, Urdu, English, Spanish, Arabic, etc. Listen carefully to exact audio timing (silences, SFX, pauses). Transcribe this ${durationSec}s audio verbatim in its natural spoken language/script and return ONLY valid JSON (no markdown fences): { "transcript": "full spoken text", "englishSummary": "concise English meaning if non-English, else empty string", "segments": [{ "start": 0.4, "end": 1.6, "text": "short 1-4 word phrase" }], "words": [{ "word": "exact", "start": 0.4, "end": 0.7 }] }`,
      inlineMedia: [{ mimeType: mimeType || 'audio/mpeg', data: base64Audio }],
      jsonMode: true,
      temperature: 0.1,
      maxOutputTokens: 8192,
      preferredModels: [
        process.env.GEMINI_TRANSCRIBE_MODEL || 'gemini-3.5-transcribe',
        'gemini-4-hydrogen',
        'gemini-4-carbon',
        'gemini-4-neon',
      ],
      timeoutMs: 120000,
    });
    const parsed = extractJsonObject(res.text);
    const transcript = String(parsed?.transcript || '').trim();
    const englishSummary = String(parsed?.englishSummary || '').trim();
    if (transcript) {
      const segments = Array.isArray(parsed?.segments) ? parsed.segments : [];
      const rawWords = Array.isArray(parsed?.words)
        ? parsed.words
            .map((w) => ({
              word: String(w?.word || w?.text || '').trim(),
              start: Number(w?.start),
              end: Number(w?.end),
            }))
            .filter((w) => w.word && Number.isFinite(w.start) && Number.isFinite(w.end) && w.end > w.start)
        : [];
      const segmentWords = buildSegmentWordTimestamps(segments);
      const transcriptWordCount = transcript.split(/\s+/).filter(Boolean).length;
      const lastSegEnd = segments.length ? Math.max(...segments.map((s) => Number(s?.end) || 0)) : 0;
      const lastRawWordEnd = rawWords.length ? rawWords[rawWords.length - 1].end : 0;
      const rawWordsComplete = rawWords.length >= Math.max(2, transcriptWordCount * 0.85) && (!lastSegEnd || lastRawWordEnd >= lastSegEnd * 0.8);
      const bestWords = rawWordsComplete
        ? rawWords
        : segmentWords.length
          ? segmentWords
          : buildEvenWordTimestamps(transcript, durationSec);
      const multiSegments = ensureMultiBeatAudioSegments(segments, bestWords, transcript, durationSec);
      const geminiCandidate = {
        transcript,
        englishSummary,
        words: bestWords,
        segments: multiSegments,
        language: detectTextLanguage(transcript),
        timingSource: rawWordsComplete
          ? 'gemini-transcribe-words'
          : segmentWords.length
            ? 'gemini-transcribe-segments'
            : 'even-estimate',
      };
      if (
        !sparseFallbackCandidate ||
        sparseFallbackCandidate._lowConfidence ||
        geminiCandidate.words.length >= sparseFallbackCandidate.words.length
      ) {
        return geminiCandidate;
      }
    }
  } catch (err) {
    console.warn('[transcribeAudioBuffer Gemini] fallback:', err?.message);
  }
  return sparseFallbackCandidate || { transcript: '', words: [], segments: [], englishSummary: '' };
}

/**
 * Synchronous pre-202 server-side upload validator (size + ffprobe duration).
 * Rejects >40 MB or >60.5s audio/video files BEFORE spawning an async job so
 * oversized uploads fail in <200ms with HTTP 400 and never waste job slots.
 */
export async function validateUploadedMediaBeforeJob(
  req,
  { maxBytes = 40 * 1024 * 1024, maxDurationSec = 60.5 } = {}
) {
  let mediaFile = req.file || null;
  if (!mediaFile && Array.isArray(req.files)) {
    mediaFile = req.files.find((f) => f && (f.fieldname === 'audio' || f.fieldname === 'video')) || null;
  } else if (!mediaFile && req.files && typeof req.files === 'object') {
    const candidate = req.files.audio || req.files.video;
    mediaFile = Array.isArray(candidate) ? candidate[0] : candidate || null;
  }
  if (!mediaFile?.buffer) return { ok: true, durationSec: 0 };

  if (mediaFile.buffer.length > maxBytes) {
    const maxMb = Math.round(maxBytes / (1024 * 1024));
    return {
      ok: false,
      status: 400,
      error: `Uploaded file is ${(mediaFile.buffer.length / (1024 * 1024)).toFixed(1)} MB — Z Animator max limit is ${maxMb} MB.`,
    };
  }

  let tmpFile = null;
  try {
    const ext = path.extname(mediaFile.originalname || '.bin') || '.bin';
    tmpFile = path.join(os.tmpdir(), `zl-precheck-${Date.now()}-${Math.random().toString(36).slice(2, 7)}${ext}`);
    fs.writeFileSync(tmpFile, mediaFile.buffer);
    const dur = await probeMediaDurationSec(tmpFile);
    if (Number.isFinite(dur) && dur > maxDurationSec) {
      const maxSecLabel = Math.floor(maxDurationSec);
      return {
        ok: false,
        status: 400,
        error: `Uploaded audio/video is ${Math.round(dur)}s — Z Animator max limit is ${maxSecLabel}s. Please trim to ${maxSecLabel}s or less.`,
      };
    }
    return { ok: true, durationSec: dur || 0 };
  } catch (_) {
    // If ffprobe couldn't parse exotic container, downstream handler will inspect/extract it
    return { ok: true, durationSec: 0 };
  } finally {
    if (tmpFile) {
      try { fs.rmSync(tmpFile, { force: true }); } catch (_) {}
    }
  }
}
