// server/pipeline-b/media/sfxPlanner.js — AI Sound Effects Director for Pipeline B
// Strict ZeroLens Law: File must remain <= 600 lines.

import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import { getArgonGenAIClient } from '../brain/argonDirector.js';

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

/**
 * Plans and renders the complete sound effects track (sfx.wav) for Pipeline B
 * using wyzowl/sfx-kit CC0 and Earshot audio mastering.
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

  // 1. Structure scene beats for Earshot Talking Head director
  const scenes = manifest?.scenes || editPlan?.scenes || [];
  const edlSegments = manifest?.edlSegments || editPlan?.edlSegments || [];

  const beats = scenes.length > 0
    ? scenes.map((sc, i) => {
        const edl = edlSegments[i] || edlSegments[0] || {};
        const bStart = typeof edl.editStart === 'number' ? edl.editStart : i * (safeDuration / scenes.length);
        const bEnd = typeof edl.editEnd === 'number' ? edl.editEnd : (i + 1) * (safeDuration / scenes.length);
        const script = sc.subtitle || sc.spokenDialogue || sc.title || '';
        const headline = sc.title || `Scene ${i + 1}`;
        const visualDesc = sc.visualDesc || sc.metaphor || '';

        // Derive subtle moment cues: caption entry pop + cut transition whoosh
        const sfxCues = [
          { query: 'caption pop subtle', category: 'pop', offsetSec: 0.05 },
        ];
        if (i > 0) {
          sfxCues.unshift({ query: 'whoosh-fast-soft', category: 'whoosh', offsetSec: 0.0 });
        }

        return {
          start: +bStart.toFixed(2),
          end: +bEnd.toFixed(2),
          headline,
          script,
          visualDesc,
          sfxCues,
        };
      })
    : [
        {
          start: 0.0,
          end: safeDuration,
          headline: 'MAIN TAKE',
          script: topic || 'Key insight from presentation',
          visualDesc: 'Speaker delivering insights with on-screen pop captions',
          sfxCues: [{ query: 'pop-medium-in', category: 'pop', offsetSec: 0.05 }],
        },
      ];

  if (typeof onLog === 'function') {
    onLog('SFX_PLANNING_STARTED', { beatCount: beats.length, duration: safeDuration });
  }

  // 2. Call Earshot Python renderer in talkingHead mode
  let earshotRes = await runEarshotPythonScript({
    action: 'soundtrack',
    mode: 'talkingHead',
    format: 'talkingHead',
    duration: safeDuration,
    beats,
    topic: topic || manifest?.scenes?.[0]?.title || 'Talking Head Story',
  });

  let cuesOut = [];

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
export function mixVideoWithSfx({ cleanPath, sfxPath, outputPath }) {
  return new Promise((resolve) => {
    if (!fs.existsSync(cleanPath)) {
      return resolve({ success: false, error: 'Clean video does not exist' });
    }
    if (!fs.existsSync(sfxPath)) {
      fs.copyFileSync(cleanPath, outputPath);
      return resolve({ success: true, outputPath, mixed: false });
    }

    const args = [
      '-y',
      '-i', cleanPath,
      '-i', sfxPath,
      '-filter_complex', '[0:a][1:a]amix=inputs=2:duration=first:dropout_transition=2[aout]',
      '-map', '0:v',
      '-map', '[aout]',
      '-c:v', 'copy',
      '-c:a', 'aac',
      '-b:a', '192k',
      '-movflags', '+faststart',
      outputPath,
    ];

    const child = spawn('ffmpeg', args);
    const timeout = setTimeout(() => {
      try { child.kill('SIGKILL'); } catch {}
      try { fs.copyFileSync(cleanPath, outputPath); } catch {}
      resolve({ success: true, outputPath, mixed: false });
    }, 45000);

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

