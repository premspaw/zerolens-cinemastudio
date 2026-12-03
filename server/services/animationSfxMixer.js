// server/services/animationSfxMixer.js
// Implements .agents/skills/sfx-director/references/animation-layers.md (3-Layer Animation Sound Model)
// for Pipeline A (up to 30s animations, with or without voiceover) using ElevenLabs SFX v3 + sfx_tool.py.
// Layers: BED (1 per scene, pre-lap crossfade, equal-power loop, RMS level)
//       + ACTION (2-3 visible foley/actions per scene, peak level)
//       + ACCENT (0-1 scene transitions / hero beat / ending, <= 4 per 30s, peak level).

import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { spawn } from 'child_process';
import {
  pickSfxPalette,
  pickFreshPaletteVariant,
  ensureFreshSfxPrompt,
  inferEnvironmentBed,
  SFX_SAFETY_SUFFIX,
} from './sfxCatalogPalettes.js';

const SFX_TOOL_PATH = path.join(process.cwd(), '.agents', 'skills', 'sfx-director', 'scripts', 'sfx_tool.py');

function runPythonSfxTool(args = [], timeoutMs = 45000) {
  return new Promise((resolve) => {
    if (!fs.existsSync(SFX_TOOL_PATH)) {
      return resolve({ ok: false, stdout: '', stderr: 'sfx_tool.py not found' });
    }
    const pyBin = process.env.PYTHON_BIN || (process.platform === 'win32' ? 'python' : 'python3');
    const child = spawn(pyBin, [SFX_TOOL_PATH, ...args], {
      cwd: process.cwd(),
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      try { child.kill('SIGKILL'); } catch {}
      resolve({ ok: false, stdout, stderr: 'sfx_tool.py timed out' });
    }, timeoutMs);
    child.stdout.on('data', (d) => { stdout += d.toString(); });
    child.stderr.on('data', (d) => { stderr += d.toString(); });
    child.on('error', (err) => {
      clearTimeout(timer);
      resolve({ ok: false, stdout, stderr: err.message });
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ ok: code === 0, code, stdout, stderr });
    });
  });
}

async function runWithConcurrency(items, concurrency, worker) {
  const results = new Array(items.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await worker(items[idx], idx);
    }
  });
  await Promise.all(workers);
  return results;
}

function inferActionFoleyForBeat(beat, palette, usedTags, idx) {
  const ctx = `${beat?.visualDesc || ''} ${beat?.motion || ''} ${beat?.headline || ''} ${beat?.script || ''}`.toLowerCase();
  if (/footstep|walk|run|step|stride|climb/.test(ctx)) {
    const surface = /snow/.test(ctx) ? 'crunchy snow' : /sand|beach|desert/.test(ctx) ? 'soft dry sand' : /stone|cave|temple/.test(ctx) ? 'damp stone' : /wood|floor|room/.test(ctx) ? 'wooden floorboards' : 'soft leaves and gravel';
    return { prompt: `three measured footsteps on ${surface}, close perspective, ${SFX_SAFETY_SUFFIX}`, sourceTag: `steps-${idx}`, anchor: 'onset', durationSec: 1.0, hpfHz: 90 };
  }
  if (/splash|dive|water|wave|swim|pour|rain|drop/.test(ctx)) {
    return { prompt: `crisp water splash and natural droplets landing, close mic, ${SFX_SAFETY_SUFFIX}`, sourceTag: `water-${idx}`, anchor: 'onset', durationSec: 1.1, hpfHz: 110 };
  }
  if (/fire|flame|torch|ignite|spark|cook|sizzle|ember/.test(ctx)) {
    return { prompt: `warm gas match strike and bright crackling flame flare, close mic, ${SFX_SAFETY_SUFFIX}`, sourceTag: `fire-${idx}`, anchor: 'onset', durationSec: 1.0, hpfHz: 100 };
  }
  if (/car|engine|drive|race|bike|motor|train/.test(ctx)) {
    return { prompt: `smooth vehicle engine accelerating past closely on dry asphalt, ${SFX_SAFETY_SUFFIX}`, sourceTag: `engine-${idx}`, anchor: 'peak', durationSec: 1.4, hpfHz: 70 };
  }
  if (/magic|glow|spell|portal|energy|transform|sparkle/.test(ctx)) {
    return { prompt: `shimmering crystalline energy pulse and delicate glass chimes ascending, ${SFX_SAFETY_SUFFIX}`, sourceTag: `magic-${idx}`, anchor: 'onset', durationSec: 1.1, hpfHz: 140 };
  }
  if (/paper|card|book|page|fold|write|draw|pen|sketch/.test(ctx)) {
    return { prompt: `crisp thick paper sheet slid and folded firmly on a wooden table, close mic, ${SFX_SAFETY_SUFFIX}`, sourceTag: `paper-${idx}`, anchor: 'onset', durationSec: 0.85, hpfHz: 120 };
  }
  if (/door|lock|key|latch|open|chest|box/.test(ctx)) {
    return { prompt: `solid wooden door latch clicking open with a brief gentle creak, close mic, ${SFX_SAFETY_SUFFIX}`, sourceTag: `door-${idx}`, anchor: 'onset', durationSec: 0.9, hpfHz: 95 };
  }
  const picked = pickFreshPaletteVariant(palette, 'text_pop', usedTags, idx);
  return {
    prompt: `${picked.prompt}, ${SFX_SAFETY_SUFFIX}`,
    sourceTag: picked.sourceTag,
    anchor: picked.anchor,
    durationSec: Math.max(0.55, picked.durationSec || 0.7),
    hpfHz: picked.hpfHz || 120,
  };
}

/**
 * Builds and renders a 3-layer (BED + ACTION + ACCENT) animation soundtrack via ElevenLabs SFX v3
 * and mixes it with .agents/skills/sfx-director/scripts/sfx_tool.py.
 */
export async function renderAnimationThreeLayerSoundtrack({
  duration,
  beats = [],
  format = 'default',
  topic = '',
  voiceEnabled = false,
  outputPath,
  cacheDir,
  generateSfxClipFile,
}) {
  const safeDuration = Math.max(1, Number(duration) || 10);
  const list = Array.isArray(beats) && beats.length > 0
    ? beats
    : [{ start: 0, end: safeDuration, headline: topic || 'Scene 1', visualDesc: topic || '' }];

  const palette = pickSfxPalette({
    topic,
    format,
    visualStyle: list[0]?.sfxPalette || '',
  });
  const usedTags = new Set();
  const events = [];
  const cues = [];

  const bedGainDb = voiceEnabled ? -28 : -24;
  const actionGainDb = voiceEnabled ? -18 : -12;
  const accentGainDb = voiceEnabled ? -14 : -8;

  // 1. Build scene boundaries + optional environment BED layer (ONLY when a literal physical location exists)
  const rawScenes = list.map((b, i) => {
    const s0 = typeof b?.start === 'number' ? b.start : i * (safeDuration / list.length);
    const s1 = typeof b?.end === 'number' ? b.end : (i + 1) * (safeDuration / list.length);
    const env = inferEnvironmentBed({
      envSlug: b?.envSlug || '',
      text: `${b?.world || ''} ${b?.visualDesc || ''} ${topic}`,
      format,
    });
    const customBed =
      typeof b?.bedPrompt === 'string' &&
      b.bedPrompt.trim().length > 18 &&
      !/^none|silent|no ambience/i.test(b.bedPrompt.trim())
        ? `${b.bedPrompt.trim().replace(/,\s*$/, '')}, ${SFX_SAFETY_SUFFIX}`
        : env?.prompt || '';
    const resolvedSlug = env?.slug || (customBed ? 'custom-env' : '');
    return {
      idx: i,
      id: `s${i + 1}`,
      start: +s0.toFixed(3),
      end: +Math.min(safeDuration, Math.max(s0 + 0.5, s1)).toFixed(3),
      envSlug: resolvedSlug,
      bedPrompt: customBed,
      beat: b,
    };
  });

  rawScenes.forEach((sc, i) => {
    events.push({ id: sc.id, type: 'scene', tIn: sc.start, tOut: sc.end, env: sc.envSlug || 'studio' });
    if (i > 0) {
      events.push({ id: `cut${i}`, type: 'cut', t: sc.start });
    }
  });

  // Merge consecutive identical environments into continuous beds ONLY when a scene actually has one
  const bedSpans = [];
  for (const sc of rawScenes) {
    if (!sc.envSlug || !sc.bedPrompt) continue;
    const prev = bedSpans[bedSpans.length - 1];
    if (prev && prev.envSlug === sc.envSlug && Math.abs(prev.end - sc.start) < 0.2) {
      prev.end = sc.end;
    } else {
      bedSpans.push({ sceneId: sc.id, envSlug: sc.envSlug, prompt: sc.bedPrompt, start: sc.start, end: sc.end });
    }
  }

  bedSpans.forEach((span, idx) => {
    const isFirst = idx === 0;
    const isLast = idx === bedSpans.length - 1;
    const startSec = isFirst ? 0 : +Math.max(0, span.start - 0.3).toFixed(3); // 0.3s pre-lap
    const endSec = isLast ? +safeDuration.toFixed(3) : +Math.min(safeDuration, span.end + 0.4).toFixed(3); // 0.4s tail
    cues.push({
      id: `b${idx + 1}`,
      layer: 'bed',
      sceneId: span.sceneId,
      envSlug: span.envSlug,
      prompt: span.prompt.slice(0, 280),
      durationSec: Math.min(10, Math.max(6, Math.ceil(Math.min(10, endSec - startSec)))),
      promptInfluence: 0.4,
      startSec,
      endSec,
      gainDb: bedGainDb,
      fadeInSec: isFirst ? 0.45 : 0.5,
      fadeOutSec: isLast ? Math.min(1.2, Math.max(0.4, (endSec - startSec) * 0.25)) : 0.6,
      loopXfadeSec: 1.0,
      reason: `continuous ${span.envSlug} environment bed`,
    });
  });

  // 2. Build ACTION + ACCENT spot layers per scene (hard budget: max 2 simultaneous spot sounds + 1 bed = 3 total)
  const heroSceneIdx = rawScenes.length >= 3 ? rawScenes.length - 2 : rawScenes.length - 1;
  let accentCount = 0;
  const maxAccents = safeDuration <= 10 ? 2 : 4;
  let lastSpotEnd = -1;

  rawScenes.forEach((sc, i) => {
    const b = sc.beat;
    if (Array.isArray(b?.sfxCues) && b.sfxCues.length === 0) return; // honor explicit silence

    const dur = Math.max(0.5, sc.end - sc.start);
    const explicitSpots = Array.isArray(b?.sfxCues)
      ? b.sfxCues.filter((c) => c && (c.query || c.prompt)).slice(0, 3)
      : [];

    if (explicitSpots.length > 0) {
      explicitSpots.forEach((rawCue, k) => {
        const isAccent = rawCue.layer === 'accent' || rawCue.category === 'design';
        if (isAccent && accentCount >= maxAccents) return;

        const off = Math.min(Math.max(i === 0 && k === 0 ? 0.35 : 0.12, Number(rawCue.offsetSec) || 0.25), Math.max(0.15, dur - 0.25));
        const tSec = +Math.min(safeDuration - 0.25, sc.start + off).toFixed(3);
        if (tSec < lastSpotEnd - 0.15) return; // keep <= 3 layers total (1 bed + 1-2 non-crowding spots)

        const fnKey = isAccent ? (rawCue.anchor === 'peak' ? 'transition_whoosh' : 'stat_reveal') : 'text_pop';
        const fresh = ensureFreshSfxPrompt(rawCue.query || rawCue.prompt, { palette, fnKey, usedTags, variantIdx: i * 3 + k });
        const evId = `a_${i + 1}_${k + 1}`;
        events.push({ id: evId, type: isAccent ? 'heroScene' : 'action', tIn: tSec, tPeak: +(tSec + 0.12).toFixed(3), tOut: +(tSec + fresh.durationSec).toFixed(3), label: rawCue.reason || b?.headline || 'action' });

        const reqDur = Math.max(0.5, Math.min(2.2, +(Number(rawCue.durationSec) || fresh.durationSec * 1.35).toFixed(2)));
        const maxLen = Math.min(reqDur, isAccent ? 0.85 : 1.15);
        lastSpotEnd = tSec + maxLen * 0.65;
        if (isAccent) accentCount += 1;

        cues.push({
          id: `${isAccent ? 'x' : 'f'}${cues.length + 1}`,
          layer: isAccent ? 'accent' : 'action',
          eventId: evId,
          offsetSec: 0,
          tSec,
          tier: isAccent && i === heroSceneIdx ? 'S' : isAccent ? 'A' : 'B',
          category: isAccent ? (fresh.anchor === 'peak' ? 'transition_whoosh' : 'stat_reveal') : 'foley',
          anchor: rawCue.anchor || fresh.anchor,
          sourceTag: rawCue.sourceTag || fresh.sourceTag,
          prompt: fresh.prompt,
          durationSec: reqDur,
          promptInfluence: isAccent && fresh.anchor === 'peak' ? 0.38 : 0.52,
          gainDb: isAccent ? (i === heroSceneIdx ? accentGainDb : accentGainDb - 2) : actionGainDb,
          hpfHz: fresh.hpfHz || 110,
          maxLenSec: maxLen,
          fadeOutSec: 0.06,
          leadSec: 0,
          reason: rawCue.reason || `visible ${isAccent ? 'accent' : 'action'} in scene ${i + 1}`,
        });
      });
    } else {
      // Synthesize 1–2 contextual visible action cues per scene when LLM cues weren't supplied
      const tAct = +Math.min(safeDuration - 0.35, sc.start + Math.min(0.65, dur * 0.25)).toFixed(3);
      if (tAct >= lastSpotEnd - 0.1) {
        const foley = inferActionFoleyForBeat(b, palette, usedTags, i);
        const evId = `a_${i + 1}_1`;
        events.push({ id: evId, type: 'action', tIn: tAct, tPeak: +(tAct + 0.15).toFixed(3), tOut: +(tAct + foley.durationSec).toFixed(3), label: b?.headline || 'scene action' });
        const maxLen = Math.min(1.1, foley.durationSec);
        lastSpotEnd = tAct + maxLen * 0.65;
        cues.push({
          id: `f${cues.length + 1}`,
          layer: 'action',
          eventId: evId,
          offsetSec: 0,
          tSec: tAct,
          tier: 'B',
          category: 'foley',
          anchor: foley.anchor,
          sourceTag: foley.sourceTag,
          prompt: foley.prompt,
          durationSec: Math.max(0.5, +(foley.durationSec * 1.3).toFixed(2)),
          promptInfluence: 0.5,
          gainDb: actionGainDb,
          hpfHz: foley.hpfHz || 110,
          maxLenSec: maxLen,
          fadeOutSec: 0.06,
          leadSec: 0,
          reason: `visible scene ${i + 1} action`,
        });
      }
    }

    // Scene-change transition ACCENT peaking on the cut frame — ONLY when the beat didn't already supply explicit AI cues
    if (i > 0 && explicitSpots.length === 0 && accentCount < maxAccents && sc.start - lastSpotEnd >= 0.35) {
      const transPick = pickFreshPaletteVariant(palette, 'transition_whoosh', usedTags, i);
      accentCount += 1;
      lastSpotEnd = sc.start + 0.45;
      cues.push({
        id: `x${cues.length + 1}`,
        layer: 'accent',
        eventId: `cut${i}`,
        offsetSec: 0,
        tSec: sc.start,
        tier: 'A',
        category: 'transition_whoosh',
        anchor: 'peak',
        sourceTag: transPick.sourceTag,
        prompt: `${transPick.prompt}, ${SFX_SAFETY_SUFFIX}`,
        durationSec: Math.max(0.6, +(transPick.durationSec * 1.35).toFixed(2)),
        promptInfluence: 0.38,
        gainDb: accentGainDb - 2,
        hpfHz: transPick.hpfHz || 120,
        maxLenSec: 0.65,
        fadeOutSec: 0.06,
        leadSec: 0,
        reason: `transition into scene ${i + 1} (${sc.envSlug})`,
      });
    }
  });

  // 3. Lint cuesheet via scripts/sfx_tool.py before paying ElevenLabs
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'zerolens-anim-sfx-'));
  const eventsPath = path.join(tmpDir, 'events.json');
  const cuesheetPath = path.join(tmpDir, 'cuesheet.json');
  const cuesheet = {
    mode: 'animation',
    fps: 30,
    durationSec: +safeDuration.toFixed(3),
    palette: palette.name,
    duckBedDb: 6,
    duckActionDb: 10,
    duckDb: 14,
    cues,
  };

  try {
    fs.writeFileSync(eventsPath, JSON.stringify(events, null, 2), 'utf8');
    fs.writeFileSync(cuesheetPath, JSON.stringify(cuesheet, null, 2), 'utf8');

    const lintRes = await runPythonSfxTool(['lint', cuesheetPath, '--events', eventsPath], 15000);
    if (!lintRes.ok && lintRes.stdout && lintRes.stdout.includes('ERROR')) {
      const badIds = new Set(
        lintRes.stdout
          .split(/\r?\n/)
          .filter((l) => l.startsWith('ERROR'))
          .map((l) => l.match(/ERROR\s+([a-z]\d+):/i)?.[1])
          .filter(Boolean)
      );
      if (badIds.size > 0) {
        cuesheet.cues = cuesheet.cues.filter((c) => c.layer === 'bed' || !badIds.has(c.id));
      }
    }

    // 4. Generate/cache every cue via ElevenLabs SFX v3 (concurrency 4)
    const generated = await runWithConcurrency(cuesheet.cues, 4, async (cue) => {
      try {
        const { filePath, cached } = await generateSfxClipFile({
          text: cue.prompt,
          durationSeconds: cue.durationSec,
          promptInfluence: cue.promptInfluence,
          returnMeta: true,
        });
        return { ...cue, file: path.basename(filePath), absFile: filePath, cached };
      } catch (err) {
        console.warn(`[ANIMATION-SFX] Dropping failed ElevenLabs cue ${cue.id} (${cue.layer}):`, err?.message);
        return null;
      }
    });

    const ready = generated.filter((c) => c && c.absFile && fs.existsSync(c.absFile));
    if (!ready.length) {
      return { success: false, error: 'All ElevenLabs animation SFX cues failed' };
    }

    cuesheet.cues = ready.map(({ absFile: _a, cached: _c, ...rest }) => rest);
    fs.writeFileSync(cuesheetPath, JSON.stringify(cuesheet, null, 2), 'utf8');

    const targetWav = outputPath || path.join(os.tmpdir(), `elevenlabs-anim-sfx-${crypto.randomBytes(6).toString('hex')}.wav`);
    fs.mkdirSync(path.dirname(targetWav), { recursive: true });

    // 5. Mix via scripts/sfx_tool.py (equal-power bed loops + pre-lap crossfades + onset/peak transient alignment)
    const mixRes = await runPythonSfxTool(
      ['mix', cuesheetPath, '--clips', cacheDir, '--out', targetWav],
      60000
    );

    if (!mixRes.ok || !fs.existsSync(targetWav) || fs.statSync(targetWav).size <= 256) {
      return { fallbackNeeded: true, readyCues: ready, palette: palette.name, error: mixRes.stderr?.slice(0, 180) };
    }

    const apiCalls = ready.filter((c) => !c.cached).length;
    const cacheHits = ready.length - apiCalls;
    const estimatedUsd = +(apiCalls * 0.015).toFixed(4);
    const estimatedInr = +(estimatedUsd * 96).toFixed(2);
    const equivalentTokens = apiCalls * 750;

    console.log(`[ELEVENLABS-SFX] ✅ 3-Layer Animation (${palette.name}, ${ready.filter((c) => c.layer === 'bed').length} bed / ${ready.filter((c) => c.layer === 'action').length} action / ${ready.filter((c) => c.layer === 'accent').length} accent) mixed via sfx_tool.py -> ${targetWav}`);

    return {
      success: true,
      file: targetWav,
      cues: ready.map((c, idx) => ({
        id: c.id,
        layer: c.layer,
        sound: c.prompt,
        moment_s: c.layer === 'bed' ? c.startSec : c.tSec,
        role: c.layer === 'bed' ? `bed:${c.envSlug}` : c.category,
        palette: palette.name,
        sourceTag: c.sourceTag || c.envSlug || '',
        beatIndex: idx,
        gain_db: c.gainDb,
        reason: c.reason,
        engine: 'elevenlabs-sfx-v3',
      })),
      count: ready.length,
      preset: `animation-3layer-${palette.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      mode: 'animation',
      engine: 'elevenlabs-sfx-v3',
      usage: {
        apiCalls,
        cacheHits,
        cuesCount: ready.length,
        promptTokens: Math.round(equivalentTokens * 0.35),
        completionTokens: Math.round(equivalentTokens * 0.65),
        totalTokens: equivalentTokens,
        estimatedUsd,
        estimatedInr,
        estimated: true,
      },
      credits: [],
    };
  } finally {
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}
  }
}
