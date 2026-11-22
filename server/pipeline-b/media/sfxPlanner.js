// server/pipeline-b/media/sfxPlanner.js — AI Sound Effects Director for Pipeline B
// Strict ZeroLens Law: File must remain <= 600 lines.

import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import { getArgonGenAIClient } from '../brain/argonDirector.js';
import {
  isElevenLabsSfxConfigured,
  renderTimelineSoundtrackWithElevenLabs,
} from '../../services/elevenLabsSfxService.js';

/**
 * Synthesizes a valid minimal PCM 16-bit stereo WAV buffer
 * as a guaranteed offline fallback if Python/Earshot is unavailable.
 */
function createFallbackPcmWav(duration = 10, cueTimes = [0.1, 3.0, 6.0]) {
  const sampleRate = 44100;
  const numChannels = 2;
  const numSamples = Math.floor(sampleRate * Math.max(1, duration));
  const dataSize = numSamples * numChannels * 2;
  const buffer = Buffer.alloc(44 + dataSize);

  // RIFF header
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);

  // fmt subchunk
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); // subchunk1 size
  buffer.writeUInt16LE(1, 20); // PCM
  buffer.writeUInt16LE(numChannels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * numChannels * 2, 28); // byte rate
  buffer.writeUInt16LE(numChannels * 2, 32); // block align
  buffer.writeUInt16LE(16, 34); // bits per sample

  // data subchunk
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  // Generate soft, subtle procedural bloop/pop clicks at specified cue timestamps
  const popSamples = Math.floor(sampleRate * 0.08); // 80ms gentle pop
  cueTimes.forEach((t) => {
    const startSample = Math.floor(t * sampleRate);
    for (let i = 0; i < popSamples; i++) {
      const idx = startSample + i;
      if (idx < numSamples) {
        const progress = i / popSamples;
        // Pitch envelope: 420Hz dropping to 180Hz with exponential decay
        const freq = 420 - progress * 240;
        const env = Math.exp(-progress * 6);
        const sampleVal = Math.sin((2 * Math.PI * freq * i) / sampleRate) * env * 0.12 * 32767;
        const intVal = Math.max(-32768, Math.min(32767, Math.floor(sampleVal)));
        const offset = 44 + idx * 4;
        buffer.writeInt16LE(intVal, offset);
        buffer.writeInt16LE(intVal, offset + 2);
      }
    }
  });

  return buffer;
}

/**
 * Calls ZeroLens Earshot Python DSP engine to compose and render
 * commercial-safe CC0 sound effects ducked under speaker speech.
 */
function runEarshotPythonScript(payload, timeoutMs = 35000) {
  return new Promise((resolve) => {
    const scriptPath = path.join(process.cwd(), 'server', 'routes', 'earshotRenderer.py');
    if (!fs.existsSync(scriptPath)) {
      return resolve({ success: false, error: 'earshotRenderer.py not found' });
    }

    const pyBin = process.env.PYTHON_BIN || (process.platform === 'win32' ? 'python' : 'python3');
    const child = spawn(pyBin, [scriptPath], {
      cwd: process.cwd(),
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      try { child.kill('SIGKILL'); } catch {}
      resolve({ success: false, error: 'Earshot audio render timed out' });
    }, timeoutMs);

    child.stdout.on('data', (d) => { stdout += d.toString(); });
    child.stderr.on('data', (d) => { stderr += d.toString(); });

    child.on('error', (err) => {
      clearTimeout(timer);
      resolve({ success: false, error: err.message });
    });

    child.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0 && stdout.trim()) {
        try {
          const parsed = JSON.parse(stdout.trim());
          resolve(parsed);
        } catch {
          resolve({ success: false, error: 'Invalid JSON from Earshot' });
        }
      } else {
        resolve({ success: false, error: stderr || `Exit ${code}` });
      }
    });

    try {
      child.stdin.write(JSON.stringify(payload));
      child.stdin.end();
    } catch (writeErr) {
      clearTimeout(timer);
      resolve({ success: false, error: writeErr.message });
    }
  });
}

function expandArgonEventPrompt(ev, sceneText = '') {
  if (ev?.prompt && String(ev.prompt).trim().length > 4) {
    return String(ev.prompt).trim();
  }
  const type = String(ev?.type || '').toUpperCase();
  if (type === 'WHOOSH' || type === 'WHOOSH_IN' || type === 'TRANSITION') {
    return 'Smooth crisp airy UI whoosh transition swish, dry studio, no music, no voices';
  }
  if (type === 'RISER') {
    return 'Subtle short tension riser air swell, clean modern studio, no music, no voices';
  }
  if (type === 'SUCCESS_CHORD' || type === 'DING') {
    return 'Clean bright glass bell chime notification ding, dry studio, no music, no voices';
  }
  if (type === 'IMPACT') {
    return 'Punchy muted sub thud impact accent, dry close mic, no music, no voices';
  }
  if (type === 'CASH_REGISTER') {
    return 'Crisp metallic coin chink cash accent, dry studio, no music, no voices';
  }
  if (type === 'NOTIFICATION') {
    return 'Soft modern smartphone notification tap chime, dry studio, no music, no voices';
  }
  if (type === 'KEYBOARD') {
    return 'Brief subtle mechanical keyboard typing click burst, dry studio, no music, no voices';
  }
  if (type === 'FOLEY' && sceneText) {
    return `Subtle realistic close foley sound for ${sceneText.slice(0, 60)}, no music, no voices`;
  }
  return 'Clean subtle tactile UI pop click on graphic reveal, dry studio, no music, no voices';
}

/**
 * Plans and renders the complete sound effects track (sfx.wav) for Pipeline B
 * using Argon's exact sfxEvents/scenes -> ElevenLabs SFX v3 (with Earshot CC0 fallback).
 */
export async function generatePipelineBSoundEffects({
  runDir,
  manifest = null,
  editPlan = null,
  duration = 10,
  runId = '',
  topic = '',
  onLog = null,
}) {
  const targetWavPath = path.join(runDir, 'sfx.wav');
  const safeDuration = Math.max(1, Number(duration) || 10);

  // 1. Structure scene beats strictly on Argon's EDL timeline & map Argon's sfxEvents/sfxCues by timestamp
  const scenes = manifest?.scenes || editPlan?.scenes || [];
  const edlSegments = manifest?.edlSegments || editPlan?.edlSegments || [];
  const argonEvents = Array.isArray(manifest?.sfxEvents) && manifest.sfxEvents.length > 0
    ? manifest.sfxEvents
    : Array.isArray(editPlan?.sfxEvents)
    ? editPlan.sfxEvents
    : [];

  const segmentCount = Math.max(scenes.length, edlSegments.length);
  const editWords = Array.isArray(manifest?.editWords) ? manifest.editWords : [];
  const MIN_CUE_SPACING_SEC = 2.2;
  let lastAcceptedCueTime = -999;

  // Helper: nudge SFX slightly away from the middle of a stressed/long spoken word (len >= 6)
  // so sound effects never mask key spoken words.
  const alignCueAroundKeyWords = (absTime) => {
    const hit = editWords.find(
      (w) =>
        String(w.word || '').replace(/[^a-zA-Z0-9]/g, '').length >= 6 &&
        absTime > Number(w.start) + 0.04 &&
        absTime < Number(w.end) - 0.04
    );
    if (!hit) return absTime;
    return Math.max(0, +(Number(hit.start) - 0.03).toFixed(2));
  };

  const beats = segmentCount > 0
    ? Array.from({ length: segmentCount }, (_, i) => {
        const sc = scenes.find((s) => Number(s?.segIdx) === i) || scenes[i] || {};
        const edl = edlSegments[i] || {};
        const eventId = edl.eventId || sc.eventId || `ov-${i + 1}`;
        const bStart = typeof edl.editStart === 'number' ? edl.editStart : i * (safeDuration / segmentCount);
        const bEnd = typeof edl.editEnd === 'number' ? edl.editEnd : (i + 1) * (safeDuration / segmentCount);
        const segDur = Math.max(0.25, bEnd - bStart);
        const script = sc.subtitle || sc.spokenDialogue || sc.title || '';
        const headline = sc.title || `Scene ${i + 1}`;
        const visualDesc = sc.visualDesc || sc.motionIntent || edl.motionIntent || sc.metaphor || '';

        // 1A. Collect explicit scene-level cues or Argon timeline sfxEvents belonging to this beat
        let sfxCues = [];
        if (Array.isArray(sc.sfxCues) && sc.sfxCues.length > 0) {
          sfxCues = sc.sfxCues
            .filter((c) => c && (c.prompt || c.query))
            .map((c) => ({
              eventId,
              query: String(c.prompt || c.query).trim(),
              category: c.category || 'design',
              durationSec: Number(c.durationSeconds || c.durationSec) || 0.85,
              reason: c.reason || '',
              offsetSec: +Math.min(Math.max(0, Number(c.offsetSec) || 0), Math.max(0, segDur - 0.15)).toFixed(2),
            }));
        }

        if (argonEvents.length > 0) {
          const matchingEvents = argonEvents.filter((ev) => {
            if (ev?.eventId && ev.eventId === eventId) return true;
            if (typeof ev?.segIdx === 'number') return ev.segIdx === i;
            const t = Number(ev?.time);
            if (!Number.isFinite(t)) return false;
            const isLast = i === segmentCount - 1;
            return t >= bStart - 0.05 && (isLast ? t <= bEnd + 0.1 : t < bEnd - 0.01);
          });
          matchingEvents.forEach((ev) => {
            const evTime = Number(ev.time);
            const offset = Number.isFinite(evTime) ? Math.min(Math.max(0, evTime - bStart), Math.max(0, segDur - 0.15)) : 0.04;
            sfxCues.push({
              eventId,
              query: expandArgonEventPrompt(ev, `${headline} ${visualDesc}`),
              category: String(ev.type || 'pop').toLowerCase(),
              durationSec: Number(ev.durationSeconds) || 0.85,
              reason: ev.reason || '',
              offsetSec: +offset.toFixed(2),
            });
          });
        }

        // 1B. If this beat has no explicit cues yet and has animation/transition/visual motion (or opener),
        // add varied ElevenLabs transition & animation reveal cues bound to this overlay's eventId
        if (sfxCues.length === 0) {
          const isAnimated =
            i === 0 ||
            sc.shouldAnimate === true ||
            Boolean(visualDesc && visualDesc.trim().length > 4) ||
            (edl.placement && edl.placement !== 'none' && edl.layout !== 'jump_cut_only');
          if (isAnimated) {
            const isLast = i === segmentCount - 1 && segmentCount > 1;
            if (i === 0) {
              sfxCues.push({
                eventId,
                query: 'Clean crisp subtle UI pop arrival click for opening hook, dry studio, no music, no voices',
                category: 'pop',
                durationSec: 0.7,
                offsetSec: 0.04,
              });
            } else if (isLast) {
              sfxCues.push({
                eventId,
                query: 'Warm subtle glass chime resolution accent for final payoff, dry studio, no music, no voices',
                category: 'ding',
                durationSec: 0.9,
                offsetSec: 0.05,
              });
            } else if (edl.layout === 'full_broll_cutaway' || edl.placement === 'fullscreen') {
              sfxCues.push({
                eventId,
                query: 'Smooth silky airy UI whoosh cutaway transition swish, dry studio, no music, no voices',
                category: 'whoosh',
                durationSec: 0.75,
                offsetSec: 0.0,
              });
            } else {
              const variedReveal = i % 2 === 1
                ? 'Crisp modern tactile glass tap pop for overlay graphic reveal, dry studio, no music, no voices'
                : 'Soft crisp paper card slide flick with subtle pop accent, dry studio, no music, no voices';
              sfxCues.push({
                eventId,
                query: variedReveal,
                category: 'pop',
                durationSec: 0.65,
                offsetSec: 0.05,
              });
            }
          }
        }

        // Density cap (max 1 cue per 2.2s) + key-word masking alignment
        const filteredCues = [];
        for (const cue of sfxCues) {
          const rawAbs = +(bStart + (Number(cue.offsetSec) || 0)).toFixed(2);
          const alignedAbs = alignCueAroundKeyWords(rawAbs);
          if (alignedAbs - lastAcceptedCueTime < MIN_CUE_SPACING_SEC) continue;
          lastAcceptedCueTime = alignedAbs;
          filteredCues.push({
            ...cue,
            eventId: cue.eventId || eventId,
            time: alignedAbs,
            offsetSec: +Math.max(0, Math.min(segDur - 0.1, alignedAbs - bStart)).toFixed(2),
          });
        }

        return {
          eventId,
          start: +bStart.toFixed(2),
          end: +bEnd.toFixed(2),
          headline,
          script,
          visualDesc,
          sfxCues: filteredCues,
        };
      })
    : [
        {
          start: 0.0,
          end: safeDuration,
          headline: 'MAIN TAKE',
          script: topic || 'Key insight from presentation',
          visualDesc: 'Speaker delivering insights with on-screen pop captions',
          sfxCues: [{ query: 'Clean subtle tactile UI pop click on graphic reveal, dry studio, no music, no voices', category: 'pop', offsetSec: 0.05 }],
        },
      ];

  if (typeof onLog === 'function') {
    onLog('SFX_PLANNING_STARTED', { beatCount: beats.length, duration: safeDuration });
  }

  let cuesOut = [];

  // 2A. Primary: ElevenLabs SFX v3 (when ELEVENLABS_API_KEY is configured)
  if (isElevenLabsSfxConfigured()) {
    try {
      const elRes = await renderTimelineSoundtrackWithElevenLabs({
        duration: safeDuration,
        beats,
        format: 'talkingHead',
        mode: 'talkingHead',
        topic: topic || manifest?.scenes?.[0]?.title || 'Talking Head Story',
        voiceEnabled: true,
        outputPath: targetWavPath,
      });
      if (elRes?.success && fs.existsSync(targetWavPath) && fs.statSync(targetWavPath).size >= 200) {
        cuesOut = elRes.cues || [];
        console.log(`[PIPELINE-B-SFX] ✅ ElevenLabs SFX v3 generated ${cuesOut.length} cue(s) -> ${targetWavPath}`);
      } else {
        console.warn('[PIPELINE-B-SFX] ElevenLabs SFX returned no audio, falling back to Earshot:', elRes?.error || 'unknown');
      }
    } catch (elErr) {
      console.warn('[PIPELINE-B-SFX] ElevenLabs SFX failed, falling back to Earshot:', elErr.message);
    }
  }

  // 2B. Fallback: Call Earshot Python renderer in talkingHead mode if ElevenLabs did not write sfx.wav
  if (!fs.existsSync(targetWavPath) || fs.statSync(targetWavPath).size < 200) {
    const earshotRes = await runEarshotPythonScript({
      action: 'soundtrack',
      mode: 'talkingHead',
      format: 'talkingHead',
      duration: safeDuration,
      beats,
      topic: topic || manifest?.scenes?.[0]?.title || 'Talking Head Story',
    });

    if (earshotRes?.success && (earshotRes.url || earshotRes.file)) {
      try {
        if (earshotRes.url && earshotRes.url.startsWith('data:audio/wav;base64,')) {
          const b64Data = earshotRes.url.replace(/^data:audio\/wav;base64,/, '');
          fs.writeFileSync(targetWavPath, Buffer.from(b64Data, 'base64'));
        } else if (earshotRes.file && fs.existsSync(earshotRes.file)) {
          fs.copyFileSync(earshotRes.file, targetWavPath);
        }
        cuesOut = earshotRes.cues || [];
      } catch (saveErr) {
        console.warn('[PIPELINE-B-SFX] Could not write Earshot wav:', saveErr.message);
      }
    }
  }

  // 3. Resilient Fallback: If Earshot failed or sfx.wav is missing, write clean PCM fallback
  if (!fs.existsSync(targetWavPath) || fs.statSync(targetWavPath).size < 100) {
    console.log('[PIPELINE-B-SFX] Using guaranteed procedural PCM fallback');
    const cueTimes = beats.map((b) => b.start + 0.05);
    const fallbackBuf = createFallbackPcmWav(safeDuration, cueTimes);
    fs.writeFileSync(targetWavPath, fallbackBuf);
    cuesOut = cueTimes.map((t, idx) => ({
      sound: 'pop-medium-in',
      moment_s: +t.toFixed(2),
      role: 'caption_pop',
      beatIndex: idx,
      gain_db: -18.0,
    }));
  }

  if (typeof onLog === 'function') {
    onLog('SFX_GENERATION_COMPLETED', {
      wavSize: fs.existsSync(targetWavPath) ? fs.statSync(targetWavPath).size : 0,
      cueCount: cuesOut.length,
    });
  }

  return {
    success: true,
    soundEffectsUrl: `/api/pipeline-b/media/${runId}/sfx`,
    cues: cuesOut,
    cueCount: cuesOut.length,
    wavPath: targetWavPath,
    duration: safeDuration,
  };
}

/**
 * Mixes clean video audio track with sfx.wav ducked under voice
 * using FFmpeg amix into the final export MP4.
 */
export function mixVideoWithSfx({ cleanPath, sfxPath, outputPath, assPath = null, duration = 60 }) {
  return new Promise((resolve) => {
    if (!fs.existsSync(cleanPath)) {
      return resolve({ success: false, error: 'Clean video does not exist' });
    }
    const absCleanPath = path.resolve(cleanPath);
    const absSfxPath = sfxPath ? path.resolve(sfxPath) : '';
    const absOutputPath = path.resolve(outputPath);
    const hasSfx = Boolean(absSfxPath && fs.existsSync(absSfxPath));
    const hasAss = Boolean(assPath && fs.existsSync(assPath));
    const assBase = hasAss ? path.basename(assPath) : '';
    const videoFilter = hasAss
      ? `[0:v]fps=30,scale=1080:1920:force_original_aspect_ratio=increase:flags=lanczos,crop=1080:1920,setsar=1,ass=${assBase},format=yuv420p[vout]`
      : '[0:v]fps=30,scale=1080:1920:force_original_aspect_ratio=increase:flags=lanczos,crop=1080:1920,setsar=1,format=yuv420p[vout]';
    const filterComplex = hasSfx
      ? `${videoFilter};[0:a]aresample=async=1:first_pts=0,aformat=sample_rates=48000:channel_layouts=stereo,asplit=2[voiceOut][voiceKey];[1:a]aresample=async=1:first_pts=0,aformat=sample_rates=48000:channel_layouts=stereo,volume=1.15[sfxBase];[sfxBase][voiceKey]sidechaincompress=threshold=0.08:ratio=2.2:attack=15:release=180[sfxDuck];[voiceOut][sfxDuck]amix=inputs=2:duration=first:dropout_transition=2:normalize=0,alimiter=limit=0.95[aout]`
      : videoFilter;

    const args = [
      '-y',
      '-i', absCleanPath,
      ...(hasSfx ? ['-i', absSfxPath] : []),
      '-filter_complex', filterComplex,
      '-map', '[vout]',
      ...(hasSfx ? ['-map', '[aout]'] : ['-map', '0:a?']),
      '-fps_mode', 'cfr',
      '-r', '30',
      '-c:v', 'libx264',
      '-profile:v', 'high',
      '-preset', 'fast',
      '-crf', '18',
      '-pix_fmt', 'yuv420p',
      '-c:a', 'aac',
      '-b:a', '192k',
      '-ar', '48000',
      '-movflags', '+faststart',
      absOutputPath,
    ];

    const child = spawn('ffmpeg', args, hasAss ? { cwd: path.dirname(assPath) } : undefined);
    let stderr = '';
    child.stderr?.on('data', (d) => { stderr += d.toString(); });
    const mixTimeoutMs = Math.max(300000, Math.min(900000, Math.round((Number(duration) || 60) * 3500)));
    const timeout = setTimeout(() => {
      try { child.kill('SIGKILL'); } catch {}
      resolve({ success: false, error: `FFmpeg caption/SFX bundle timed out after ${Math.round(mixTimeoutMs / 1000)}s` });
    }, mixTimeoutMs);

    child.on('error', (err) => {
      clearTimeout(timeout);
      resolve({ success: false, error: err?.message || 'FFmpeg spawn failed' });
    });

    child.on('close', (code) => {
      clearTimeout(timeout);
      if (code === 0 && fs.existsSync(outputPath)) {
        resolve({ success: true, outputPath, mixed: true });
      } else {
        try { fs.copyFileSync(cleanPath, outputPath); } catch {}
        resolve({ success: true, outputPath, mixed: false });
      }
    });
  });
}

