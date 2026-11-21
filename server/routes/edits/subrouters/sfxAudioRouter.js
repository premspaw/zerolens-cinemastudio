import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { spawn } from 'child_process';
import { sfxRequestKey, renderOnce, planSceneSoundCues } from '../shared/sfxDirector.js';
import { isElevenLabsSfxConfigured, renderTimelineSoundtrackWithElevenLabs } from '../../../services/elevenLabsSfxService.js';
import { logGenerationLog } from '../../editsPipelineA.js';
import { callUnifiedDirectorLLM } from '../shared/llm.js';
import { streamFileWithRange } from './renderExportRouter.js';

export function createSfxAudioRouter(ctx) {
  const router = express.Router();
  const {
    deps, storage, consumeCredits, upload, EDITS_ASYNC_JOBS, isAsyncJobRequest, runAsyncEditsJob,
    STORYBANK_DIR, PROJECTS_DIR, PROJECTS_INDEX_FILE, SESSIONS_FILE, CREATOR_CONTEXT_FILE, PERSONAL_MD_FILE, USER_JSON_DIR, RUNS_ROOT,
    ensureDirs, cleanReelsUserId, reelsUserId, resolveVerifiedReelsUserId, isSafeProjectId, reelsDbPath, scriptsDbPath,
    r2JsonReady, userDiskFile, readUserJson, writeUserJson, sanitizeAndFilterReels, readUserReels,
    DEFAULT_META_API_KEY, META_MODELS, getMetaBaseUrl, getModelApiKey, callMetaChat, parseJsonFromText,
    memorySessions, scheduleSessionsFlush, getSession, sendTake,
  } = ctx;

  const SFX_SAMPLE_RATE = 24000;
  const sfxKindFor = (description) => {
    const text = String(description || '').toLowerCase();
    if (!text.trim() || /^none$/i.test(text.trim()) || /\b(no (?:sound|sfx|effect)|silence|silent)\b/.test(text)) return null;
    if (/\b(sword|blade|slice|slash|katana|knife|cut|razor|sheath|dagger)\b/.test(text)) return 'whoosh';
    if (/\b(camera|shutter|photo|snap|flash|lens|picture|portrait)\b/.test(text)) return 'camera_shutter';
    if (/\b(type|typing|keyboard|code|terminal|key tap|text message|chat)\b/.test(text)) return 'keyboard';
    if (/\b(money|cash|coin|revenue|profit|dollar|rupee|wealth|register|million|gold)\b/.test(text)) return 'coin_chime';
    if (/\b(page|book|paper|letter|write|scroll|document|card|rustle)\b/.test(text)) return 'page_turn';
    if (/\b(clay|plasticine|sculpt|mold|squish|wooden|tactile|toy|wood|knock)\b/.test(text)) return 'clay_pop';
    if (/\b(idea|brain|discover|magic|unlock|solution|genius|shimmer|chime|bell|truth|eureka)\b/.test(text)) return 'bell_chime';
    if (/\b(heart|heartbeat|fear|danger|shock|tension|pulse|nervous|secret)\b/.test(text)) return 'heartbeat';
    if (/\b(fire|flame|burn|ember|sizzle|heat|cook|torch)\b/.test(text)) return 'fire_crackle';
    if (/\b(rain|raindrop|drizzle|downpour)\b/.test(text)) return 'rain';
    if (/\b(footstep|footsteps|walking|running steps|stomp)\b/.test(text)) return 'footstep';
    if (/\b(splash|splatter|water|ocean|river|wave|liquid|drip|pour|tea|coffee)\b/.test(text)) return 'splash';
    if (/\b(riser|build|swell|ascend)\b/.test(text)) return 'riser';
    if (/\b(thunder|explosion|impact|slam|boom|thud|hit|crash|punch|bass drop|808|meteor)\b/.test(text)) return 'impact';
    if (/\b(zap|electric|glitch|laser|spark|static|neon|cyber|synth)\b/.test(text)) return 'zap';
    if (/\b(whoosh|swoosh|swish|sweep|wind|wipe|transition|pan|air)\b/.test(text)) return 'whoosh';
    if (/\b(click|tap|tick|button)\b/.test(text)) return 'click';
    if (/\b(pop|bubble|pluck)\b/.test(text)) return 'pop';
    return null;
  };
  const planSfxCues = (beats, duration) => {
    const selected = [];
    const sorted = [...beats].sort((a, b) => Number(a.start || 0) - Number(b.start || 0));
    const usedBeatPrimaryKinds = new Set();
    let lastKind = null;

    sorted.forEach((beat, bIdx) => {
      const start = Number(beat.start);
      const end = Number(beat.end);
      if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end <= start || start >= duration) return;
      const beatDur = end - start;

      // 1. Check explicit AI-judged sfxCues from Wonder AI first
      const aiSfxCues = Array.isArray(beat.sfxCues) ? beat.sfxCues : [];
      const soundObj = beat.sound && typeof beat.sound === 'object' ? beat.sound : {};
      const narrativeContext = [
        ...aiSfxCues.map((c) => `${c?.query || ''} ${c?.category || ''} ${c?.reason || ''}`),
        soundObj.impact,
        soundObj.whoosh,
        soundObj.riser,
        soundObj.ambience,
        beat.script,
        beat.text,
        beat.visualDesc,
        beat.headline,
        beat.motion,
      ]
        .filter((v) => v && String(v).toLowerCase() !== 'none')
        .join(' ');

      let chosenKind = null;
      for (const aiCue of aiSfxCues) {
        const candidate = sfxKindFor(`${aiCue?.query || ''} ${aiCue?.category || ''}`);
        if (candidate && candidate !== lastKind) {
          chosenKind = candidate;
          break;
        }
      }

      if (!chosenKind) {
        const contextualKind = sfxKindFor(narrativeContext);
        if (contextualKind && contextualKind !== lastKind) {
          chosenKind = contextualKind;
        }
      }

      if (!chosenKind) {
        // No literal sound cause in this scene → NO effect. Inventing one
        // per scene (the old fallback pool) made the track random, loud
        // and continuous. Silence is the correct design choice here.
        lastKind = null;
        return;
      }

      lastKind = chosenKind;

      const primaryCueMeta = aiSfxCues[0];
      const offsetSec =
        typeof primaryCueMeta?.offsetSec === 'number'
          ? Math.max(0.03, Math.min(beatDur * 0.45, primaryCueMeta.offsetSec))
          : bIdx === 0
            ? 0.06
            : Math.min(0.22, beatDur * 0.16);

      selected.push({
        time: +Math.max(0, Math.min(duration - 0.12, start + offsetSec)).toFixed(3),
        kind: chosenKind,
        gain: 0.3,
        description:
          primaryCueMeta?.query ||
          primaryCueMeta?.reason ||
          `Scene ${bIdx + 1} AI-judged ${chosenKind} for "${String(beat.headline || beat.script || '').slice(0, 36)}"`,
      });

      // Optional secondary cue ONLY if AI explicitly judged a 2nd distinct cue or on climax transition
      if (aiSfxCues.length > 1 && beatDur >= 2.2) {
        const secondKind = sfxKindFor(`${aiSfxCues[1]?.query || ''} ${aiSfxCues[1]?.category || ''}`);
        if (secondKind && secondKind !== chosenKind) {
          selected.push({
            time: +Math.max(0, Math.min(duration - 0.15, start + Math.min(beatDur - 0.25, (aiSfxCues[1].offsetSec || 0.55) * beatDur))).toFixed(3),
            kind: secondKind,
            gain: 0.2,
            description: aiSfxCues[1]?.query || `Scene ${bIdx + 1} secondary accent`,
          });
        }
      } else if (bIdx === sorted.length - 2 && beatDur >= 2.4 && !usedBeatPrimaryKinds.has('riser')) {
        usedBeatPrimaryKinds.add('riser');
        selected.push({
          time: +Math.max(0, Math.min(duration - 0.18, end - 0.38)).toFixed(3),
          kind: 'riser',
          gain: 0.25,
          description: 'Climax build riser',
        });
      }
    });
    return selected.sort((a, b) => a.time - b.time);
  };
  const sfxCueSample = (kind, t, length, random) => {
    const p = Math.max(0, Math.min(1, t / length));
    const noise = random() * 2 - 1;
    if (kind === 'camera_shutter') {
      const click1 = (noise * 0.7 + Math.sin(2 * Math.PI * 2200 * t) * 0.3) * Math.exp(-95 * t);
      const click2 = t > 0.055 ? (noise * 0.65 + Math.sin(2 * Math.PI * 1650 * (t - 0.055)) * 0.35) * Math.exp(-85 * (t - 0.055)) : 0;
      return (click1 + click2 * 0.85) * 0.55;
    }
    if (kind === 'keyboard') {
      const step = Math.floor(t / 0.085);
      const lt = t - step * 0.085;
      const freq = 1400 + (step % 3) * 260;
      return (noise * 0.6 + Math.sin(2 * Math.PI * freq * lt) * 0.4) * Math.exp(-90 * lt) * 0.42;
    }
    if (kind === 'coin_chime') {
      const bell1 = Math.sin(2 * Math.PI * 2637 * t) * Math.exp(-9 * t);
      const bell2 = t > 0.06 ? Math.sin(2 * Math.PI * 3520 * (t - 0.06)) * Math.exp(-7.5 * (t - 0.06)) : 0;
      return (bell1 * 0.45 + bell2 * 0.55) * 0.46;
    }
    if (kind === 'page_turn') {
      const env = Math.sin(Math.PI * p) ** 1.4;
      const shimmer = Math.sin(2 * Math.PI * (600 + 500 * p) * t) * 0.15;
      return (noise * 0.85 + shimmer) * env * 0.36;
    }
    if (kind === 'clay_pop') {
      const pitch = 210 + 490 * Math.exp(-26 * t);
      const body = Math.sin(2 * Math.PI * pitch * t) * Math.exp(-16 * t);
      const woodTap = noise * Math.exp(-65 * t) * 0.25;
      return (body * 0.8 + woodTap) * 0.54;
    }
    if (kind === 'bell_chime') {
      const f1 = Math.sin(2 * Math.PI * 880 * t) * Math.exp(-4.8 * t);
      const f2 = Math.sin(2 * Math.PI * 1318.5 * t) * Math.exp(-6.2 * t) * 0.6;
      const f3 = Math.sin(2 * Math.PI * 1760 * t) * Math.exp(-8.0 * t) * 0.35;
      return (f1 + f2 + f3) * 0.38;
    }
    if (kind === 'heartbeat') {
      const lub = Math.sin(2 * Math.PI * 58 * t) * Math.exp(-18 * t);
      const dub = t > 0.18 ? Math.sin(2 * Math.PI * 48 * (t - 0.18)) * Math.exp(-20 * (t - 0.18)) * 0.8 : 0;
      return (lub + dub) * 0.64;
    }
    if (kind === 'fire_crackle') {
      const env = Math.sin(Math.PI * p);
      const pop = random() > 0.965 ? (random() * 2 - 1) * 0.65 : 0;
      return (noise * 0.12 + pop) * env * 0.48;
    }
    if (kind === 'rain') {
      const e = Math.min(1, t * 18) * Math.min(1, (length - t) * 7);
      return noise * (0.06 + (random() > 0.982 ? 0.32 : 0)) * e;
    }
    if (kind === 'footstep') {
      const ph = t % 0.29;
      return (Math.sin(2 * Math.PI * (110 - 55 * ph) * ph) * 0.75 + noise * 0.25) * Math.exp(-28 * ph) * 0.48;
    }
    if (kind === 'splash') {
      return (noise * 0.65 + Math.sin(2 * Math.PI * (520 - 240 * p) * t) * 0.35) * Math.exp(-8 * t) * Math.min(1, t * 90) * 0.45;
    }
    if (kind === 'whoosh') {
      const e = Math.sin(Math.PI * p) ** 1.6;
      const sweepFreq = 140 + 420 * Math.sin(Math.PI * p);
      return (noise * 0.55 + Math.sin(2 * Math.PI * sweepFreq * t) * 0.45) * e * 0.52;
    }
    if (kind === 'riser') {
      const e = Math.pow(p, 1.8) * Math.min(1, (1 - p) * 12);
      const freq = 160 + 580 * (p * p);
      return (Math.sin(2 * Math.PI * freq * t) * 0.6 + noise * 0.4 * p) * e * 0.46;
    }
    if (kind === 'impact') {
      const subPitch = 135 * Math.exp(-9 * t) + 42;
      const sub = Math.sin(2 * Math.PI * subPitch * t) * Math.exp(-7.5 * t);
      const transient = noise * Math.exp(-42 * t) * 0.35;
      return (sub * 0.82 + transient) * 0.68;
    }
    if (kind === 'zap') {
      return (Math.sin(2 * Math.PI * (1650 - 1250 * p) * t) * 0.72 + noise * 0.28) * Math.exp(-13 * t) * 0.42;
    }
    if (kind === 'click') {
      return (noise * 0.65 + Math.sin(2 * Math.PI * 1800 * t) * 0.35) * Math.exp(-75 * t) * 0.44;
    }
    // 'pop' — warm tactile bubble/plucked pop
    const popFreq = 320 + 480 * Math.exp(-22 * t);
    return Math.sin(2 * Math.PI * popFreq * t) * Math.exp(-18 * t) * Math.max(0, 1 - p) * 0.52;
  };
  const sfxCueDuration = (kind) =>
    ({
      camera_shutter: 0.22,
      keyboard: 0.34,
      coin_chime: 0.45,
      page_turn: 0.36,
      clay_pop: 0.28,
      bell_chime: 0.62,
      heartbeat: 0.48,
      fire_crackle: 0.55,
      whoosh: 0.44,
      riser: 0.38,
      rain: 0.75,
      footstep: 0.58,
      splash: 0.48,
      impact: 0.42,
      zap: 0.3,
      click: 0.14,
    }[kind] || 0.26);
  const renderSfxWav = (cues, duration, outputPath) => {
    const frames = Math.max(1, Math.ceil(duration * SFX_SAMPLE_RATE));
    const samples = new Float32Array(frames * 2);

    // Pure discrete sound effects only (zero background music or continuous pad)
    cues.forEach((cue, index) => {
      const firstFrame = Math.round(cue.time * SFX_SAMPLE_RATE);
      const length = sfxCueDuration(cue.kind);
      const count = Math.min(Math.ceil(length * SFX_SAMPLE_RATE), frames - firstFrame);
      const cueGain = Number.isFinite(cue.gain) ? cue.gain : 0.3;
      const pan = index % 2 === 0 ? -0.12 : 0.12;
      const gainL = cueGain * (1 - Math.max(0, pan));
      const gainR = cueGain * (1 + Math.min(0, pan));
      let seed = (0x9e3779b9 ^ Math.round(cue.time * 1000) ^ index) >>> 0;
      const random = () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 0x100000000;
      };
      for (let i = 0; i < count; i++) {
        const value = sfxCueSample(cue.kind, i / SFX_SAMPLE_RATE, length, random);
        const frame = (firstFrame + i) * 2;
        if (frame + 1 < samples.length) {
          samples[frame] += value * gainL;
          samples[frame + 1] += value * gainR;
        }
      }
    });

    // 3. NEVER boost: only pull down if peaks exceed -7 dBFS. The old code
    // peak-normalized every track UP to 0.86 (-1.3 dBFS, up to 2.8x gain),
    // which is the main reason sparse quiet cues played back blasting loud.
    let peak = 0.001;
    for (let i = 0; i < samples.length; i++) {
      const abs = Math.abs(samples[i]);
      if (abs > peak) peak = abs;
    }
    const normGain = Math.min(1, 0.45 / peak);

    const wav = Buffer.allocUnsafe(44 + samples.length * 2);
    wav.write('RIFF', 0); wav.writeUInt32LE(36 + samples.length * 2, 4); wav.write('WAVE', 8);
    wav.write('fmt ', 12); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(2, 22);
    wav.writeUInt32LE(SFX_SAMPLE_RATE, 24); wav.writeUInt32LE(SFX_SAMPLE_RATE * 4, 28);
    wav.writeUInt16LE(4, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(samples.length * 2, 40);
    for (let i = 0; i < samples.length; i++) {
      const s = Math.max(-1, Math.min(1, samples[i] * normGain));
      wav.writeInt16LE(Math.round(s * 32767), 44 + i * 2);
    }
    fs.writeFileSync(outputPath, wav);
  };

  // Helper to run ZeroLens Earshot Python DSP renderer
  const runEarshotPython = (payload, timeoutMs = 45000) =>
    new Promise((resolve) => {
      const scriptPath = path.join(process.cwd(), 'server', 'routes', 'earshotRenderer.py');
      const pythonBin = process.env.PYTHON_BIN || (process.platform === 'win32' ? 'python' : 'python3');
      const proc = spawn(pythonBin, [scriptPath], { cwd: process.cwd() });
      let stdout = '';
      let stderr = '';
      const timer = setTimeout(() => {
        try { proc.kill(); } catch (_) {}
        resolve({ success: false, error: 'Earshot timeout' });
      }, timeoutMs);

      proc.stdout.on('data', (d) => { stdout += d.toString(); });
      proc.stderr.on('data', (d) => { stderr += d.toString(); });
      proc.on('error', (err) => {
        clearTimeout(timer);
        resolve({ success: false, error: err.message });
      });
      proc.on('close', (code) => {
        clearTimeout(timer);
        try {
          const parsed = JSON.parse(stdout.trim());
          resolve(parsed);
        } catch (err) {
          resolve({ success: false, error: stderr || `Exit ${code}` });
        }
      });
      proc.stdin.write(JSON.stringify(payload || {}));
      proc.stdin.end();
    });

  router.get('/openverse/sfx/search', async (req, res) => {
    const out = await runEarshotPython({
      action: 'openverse_search',
      query: req.query.q || req.query.query || 'ocean waves',
    });
    return res.json(out);
  });

  router.get('/earshot/sfx/list', async (req, res) => {
    const out = await runEarshotPython({
      action: 'sfx_list',
      category: req.query.category || null,
      kind: req.query.kind || null,
    });
    return res.json(out);
  });

  router.post('/earshot/sfx/render', async (req, res) => {
    const out = await runEarshotPython({
      action: 'sfx_render',
      ...(req.body || {}),
    });
    return res.json(out);
  });

  router.post('/earshot/kit/render', async (req, res) => {
    const out = await runEarshotPython({
      action: 'kit_init_render',
      ...(req.body || {}),
    });
    return res.json(out);
  });

  const persistSfxToR2 = async (localPath, filename, contentType) => {
    try {
      if (!storage?.isR2Configured?.() || !fs.existsSync(localPath)) return;
      const buf = fs.readFileSync(localPath);
      await storage.uploadToGCS(buf, `sfx/${filename}`, contentType);
    } catch (err) {
      console.warn('[SFX-R2] Persist warning:', err?.message);
    }
  };

  router.get('/sfx/:filename', async (req, res) => {
    const safeName = path.basename(String(req.params.filename || '')).replace(/[^a-zA-Z0-9._-]/g, '');
    if (!safeName) return res.status(400).end();
    const sfxDir = path.join(process.cwd(), 'public', 'sfx');
    const sfxPath = path.join(sfxDir, safeName);
    const ct = safeName.endsWith('.m4a') || safeName.endsWith('.mp4') ? 'audio/mp4' : 'audio/wav';
    if (!fs.existsSync(sfxPath) && storage?.isR2Configured?.() && typeof storage?.getPublicUrl === 'function') {
      try {
        const r2Url = storage.getPublicUrl(`sfx/${safeName}`);
        const r2Res = await fetch(r2Url, { signal: AbortSignal.timeout(15000) });
        if (r2Res.ok) {
          const buf = Buffer.from(await r2Res.arrayBuffer());
          fs.mkdirSync(sfxDir, { recursive: true });
          fs.writeFileSync(sfxPath, buf);
        }
      } catch (_) {}
    }
    if (!fs.existsSync(sfxPath)) return res.status(404).end();
    return streamFileWithRange(sfxPath, req, res, ct);
  });

  router.post('/create-sound-effects', async (req, res) => {
    const id = crypto.randomBytes(8).toString('hex');
    const wavPath = path.join(os.tmpdir(), `zeroedits-sfx-${id}.wav`);
    try {
      const duration = Number(req.body?.duration);
      const beats = req.body?.beats;
      const format = req.body?.format || 'default';
      if (!Number.isFinite(duration) || duration <= 0 || duration > 300 || !Array.isArray(beats) || beats.length > 200) {
        return res.status(400).json({ success: false, error: 'Invalid sound effects timeline.' });
      }

      const sfxDir = path.join(process.cwd(), 'public', 'sfx');
      fs.mkdirSync(sfxDir, { recursive: true });

      // 1. Primary: SFX Director (scene -> concrete cue sheet) feeding the ZeroLens
      //    Openverse + Earshot + sfx-kit renderer. Identical requests render ONCE
      //    (cache + in-flight de-dupe) so a reel never gets two different tracks.
      const sfxTopic = req.body?.topic || req.body?.prompt || '';
      const voiceEnabled = Boolean(req.body?.voiceEnabled);
      const sfxKey = sfxRequestKey({ duration, beats, format, mode: req.body?.mode, topic: sfxTopic, voiceEnabled });
      const forceSfx = req.body?.force === true;
      const earshotRes = await renderOnce(
        sfxKey,
        async () => {
          let plannedBeats = beats;
          // `plan: false` = caller already supplies hand-edited cues (Sound Design panel)
          if (req.body?.plan !== false) {
            const planned = await planSceneSoundCues({
              topic: sfxTopic,
              beats,
              duration,
              format,
              mode: req.body?.mode || undefined,
              callLLM: async ({ systemPrompt, userPrompt, maxTokens, timeoutMs }) => {
                const res = await callUnifiedDirectorLLM({
                  deps,
                  role: 'wonder',
                  preferGemini: true,
                  systemInstruction: systemPrompt,
                  userPrompt,
                  maxOutputTokens: maxTokens || 1024,
                  timeoutMs: timeoutMs || 15000,
                  jsonMode: true,
                  temperature: 0.3,
                  reasoningEffort: 'low',
                });
                return res?.text || '';
              },
              parseJson: parseJsonFromText,
            });
            plannedBeats = planned.beats;
          }
          let rawResult = null;
          if (isElevenLabsSfxConfigured()) {
            try {
              const elRes = await renderTimelineSoundtrackWithElevenLabs({
                duration,
                beats: plannedBeats,
                format,
                mode: req.body?.mode || undefined,
                topic: sfxTopic,
                voiceEnabled,
                outputPath: path.join(os.tmpdir(), `elevenlabs-sfx-${id}.wav`),
              });
              if (elRes?.success && elRes.file && fs.existsSync(elRes.file)) {
                rawResult = elRes;
              } else {
                console.warn('[ELEVENLABS-SFX] Returned no audio file, falling back to Earshot:', elRes?.error || 'unknown');
              }
            } catch (elErr) {
              console.warn('[ELEVENLABS-SFX] Generation failed, falling back to Earshot:', elErr?.message);
            }
          }
          if (!rawResult) {
            rawResult = await runEarshotPython({
              action: 'soundtrack',
              duration,
              beats: plannedBeats,
              format,
              mode: req.body?.mode || undefined,
              topic: sfxTopic,
              voiceEnabled,
            });
          }
          if (!rawResult?.success || (!rawResult.file && !rawResult.url)) {
            return rawResult;
          }

          // Persist rendered audio to public/sfx (+ R2) BEFORE renderOnce caches it so
          // cache hits always retain a valid `url` even after `file` is stripped/cleaned.
          let publicSfxUrl = rawResult.url || null;
          const wavFilename = `earshot-${id}.wav`;
          const m4aFilename = `earshot-${id}.m4a`;
          const wavDest = path.join(sfxDir, wavFilename);
          const m4aDest = path.join(sfxDir, m4aFilename);
          try {
            if (rawResult.file && fs.existsSync(rawResult.file)) {
              fs.copyFileSync(rawResult.file, wavDest);
              if (rawResult.engine === 'elevenlabs-sfx-v3') {
                fs.rmSync(rawResult.file, { force: true });
              }
            } else if (typeof rawResult.url === 'string' && rawResult.url.startsWith('data:audio/wav;base64,')) {
              const rawBuf = Buffer.from(rawResult.url.slice('data:audio/wav;base64,'.length), 'base64');
              fs.writeFileSync(wavDest, rawBuf);
            }
            if (fs.existsSync(wavDest)) {
              const m4aOk = await new Promise((resolve) => {
                const proc = spawn('ffmpeg', ['-y', '-i', wavDest, '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', '-f', 'mp4', m4aDest]);
                const timer = setTimeout(() => { try { proc.kill('SIGKILL'); } catch (_) {} resolve(false); }, 25000);
                proc.on('error', () => { clearTimeout(timer); resolve(false); });
                proc.on('close', (code) => { clearTimeout(timer); resolve(code === 0 && fs.existsSync(m4aDest) && fs.statSync(m4aDest).size > 0); });
              });
              if (m4aOk && fs.existsSync(m4aDest)) {
                publicSfxUrl = `/api/sfx/${m4aFilename}`;
                await persistSfxToR2(m4aDest, m4aFilename, 'audio/mp4');
                fs.rmSync(wavDest, { force: true });
              } else {
                publicSfxUrl = `/api/sfx/${wavFilename}`;
                await persistSfxToR2(wavDest, wavFilename, 'audio/wav');
              }
            }
          } catch (_) {}

          return {
            ...rawResult,
            url: publicSfxUrl,
            file: undefined,
          };
        },
        { force: forceSfx }
      );
      if (earshotRes && earshotRes.success && earshotRes.url) {
        console.log(`[EARSHOT-SFX] Rendered ${earshotRes.cues?.length || 0} cues (${earshotRes.preset} palette, ${duration}s) via ${earshotRes.engine}${earshotRes.cached ? ' [cached]' : ''}`);
        return res.json({
          success: true,
          data: {
            url: earshotRes.url,
            count: earshotRes.cues?.length || 0,
            cues: earshotRes.cues || [],
            engine: earshotRes.engine,
            preset: earshotRes.preset,
            mode: earshotRes.mode,
            usage: earshotRes.usage || null,
            credits: earshotRes.credits || [],
          },
        });
      }
      console.warn('[EARSHOT-SFX] Falling back to JS WAV synth:', earshotRes?.error);

      // 2. Fallback: Built-in Node.js WAV synth
      const cues = planSfxCues(beats, duration);
      if (!cues.length) return res.json({ success: true, data: { url: null, count: 0, cues: [] } });

      renderSfxWav(cues, duration, wavPath);
      const m4aFilename = `${id}.m4a`;
      const m4aPath = path.join(sfxDir, m4aFilename);
      const transcoded = await new Promise((resolve) => {
        const proc = spawn('ffmpeg', ['-y', '-i', wavPath, '-c:a', 'aac', '-b:a', '128k', '-f', 'mp4', m4aPath]);
        const timer = setTimeout(() => { try { proc.kill('SIGKILL'); } catch (_) {} resolve(false); }, 25000);
        proc.on('error', () => { clearTimeout(timer); resolve(false); });
        proc.on('close', (code) => { clearTimeout(timer); resolve(code === 0 && fs.existsSync(m4aPath) && fs.statSync(m4aPath).size > 0); });
      });
      if (transcoded && fs.existsSync(m4aPath)) {
        await persistSfxToR2(m4aPath, m4aFilename, 'audio/mp4');
        return res.json({ success: true, data: { url: `/api/sfx/${m4aFilename}`, count: cues.length, cues } });
      }
      const wavFilename = `${id}.wav`;
      const wavOut = path.join(sfxDir, wavFilename);
      fs.copyFileSync(wavPath, wavOut);
      await persistSfxToR2(wavOut, wavFilename, 'audio/wav');
      return res.json({ success: true, data: { url: `/api/sfx/${wavFilename}`, count: cues.length, cues } });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    } finally {
      fs.rmSync(wavPath, { force: true });
    }
  });

  return router;
}
