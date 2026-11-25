// server/pipeline-b/media/overlayCompositor.js — Composites Hydrogen MasterReel TSX + SFX onto clean_video.mp4
// Strict ZeroLens Law: File must remain <= 600 lines.

import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawn } from 'child_process';
import { buildSparkRenderHtml } from '../../routes/edits/spark/sparkHtmlBuilder.js';
import { probeMediaExact } from './mediaProbe.js';
import { mixVideoWithSfx, generatePipelineBSoundEffects } from './sfxPlanner.js';
import { withPlaywrightSlot } from './playwrightQueue.js';
import {
  getChromiumLaunchArgs,
  getH264VideoEncodeArgs,
  isRemoteGpuWorkerConfigured,
  fetchGpuWorker,
} from '../../lib/gpuAcceleration.js';

/**
 * Pass-1 EBU R128 loudnorm measurement for two-pass linear normalization (prevents dynamic pumping on short clips).
 */
export function measureTwoPassLoudnormFilter({ cleanPath, sfxPath = '', hasAudio = true, audioPreChain = '' }) {
  return new Promise((resolve) => {
    if (!hasAudio || !cleanPath || !fs.existsSync(cleanPath)) return resolve('');
    const hasSfx = Boolean(sfxPath && fs.existsSync(sfxPath) && fs.statSync(sfxPath).size > 256);
    const args = ['-hide_banner', '-y', '-i', cleanPath];
    if (hasSfx) args.push('-i', sfxPath);
    if (hasSfx && audioPreChain) {
      // Measure the exact pre-normalized voice+SFX mix
      args.push(
        '-filter_complex', `${audioPreChain},loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json[meas]`,
        '-map', '[meas]', '-f', 'null', '-'
      );
    } else {
      args.push('-vn', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-');
    }

    const proc = spawn('ffmpeg', args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let stderr = '';
    const timer = setTimeout(() => { try { proc.kill('SIGKILL'); } catch {} resolve(''); }, 45000);
    proc.stderr.on('data', (d) => { stderr += d.toString(); });
    proc.on('error', () => { clearTimeout(timer); resolve(''); });
    proc.on('close', () => {
      clearTimeout(timer);
      const match = stderr.match(/\{\s*"input_i"[\s\S]*?\}/);
      if (!match) return resolve('');
      try {
        const m = JSON.parse(match[0]);
        const i = Number(m.input_i);
        const lra = Number(m.input_lra);
        const tp = Number(m.input_tp);
        const thresh = Number(m.input_thresh);
        const offset = Number(m.target_offset);
        if (![i, lra, tp, thresh, offset].every(Number.isFinite) || i <= -65) {
          return resolve('');
        }
        resolve(
          `loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=${i.toFixed(2)}:measured_LRA=${lra.toFixed(2)}:measured_TP=${tp.toFixed(2)}:measured_thresh=${thresh.toFixed(2)}:offset=${offset.toFixed(2)}:linear=true`
        );
      } catch {
        resolve('');
      }
    });
  });
}

/**
 * Applies saved preview edits from timeline.json onto MasterReel TSX BEAT_SCENES before rendering,
 * so moved/hidden overlays in preview match the exported MP4 1:1.
 */
function applyTimelineOverlayEditsToTsx(sparkCode, timelineDoc) {
  if (!sparkCode || !timelineDoc || !Array.isArray(timelineDoc.overlays) || !timelineDoc.overlays.length) {
    return sparkCode;
  }
  const byIdx = new Map();
  timelineDoc.overlays.forEach((ov, idx) => {
    byIdx.set(idx, ov);
    if (ov?.eventId) byIdx.set(String(ov.eventId), ov);
  });
  let sceneCursor = 0;
  return sparkCode.replace(
    /(\{\s*(?:eventId:\s*['"]([^'"]+)['"]\s*,\s*)?start:\s*)([\d.]+)(\s*,\s*end:\s*)([\d.]+)([^}]*?\})/g,
    (full, pStart, prefixEventId, oldStart, pEnd, oldEnd, rest) => {
      const idx = sceneCursor++;
      const restEventMatch = rest.match(/eventId:\s*['"]([^'"]+)['"]/);
      const eventId = prefixEventId || restEventMatch?.[1] || `ov-${idx + 1}`;
      const ov = byIdx.get(eventId) || byIdx.get(idx);
      if (!ov) return full;
      if (ov.skipped === true || ov.enabled === false || ov.deleted === true) {
        return `${pStart}0${pEnd}0${rest}`;
      }
      const nextStart = Number.isFinite(Number(ov.start)) ? Number(ov.start) : Number(oldStart);
      const nextEnd = Number.isFinite(Number(ov.end)) ? Math.max(nextStart, Number(ov.end)) : Number(oldEnd);
      return `${pStart}${nextStart}${pEnd}${nextEnd}${rest}`;
    }
  );
}

function formatAssTime(seconds) {
  const safe = Math.max(0, Number(seconds) || 0);
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const cs = Math.min(99, Math.round((safe - Math.floor(safe)) * 100));
  return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

function escapeAssText(str) {
  return String(str || '').replace(/\\/g, '\\\\').replace(/\{/g, '(').replace(/\}/g, ')').replace(/\r?\n/g, ' ');
}

function hexToAssBgr(hex, fallback = '&H0022E6FF&') {
  const clean = String(hex || '').trim().replace(/^#/, '');
  if (!/^[0-9a-f]{6}$/i.test(clean)) return fallback;
  const r = clean.slice(0, 2);
  const g = clean.slice(2, 4);
  const b = clean.slice(4, 6);
  return `&H00${b}${g}${r}&`.toUpperCase();
}

function resolveAssStylePreset(styleId = '', accentHex = '') {
  const id = String(styleId || '').toLowerCase().trim();
  const customHighlight = accentHex ? hexToAssBgr(accentHex, '') : '';
  if (id.includes('beast') || id.includes('impact') || id.includes('punch')) {
    return { font: 'Impact', primary: '&H00FFFFFF', highlight: customHighlight || '&H0000EAFF&', outline: 8, shadow: 4, borderStyle: 1, back: '&H80000000', upper: true, bold: -1, italic: 0 };
  }
  if (id.includes('minimal') || id.includes('clean') || id.includes('apple') || id.includes('editorial')) {
    return { font: 'DejaVu Sans', primary: '&H00F8FAFC', highlight: customHighlight || '&H0040FFD5&', outline: 3, shadow: 2, borderStyle: 1, back: '&H64000000', upper: false, bold: -1, italic: 0 };
  }
  if (id.includes('cinema') || id.includes('film') || id.includes('serif')) {
    return { font: 'Liberation Serif', primary: '&H00F5F5F5', highlight: customHighlight || '&H0000D7FF&', outline: 2, shadow: 3, borderStyle: 1, back: '&H70000000', upper: false, bold: 0, italic: -1 };
  }
  if (id.includes('pill') || id.includes('box') || id.includes('karaoke') || id.includes('podcast') || id.includes('neon')) {
    return { font: 'DejaVu Sans', primary: '&H00FFFFFF', highlight: customHighlight || '&H0040FFD5&', outline: 4, shadow: 0, borderStyle: 3, back: '&HB4121218', upper: true, bold: -1, italic: 0 };
  }
  // Default / Hormozi bold pop
  return { font: 'DejaVu Sans', primary: '&H00FFFFFF', highlight: customHighlight || '&H0022E6FF&', outline: 6, shadow: 3, borderStyle: 1, back: '&H80000000', upper: true, bold: -1, italic: 0 };
}

export function buildAssFromStateOrOverrides({ state, captionOverrides }) {
  // Pipeline B default: NO burned-in captions — Caption Studio renders captions cleanly from words.json.
  // Only burn ASS captions if explicitly requested via captionOverrides.burnCaptions === true.
  if (captionOverrides?.burnCaptions !== true || captionOverrides?.hideCaptions === true) return '';
  const rawWords = Array.isArray(captionOverrides?.words) && captionOverrides.words.length > 0
    ? captionOverrides.words
    : (Array.isArray(state?.editPlan?.editWords) && state.editPlan.editWords.length > 0
        ? state.editPlan.editWords
        : (Array.isArray(state?.editPlan?.words) ? state.editPlan.words : []));
  const rawCaptions = Array.isArray(state?.manifest?.captions) && state.manifest.captions.length > 0
    ? state.manifest.captions
    : (Array.isArray(state?.editPlan?.captions) ? state.editPlan.captions : []);

  const isWide = String(captionOverrides?.aspectRatio || '').trim() === '16:9';
  const playResX = isWide ? 1920 : 1080;
  const playResY = isWide ? 1080 : 1920;
  const scale = Math.max(0.6, Math.min(1.6, Number(captionOverrides?.captionSizeScale) || 1));
  const yPct = Number.isFinite(Number(captionOverrides?.captionYPercent))
    ? Math.max(15, Math.min(92, Number(captionOverrides.captionYPercent)))
    : 84.6;
  const marginV = Math.max(50, Math.min(playResY - 120, Math.round(((100 - yPct) / 100) * playResY)));
  const fontSize = Math.round((isWide ? 60 : 74) * scale);
  const preset = resolveAssStylePreset(captionOverrides?.captionStyleId, captionOverrides?.accentColor);

  const lines = [
    '[Script Info]',
    'ScriptType: v4.00+',
    `PlayResX: ${playResX}`,
    `PlayResY: ${playResY}`,
    'WrapStyle: 2',
    'ScaledBorderAndShadow: yes',
    '',
    '[V4+ Styles]',
    'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
    `Style: Default,${preset.font},${fontSize},${preset.primary},&H0000D7FF,&H00000000,${preset.back},${preset.bold},${preset.italic},0,0,100,100,0,0,${preset.borderStyle},${preset.outline},${preset.shadow},2,60,60,${marginV},1`,
    '',
    '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
  ];

  const events = [];
  if (rawWords.length > 0) {
    const cleanWords = rawWords
      .filter((w) => w && String(w.word || w.text || '').trim())
      .map((w) => ({
        word: String(w.word || w.text || '').trim(),
        start: Number(w.start) || 0,
        end: Math.max((Number(w.start) || 0) + 0.08, Number(w.end) || (Number(w.start) || 0) + 0.35),
      }));
    for (let i = 0; i < cleanWords.length; i += 3) {
      const group = cleanWords.slice(i, i + 3);
      for (let activeIdx = 0; activeIdx < group.length; activeIdx++) {
        const w = group[activeIdx];
        const nextW = group[activeIdx + 1];
        const segEnd = nextW ? Math.max(w.start + 0.06, Math.min(w.end, nextW.start)) : w.end;
        const styledText = group
          .map((item, j) => {
            const label = escapeAssText(preset.upper ? item.word.toUpperCase() : item.word);
            return j === activeIdx
              ? `{\\c${preset.highlight}}${label}{\\c${preset.primary}&}`
              : label;
          })
          .join(' ');
        events.push(`Dialogue: 0,${formatAssTime(w.start)},${formatAssTime(segEnd)},Default,,0,0,0,,${styledText}`);
      }
    }
  } else if (rawCaptions.length > 0) {
    for (const c of rawCaptions) {
      const text = Array.isArray(c.words) ? c.words.join(' ') : String(c.text || '');
      if (!text.trim()) continue;
      const st = Number(c.start) || 0;
      const en = Math.max(st + 0.25, Number(c.end) || st + 1.5);
      const label = escapeAssText(preset.upper ? text.toUpperCase() : text);
      events.push(`Dialogue: 0,${formatAssTime(st)},${formatAssTime(en)},Default,,0,0,0,,${label}`);
    }
  }

  if (events.length === 0) return '';
  return [...lines, ...events, ''].join('\n');
}

/**
 * Renders transparent 1080x1920 PNG frames of MasterReel TSX using Playwright Chromium
 * and composites them frame-on-frame onto clean_video.mp4 + optional sfx.wav.
 */
export async function compositeHydrogenFinalMp4({
  runDir,
  cleanPath,
  sfxPath,
  outputPath,
  captionOverrides = null,
  skipRemoteGpu = false,
}) {
  const masterPath = path.join(runDir, 'MasterReel.tsx');
  const reelPath = path.join(runDir, 'TalkingHeadReel.tsx');
  const statePath = path.join(runDir, 'state.json');
  const timelinePath = path.join(runDir, 'timeline.json');

  let stateObj = null;
  if (fs.existsSync(statePath)) {
    try {
      stateObj = JSON.parse(fs.readFileSync(statePath, 'utf8'));
    } catch {}
  }

  let timelineDoc = null;
  if (fs.existsSync(timelinePath)) {
    try {
      timelineDoc = JSON.parse(fs.readFileSync(timelinePath, 'utf8'));
    } catch {}
  }

  // If preview edits modified SFX cues in timeline.json, rebuild sfx.wav before exporting
  if (timelineDoc?.sfxDirty && Array.isArray(timelineDoc.sfxCues)) {
    try {
      const rebuiltManifest = {
        ...(stateObj?.manifest || {}),
        sfxEvents: timelineDoc.sfxCues
          .filter((c) => c && c.deleted !== true && c.enabled !== false)
          .map((c) => ({
            eventId: c.eventId,
            time: Number(c.time) || 0,
            type: String(c.kind || c.type || 'POP').toUpperCase(),
            prompt: c.description || c.prompt || '',
            durationSeconds: Number(c.durationSeconds) || 0.85,
          })),
      };
      await generatePipelineBSoundEffects({
        runDir,
        manifest: rebuiltManifest,
        editPlan: stateObj?.editPlan || null,
        duration: Number(timelineDoc.duration || stateObj?.editPlan?.cleanDuration || 10),
        runId: timelineDoc.runId || stateObj?.runId || path.basename(runDir),
        topic: stateObj?.manifest?.scenes?.[0]?.title || stateObj?.editPlan?.title || '',
      });
      timelineDoc.sfxDirty = false;
      fs.writeFileSync(timelinePath, JSON.stringify(timelineDoc, null, 2), 'utf8');
    } catch (sfxRebuildErr) {
      console.warn('[OVERLAY-COMPOSITOR] Timeline SFX rebuild warning:', sfxRebuildErr.message);
    }
  }

  let sparkCode = '';
  if (fs.existsSync(masterPath)) {
    sparkCode = fs.readFileSync(masterPath, 'utf8');
  } else if (fs.existsSync(reelPath)) {
    sparkCode = fs.readFileSync(reelPath, 'utf8');
  } else if (stateObj) {
    sparkCode = stateObj.sparkCode || stateObj.motionCode || stateObj.editPlan?.sparkCode || stateObj.editPlan?.motionCode || '';
  }
  sparkCode = applyTimelineOverlayEditsToTsx(sparkCode, timelineDoc);

  const assContent = captionOverrides?.rawAssContent
    ? String(captionOverrides.rawAssContent)
    : buildAssFromStateOrOverrides({ state: stateObj, captionOverrides });
  const absCleanPath = path.resolve(cleanPath);
  const absSfxPath = sfxPath ? path.resolve(sfxPath) : '';
  const absOutputPath = path.resolve(outputPath);
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'zl-pb-comp-'));
  const assPath = path.join(workDir, 'captions.ass');
  const hasAss = Boolean(assContent);
  if (hasAss) {
    fs.writeFileSync(assPath, assContent, 'utf8');
  }

  const hasSfx = Boolean(absSfxPath && fs.existsSync(absSfxPath) && fs.statSync(absSfxPath).size > 256);
  const hasSparkCode = Boolean(sparkCode && sparkCode.trim().length > 30);

  // Offload ALL Pipeline B final exports (overlay composite, burned ASS captions, and/or SFX mix)
  // to the scale-to-zero Modal NVIDIA T4 NVENC GPU worker when configured.
  if (!skipRemoteGpu && isRemoteGpuWorkerConfigured()) {
    try {
      const form = new FormData();
      form.append('cleanVideo', new Blob([fs.readFileSync(absCleanPath)], { type: 'video/mp4' }), 'clean_video.mp4');
      if (hasSfx) {
        form.append('sfxAudio', new Blob([fs.readFileSync(absSfxPath)], { type: 'audio/wav' }), 'sfx.wav');
      }
      if (hasSparkCode) form.append('sparkCode', sparkCode);
      if (hasAss) form.append('assContent', assContent);
      const gpuResp = await fetchGpuWorker('/render/z-editor-composite', {
        body: form,
        timeoutMs: 360000,
      });
      if (gpuResp) {
        const mp4Buf = Buffer.from(await gpuResp.arrayBuffer());
        if (mp4Buf.length > 1024) {
          fs.writeFileSync(absOutputPath, mp4Buf);
          try { fs.rmSync(workDir, { recursive: true, force: true }); } catch {}
          console.log(`[OVERLAY-COMPOSITOR] ✅ Composited on scale-to-zero GPU worker (${mp4Buf.length} bytes)`);
          return outputPath;
        }
      }
    } catch (gpuErr) {
      console.warn('[OVERLAY-COMPOSITOR] Remote GPU worker failed, falling back to local CPU:', gpuErr.message);
    }
  }

  if (!hasSparkCode) {
    try {
      const mixRes = await mixVideoWithSfx({
        cleanPath: absCleanPath,
        sfxPath: absSfxPath,
        outputPath: absOutputPath,
        assPath: hasAss ? assPath : null,
      });
      if (!mixRes?.success) {
        throw new Error(mixRes?.error || 'Failed to bundle captions and SFX into final MP4.');
      }
    } finally {
      try { fs.rmSync(workDir, { recursive: true, force: true }); } catch {}
    }
    return outputPath;
  }

  let probe = { duration: 15, fps: 30, hasAudio: true };
  try {
    probe = await probeMediaExact(absCleanPath);
  } catch {}

  const duration = Math.max(0.5, Number(probe.duration) || 15);
  const fps = 30; // Strict constant 30 fps export
  const totalFrames = Math.max(1, Math.round(duration * fps));
  const overlayHtmlPath = path.join(workDir, 'overlay.html');
  // Pre-measure two-pass linear loudnorm (-14 LUFS) before opening Playwright so short clips never pump
  const sfxMeasurePreChain =
    '[0:a]aresample=async=1:first_pts=0,aformat=sample_rates=48000:channel_layouts=stereo,asplit=2[voiceOut][voiceKey];[1:a]aresample=async=1:first_pts=0,aformat=sample_rates=48000:channel_layouts=stereo,volume=1.45[sfxBase];[sfxBase][voiceKey]sidechaincompress=threshold=0.10:ratio=1.8:attack=18:release=160[sfxDuck];[voiceOut][sfxDuck]amix=inputs=2:duration=first:dropout_transition=2:normalize=0';
  const loudnormPass2 = probe.hasAudio
    ? await measureTwoPassLoudnormFilter({
        cleanPath: absCleanPath,
        sfxPath: hasSfx ? absSfxPath : '',
        hasAudio: probe.hasAudio,
        audioPreChain: hasSfx ? sfxMeasurePreChain : '',
      })
    : '';

  return await withPlaywrightSlot(async () => {
    let browser = null;
    try {
      const pw = await import('playwright');
      const chromium = pw?.chromium || pw?.default?.chromium;
      if (!chromium) throw new Error('Playwright Chromium unavailable');

      const isRawHtml = /^\s*(?:<!doctype\s+html|<html[\s>])/i.test(sparkCode);
      const html = isRawHtml
        ? sparkCode
            .replace(/<body([^>]*)>/i, '<body$1 style="background:transparent!important;">')
            .replace('window.ready = true;', 'window.ready = true; globalThis.__SPARK_READY__ = true;')
        : buildSparkRenderHtml({
            sparkCode,
            duration,
            fps,
            background: 'transparent',
            ink: '#FFFFFF',
          }).replace(
            'background: transparent;',
            'background: transparent !important; background-color: transparent !important;'
          );
      fs.writeFileSync(overlayHtmlPath, html, 'utf8');

      const ffArgs = [
        '-y',
        '-i', absCleanPath,
        '-f', 'image2pipe',
        '-vcodec', 'png',
        '-framerate', String(fps),
        '-i', '-',
      ];

      if (hasSfx) {
        ffArgs.push('-i', absSfxPath);
      }

      const filterGraphs = [
        `[0:v]fps=${fps},scale=1080:1920:force_original_aspect_ratio=increase:flags=lanczos,crop=1080:1920,setsar=1[basev]`,
        '[1:v]format=rgba[ov]',
        hasAss
          ? '[basev][ov]overlay=0:0:format=auto:eof_action=pass,ass=captions.ass,format=yuv420p[outv]'
          : '[basev][ov]overlay=0:0:format=auto:eof_action=pass,format=yuv420p[outv]',
      ];
      const normTail = loudnormPass2
        ? `,${loudnormPass2},aresample=48000,alimiter=limit=0.95,apad`
        : ',loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000,alimiter=limit=0.95,apad';
      if (hasSfx && probe.hasAudio) {
        filterGraphs.push(
          `[0:a]aresample=async=1:first_pts=0,aformat=sample_rates=48000:channel_layouts=stereo,asplit=2[voiceOut][voiceKey];[2:a]aresample=async=1:first_pts=0,aformat=sample_rates=48000:channel_layouts=stereo,volume=1.45[sfxBase];[sfxBase][voiceKey]sidechaincompress=threshold=0.10:ratio=1.8:attack=18:release=160[sfxDuck];[voiceOut][sfxDuck]amix=inputs=2:duration=first:dropout_transition=2:normalize=0${normTail}[outa]`
        );
      } else if (probe.hasAudio) {
        filterGraphs.push(`[0:a]aresample=async=1:first_pts=0${normTail}[outa]`);
      }

      const mapAudioArgs = probe.hasAudio
        ? ['-map', '[outa]', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2']
        : [];

      ffArgs.push(
        '-filter_complex', filterGraphs.join(';'),
        '-map', '[outv]',
        ...mapAudioArgs,
        '-vsync', 'cfr',
        '-r', String(fps),
        '-g', String(fps * 2),
        ...getH264VideoEncodeArgs({ preset: 'fast', crf: 18, profile: 'high' }),
        '-t', String(duration),
        '-movflags', '+faststart',
        absOutputPath
      );

      const ffProc = spawn('ffmpeg', ffArgs, { cwd: workDir });
      ffProc.stdin.on('error', () => {});
      let ffStderr = '';
      ffProc.stderr.on('data', (d) => { ffStderr += d.toString(); });
      const ffDone = new Promise((resolve, reject) => {
        ffProc.on('close', (code) => {
          if (code === 0 && fs.existsSync(outputPath)) resolve(outputPath);
          else reject(new Error(`Overlay FFmpeg failed (${code}): ${ffStderr.slice(-300)}`));
        });
        ffProc.on('error', reject);
      });

      browser = await chromium.launch({
        headless: true,
        args: getChromiumLaunchArgs(),
      });
      const context = await browser.newContext({ viewport: { width: 1080, height: 1920 } });
      const urlQuery = isRawHtml ? '?alpha=1&render=1' : '';
      const overlayFileUrl = `file:///${overlayHtmlPath.replace(/\\/g, '/')}${urlQuery}`;

      // Parse active overlay windows from Spark code so clean-speaker frames reuse a single
      // cached transparent PNG instead of taking thousands of redundant Playwright screenshots.
      const activeWindows = [
        ...String(sparkCode || '').matchAll(/\{\s*start:\s*([0-9.]+)\s*,\s*end:\s*([0-9.]+)\s*,\s*tier:\s*['"]([^'"]+)['"]/g),
      ]
        .filter((m) => m[3] !== 'tier1_rhythm')
        .map((m) => ({ start: Number(m[1]), end: Number(m[2]) }))
        .filter((w) => Number.isFinite(w.start) && Number.isFinite(w.end) && w.end > w.start);

      const isFrameActive = (sec) =>
        activeWindows.length === 0 || activeWindows.some((w) => sec >= w.start - 0.05 && sec <= w.end + 0.05);

      let activeFrameCount = 0;
      for (let f = 0; f < totalFrames; f++) {
        if (isFrameActive(+(f / fps).toFixed(4))) activeFrameCount++;
      }

      const cpuCount = Math.max(1, os.cpus()?.length || 2);
      const maxTabs = Math.max(1, Math.min(3, cpuCount - 1));
      const workerCount = Math.min(maxTabs, Math.max(1, Math.ceil(activeFrameCount / 25)));

      const setupOverlayPage = async () => {
        const p = await context.newPage();
        await p.goto(overlayFileUrl, { waitUntil: 'domcontentloaded', timeout: 20000 });
        await p.waitForFunction(
          () => globalThis.__SPARK_READY__ === true || globalThis.ready === true || Boolean(globalThis.__SPARK_ERROR__),
          { timeout: 15000 }
        );
        const sparkErr = await p.evaluate(() => globalThis.__SPARK_ERROR__ || '');
        if (sparkErr) throw new Error(`MasterReel overlay error: ${sparkErr}`);
        let cdp = null;
        try {
          cdp = await context.newCDPSession(p);
          await cdp.send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
        } catch (_) {
          cdp = null;
        }
        return { p, cdp };
      };

      const workers = await Promise.all(Array.from({ length: workerCount }, () => setupOverlayPage()));
      let cachedBlankPng = null;
      if (activeFrameCount < totalFrames) {
        const { p, cdp } = workers[0];
        await p.evaluate(() => {
          if (typeof globalThis.renderFrame === 'function') globalThis.renderFrame(-1);
        });
        if (cdp) {
          const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
          cachedBlankPng = Buffer.from(shot.data, 'base64');
        } else {
          cachedBlankPng = await p.screenshot({ type: 'png', omitBackground: true });
        }
      }

      const frameBuffers = new Array(totalFrames);
      let nextWriteIdx = 0;
      let flushPromise = Promise.resolve();
      const maxBufferAhead = Math.max(8, workerCount * 4);

      const flushReadyFrames = () => {
        flushPromise = flushPromise.then(async () => {
          while (nextWriteIdx < totalFrames && frameBuffers[nextWriteIdx]) {
            const buf = frameBuffers[nextWriteIdx];
            frameBuffers[nextWriteIdx] = null;
            nextWriteIdx++;
            if (!ffProc.stdin.write(buf)) {
              await new Promise((res) => ffProc.stdin.once('drain', res));
            }
          }
        });
        return flushPromise;
      };

      await Promise.all(
        workers.map(async ({ p, cdp }, wIdx) => {
          for (let f = wIdx; f < totalFrames; f += workerCount) {
            let waitSpins = 0;
            while (f - nextWriteIdx > maxBufferAhead && waitSpins < 200) {
              await new Promise((r) => setTimeout(r, 15));
              waitSpins++;
            }
            const t = +(f / fps).toFixed(4);
            let pngBuf;
            if (!isFrameActive(t) && cachedBlankPng) {
              pngBuf = cachedBlankPng;
            } else {
              await p.evaluate(async (sec) => {
                if (typeof globalThis.renderFrame === 'function') globalThis.renderFrame(sec);
                const imgs = Array.from(globalThis.document?.querySelectorAll('img') || []);
                if (imgs.length) {
                  await Promise.all(
                    imgs.map((img) =>
                      img.complete
                        ? Promise.resolve()
                        : new Promise((res) => {
                            const done = () => res();
                            img.addEventListener('load', done, { once: true });
                            img.addEventListener('error', done, { once: true });
                            setTimeout(done, 4000);
                          })
                    )
                  );
                }
              }, t);
              if (cdp) {
                const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
                pngBuf = Buffer.from(shot.data, 'base64');
              } else {
                pngBuf = await p.screenshot({ type: 'png', omitBackground: true });
              }
            }
            frameBuffers[f] = pngBuf;
            if (f === nextWriteIdx) {
              flushReadyFrames();
            }
          }
        })
      );
      await flushReadyFrames();
      await context.close().catch(() => {});
      ffProc.stdin.end();
      await ffDone;
      return outputPath;
    } catch (err) {
      console.warn('[OVERLAY-COMPOSITOR] Falling back to 9:16 SFX mix:', err.message);
      const mixRes = await mixVideoWithSfx({
        cleanPath: absCleanPath,
        sfxPath: absSfxPath,
        outputPath: absOutputPath,
        assPath: hasAss ? assPath : null,
        duration,
      });
      if (!mixRes?.success) {
        throw new Error(mixRes?.error || err.message || 'Failed to bundle final MP4.');
      }
      return outputPath;
    } finally {
      if (browser) await browser.close().catch(() => {});
      try { fs.rmSync(workDir, { recursive: true, force: true }); } catch {}
    }
  });
}
