import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import express from 'express';
import multer from 'multer';
import ffmpegStatic from 'ffmpeg-static';

const execFileAsync = promisify(execFile);

const VIVIX_BASE_URL = 'https://api.vivix.ai';
// Accept up to 25 MB raw input (including short MP4/MOV talking clips); normalized WAV is < 1.4 MB
const MAX_CLONE_AUDIO_BYTES = 25 * 1024 * 1024;
const ALLOWED_MAYA_LANGUAGES = new Set([
  'en', 'zh', 'fr', 'de', 'ja', 'ko', 'ru', 'pt',
  'th', 'id', 'vi', 'it', 'es', 'ms', 'fil', 'ar',
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_CLONE_AUDIO_BYTES, files: 1 },
});

function getApiKey(overrideKey) {
  return String(overrideKey ?? process.env.VIVIX_API_KEY ?? '').trim();
}

function clientError(message) {
  const err = new Error(message);
  err.status = 400;
  return err;
}

function inspectPcm16MonoWav(wavBuffer, sampleRate = 24000) {
  // Locate the 'data' chunk in the RIFF WAV buffer (standard 44-byte header with -bitexact)
  let dataOffset = 44;
  let dataBytes = Math.max(0, wavBuffer.length - 44);
  for (let i = 12; i + 8 <= Math.min(wavBuffer.length, 256); ) {
    const chunkId = wavBuffer.subarray(i, i + 4).toString('ascii');
    const chunkSize = wavBuffer.readUInt32LE(i + 4);
    if (chunkId === 'data') {
      dataOffset = i + 8;
      dataBytes = Math.min(chunkSize, wavBuffer.length - dataOffset);
      break;
    }
    i += 8 + chunkSize + (chunkSize % 2);
  }

  const totalSamples = Math.floor(dataBytes / 2);
  const durationSec = totalSamples / sampleRate;
  let sumSq = 0;
  let peak = 0;
  const endByte = dataOffset + totalSamples * 2;
  for (let p = dataOffset; p + 1 < endByte; p += 2) {
    const s = wavBuffer.readInt16LE(p) / 32768;
    sumSq += s * s;
    const a = Math.abs(s);
    if (a > peak) peak = a;
  }
  const rms = totalSamples > 0 ? Math.sqrt(sumSq / totalSamples) : 0;
  const rmsDb = 20 * Math.log10(rms + 1e-9);
  return { durationSec, rmsDb, peak, totalSamples };
}

/**
 * Normalizes any uploaded audio/video sample (WebM mic, MP3, M4A, WAV, MP4)
 * by stripping leading dead air, boosting quiet mic input, writing a clean
 * 44-byte RIFF 16-bit 24 kHz mono WAV capped at 14.5s, and verifying audible speech.
 */
async function normalizeAudioForMayaClone(buffer, originalName = 'sample.wav') {
  const ffmpegBin = ffmpegStatic || 'ffmpeg';
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'maya-clone-'));
  const ext = path.extname(originalName || '').toLowerCase() || '.webm';
  const inPath = path.join(tmpDir, `in${ext}`);
  const outPath = path.join(tmpDir, 'out.wav');
  try {
    await fs.writeFile(inPath, buffer);
    await execFileAsync(ffmpegBin, [
      '-y',
      '-i', inPath,
      '-vn',
      '-af', 'silenceremove=start_periods=1:start_silence=0.1:start_threshold=-48dB,dynaudnorm=f=150:g=15:p=0.9',
      '-t', '14.5',
      '-ac', '1',
      '-ar', '24000',
      '-c:a', 'pcm_s16le',
      '-map_metadata', '-1',
      '-bitexact',
      outPath,
    ], { timeout: 30000 });

    const wavBuffer = await fs.readFile(outPath);
    if (!wavBuffer || wavBuffer.length < 4096) {
      throw clientError(
        'No audible speech detected in the sample (your microphone may be muted or the clip is silent). Play back your sample below and record 4–14 seconds of clear speech.'
      );
    }

    const stats = inspectPcm16MonoWav(wavBuffer, 24000);
    if (stats.peak < 0.015 || stats.rmsDb < -48) {
      throw clientError(
        'Audio sample is silent (microphone may be muted or input volume is zero). Check your mic input and record 4–14 seconds of clear speech.'
      );
    }
    if (stats.durationSec < 1.2) {
      throw clientError(
        `Audio sample only contains ${stats.durationSec.toFixed(1)}s of sound after trimming silence. Speak continuously for at least 4–14 seconds.`
      );
    }

    return {
      buffer: wavBuffer,
      filename: 'maya_sample.wav',
      mimeType: 'audio/wav',
      stats,
    };
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}

export default function createVivixMayaVoiceRouter(deps = {}, options = {}) {
  const router = express.Router();
  const fetchImpl = options.fetchImpl || fetch;
  const requireAuth = deps.requireAuth;

  const ensureAuth = async (req, res, next) => {
    if (typeof requireAuth !== 'function') return next();
    try {
      const user = await requireAuth(req, res);
      if (!user) return res.status(401).json({ ok: false, error: 'Sign in required.' });
      req.mayaUser = user;
      return next();
    } catch (err) {
      return res.status(401).json({ ok: false, error: err?.message || 'Unauthorized' });
    }
  };

  // GET /api/maya-voice/voices — List cloned & public MAYA voices
  router.get('/voices', async (_req, res) => {
    const apiKey = getApiKey(options.apiKey);
    if (!apiKey) {
      return res.json({ ok: true, configured: false, voices: [], clonedVoices: [] });
    }
    try {
      const resp = await fetchImpl(`${VIVIX_BASE_URL}/v1/voices`, {
        headers: { Authorization: `Bearer ${apiKey}` },
      });
      const json = await resp.json().catch(() => ({}));
      if (!resp.ok || (json.code !== undefined && json.code !== 0)) {
        return res.status(resp.ok ? 502 : resp.status).json({
          ok: false,
          configured: true,
          error: json.message || 'Could not list MAYA voices.',
          voices: [],
          clonedVoices: [],
        });
      }
      const rawList = Array.isArray(json.data)
        ? json.data
        : Array.isArray(json.data?.voices)
          ? json.data.voices
          : Array.isArray(json.data?.items)
            ? json.data.items
            : [];
      const mapped = rawList.map((v) => ({
        voice_id: v.voice_id || v.id,
        name: v.name || 'MAYA Voice',
        language: v.language || '',
        preview_url: v.preview_url || v.sample_url || '',
        category: v.is_custom || v.source === 'cloned' || String(v.voice_id || '').startsWith('voice_') ? 'cloned' : 'premade',
        provider: 'maya',
        labels: {
          language: v.language || 'auto',
          engine: 'MAYA',
        },
      }));
      const clonedVoices = mapped.filter((v) => v.category === 'cloned');
      const voices = mapped.filter((v) => v.category !== 'cloned');
      return res.json({ ok: true, configured: true, voices, clonedVoices });
    } catch (err) {
      return res.status(502).json({
        ok: false,
        configured: true,
        error: err?.message || 'Could not reach MAYA voice service.',
        voices: [],
        clonedVoices: [],
      });
    }
  });

  // POST /api/maya-voice/clone — Upload Audio (<=15s) -> Clone Voice -> returns voice_id
  router.post('/clone', ensureAuth, upload.single('file'), async (req, res) => {
    const apiKey = getApiKey(options.apiKey);
    if (!apiKey) {
      return res.status(503).json({ ok: false, error: 'MAYA Voice Clone is not configured on the server.' });
    }
    try {
      const name = String(req.body?.name || '').trim().slice(0, 128);
      if (!name) {
        return res.status(400).json({ ok: false, error: 'Enter a name for the MAYA voice.' });
      }
      if (!req.file?.buffer?.length) {
        return res.status(400).json({ ok: false, error: 'Upload or record a clear speech sample (4–15 seconds).' });
      }
      const rawLang = String(req.body?.language ?? '').trim().toLowerCase();
      const explicitLanguage = ALLOWED_MAYA_LANGUAGES.has(rawLang) ? rawLang : '';

      const normalized = options.skipFfmpeg
        ? {
            buffer: req.file.buffer,
            filename: req.file.originalname || 'sample.wav',
            mimeType: req.file.mimetype || 'audio/wav',
            stats: null,
          }
        : await normalizeAudioForMayaClone(req.file.buffer, req.file.originalname);

      if (normalized.stats) {
        console.log(
          `[MAYA-CLONE] Prepared "${req.file.originalname}" (${req.file.size}B -> ${normalized.buffer.length}B WAV, dur=${normalized.stats.durationSec.toFixed(2)}s, rms=${normalized.stats.rmsDb.toFixed(1)}dB, lang=${explicitLanguage || 'auto'})`
        );
      }

      // Step 1: POST /v1/files/audios
      const audioForm = new FormData();
      audioForm.append(
        'file',
        new Blob([normalized.buffer], { type: normalized.mimeType }),
        normalized.filename
      );
      const uploadResp = await fetchImpl(`${VIVIX_BASE_URL}/v1/files/audios`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}` },
        body: audioForm,
      });
      const uploadJson = await uploadResp.json().catch(() => ({}));
      const fileId = uploadJson?.data?.file_id;
      if (!uploadResp.ok || uploadJson.code !== 0 || !fileId) {
        const msg = uploadJson?.message || 'Could not upload audio sample to MAYA.';
        console.warn('[MAYA-CLONE] Upload failed:', uploadResp.status, uploadJson);
        return res.status(uploadResp.status >= 400 ? uploadResp.status : 502).json({ ok: false, error: msg });
      }

      // Step 2: POST /v1/voices (omit `language` when auto-detect is selected; retry without language on ASR mismatch)
      const requestClone = async (langCode) => {
        const bodyObj = langCode
          ? { name, file_id: fileId, language: langCode }
          : { name, file_id: fileId };
        const r = await fetchImpl(`${VIVIX_BASE_URL}/v1/voices`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(bodyObj),
        });
        const j = await r.json().catch(() => ({}));
        return { resp: r, json: j };
      };

      let { resp: cloneResp, json: cloneJson } = await requestClone(explicitLanguage);
      if (
        explicitLanguage &&
        (!cloneResp.ok || cloneJson.code !== 0) &&
        String(cloneJson?.message || '').toLowerCase().includes('transcribable speech')
      ) {
        console.warn(`[MAYA-CLONE] Explicit language "${explicitLanguage}" had no ASR match; retrying with auto-detect...`);
        ({ resp: cloneResp, json: cloneJson } = await requestClone(''));
      }

      const voiceId = cloneJson?.data?.voice_id;
      if (!cloneResp.ok || cloneJson.code !== 0 || !voiceId) {
        console.warn('[MAYA-CLONE] Clone failed:', cloneResp.status, cloneJson);
        const rawMsg = String(cloneJson?.message || '');
        const friendlyMsg = rawMsg.toLowerCase().includes('transcribable speech')
          ? 'No clear spoken words could be transcribed from this clip. Please speak actual sentences clearly for 4–14 seconds (avoid music-only, humming, or background noise) and try again.'
          : (rawMsg || 'MAYA voice cloning failed. Ensure the clip has 4–14s of clear spoken sentences.');
        return res.status(cloneResp.status >= 400 ? cloneResp.status : 502).json({ ok: false, error: friendlyMsg });
      }

      const resolvedLang = cloneJson.data.language || explicitLanguage || '';
      return res.json({
        ok: true,
        voice: {
          voice_id: voiceId,
          name: cloneJson.data.name || name,
          language: resolvedLang,
          category: 'cloned',
          provider: 'maya',
          labels: { language: resolvedLang || 'auto', engine: 'MAYA' },
        },
      });
    } catch (err) {
      const status = err?.status && err.status >= 400 && err.status < 600 ? err.status : 500;
      console.warn('[MAYA-CLONE] Error:', err?.message || err);
      return res.status(status).json({ ok: false, error: err?.message || 'MAYA voice cloning failed.' });
    }
  });

  // POST /api/maya-voice/avatar-video — Submit MAYA Avatar (vivix-a1) talking video with cloned voice_id or audio
  router.post('/avatar-video', ensureAuth, async (req, res) => {
    const apiKey = getApiKey(options.apiKey);
    if (!apiKey) {
      return res.status(503).json({ ok: false, error: 'MAYA Avatar is not configured on the server.' });
    }
    try {
      const { firstFrameImage, prompt, dialogue, voiceId, audioUrl, resolution = '720p', aspectRatio = '9:16', ttsConfig } = req.body || {};
      if (!firstFrameImage) return res.status(400).json({ ok: false, error: 'First-frame portrait image is required.' });
      if (!audioUrl && (!dialogue || !voiceId)) {
        return res.status(400).json({ ok: false, error: 'Provide either an audio URL or dialogue + MAYA voice_id.' });
      }

      const payload = {
        model: 'vivix-a1',
        first_frame_image: firstFrameImage,
        prompt: String(prompt || 'Natural expressive speaking performance with crisp lip sync and subtle studio lighting.').trim(),
        resolution: resolution === '480p' ? '480p' : '720p',
        video_ratio: aspectRatio || '9:16',
        ...(audioUrl ? { audio: audioUrl } : { dialogue: String(dialogue).trim(), voice_id: voiceId }),
        ...(ttsConfig && typeof ttsConfig === 'object' ? { tts_config: ttsConfig } : {}),
      };

      const resp = await fetchImpl(`${VIVIX_BASE_URL}/v1/videos/generations`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      const json = await resp.json().catch(() => ({}));
      const videoId = json?.data?.video_id;
      if (!resp.ok || json.code !== 0 || (json.data?.error_code && json.data.error_code !== 0) || !videoId) {
        return res.status(resp.status >= 400 ? resp.status : 502).json({
          ok: false,
          error: json?.data?.message || json?.message || 'Could not start MAYA Avatar video.',
        });
      }
      return res.status(202).json({
        ok: true,
        videoId,
        status: json.data.status || 'queued',
        engine: 'MAYA',
      });
    } catch (err) {
      return res.status(500).json({ ok: false, error: err?.message || 'Could not start MAYA Avatar video.' });
    }
  });

  // GET /api/maya-voice/avatar-video/:videoId — Poll MAYA Avatar (vivix-a1) video
  router.get('/avatar-video/:videoId', ensureAuth, async (req, res) => {
    const apiKey = getApiKey(options.apiKey);
    if (!apiKey) return res.status(503).json({ ok: false, error: 'MAYA Avatar is not configured.' });
    try {
      const resp = await fetchImpl(`${VIVIX_BASE_URL}/v1/videos/generations/${encodeURIComponent(req.params.videoId)}`, {
        headers: { Authorization: `Bearer ${apiKey}` },
      });
      const json = await resp.json().catch(() => ({}));
      if (!resp.ok || json.code !== 0) {
        return res.status(resp.status >= 400 ? resp.status : 502).json({
          ok: false,
          error: json?.message || 'Could not check MAYA Avatar status.',
        });
      }
      const data = json.data || {};
      const status = String(data.status || 'processing').toLowerCase();
      const url = data.playback_url || data.playback?.url || data.video_url || '';
      return res.json({
        ok: true,
        videoId: req.params.videoId,
        status: status === 'succeeded' && url ? 'completed' : status,
        url,
        error: data.message || '',
      });
    } catch (err) {
      return res.status(500).json({ ok: false, error: err?.message || 'Could not poll MAYA Avatar status.' });
    }
  });

  return router;
}
