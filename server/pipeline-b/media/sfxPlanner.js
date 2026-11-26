// server/pipeline-b/media/sfxPlanner.js — ElevenLabs SFX v3 Director for Pipeline B
// Implements .agents/skills/sfx-director (SKILL.md + pipeline-b-integration.md + scripts/sfx_tool.py).
// Pure ElevenLabs SFX v3 + physical-source palettes + onset/peak alignment + voice ducking (no Earshot/Openverse/synth bloops).
// Strict ZeroLens Law: File must remain <= 600 lines.

import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import {
  ELEVENLABS_SFX_CACHE_DIR,
  isElevenLabsSfxConfigured,
  generateSfxClipFile,
  renderTimelineSoundtrackWithElevenLabs,
} from '../../services/elevenLabsSfxService.js';
import {
  pickSfxPalette,
  pickFreshPaletteVariant,
  ensureFreshSfxPrompt,
  SFX_SAFETY_SUFFIX,
} from '../../services/sfxCatalogPalettes.js';
import { getH264VideoEncodeArgs } from '../../lib/gpuAcceleration.js';

const SFX_TOOL_PATH = path.join(process.cwd(), '.agents', 'skills', 'sfx-director', 'scripts', 'sfx_tool.py');
const WYZOWL_KIT_DIR = process.env.SFX_KIT_DIR || path.join(process.cwd(), 'data', 'z-animator', 'sfx', 'wyzowl-sfx-kit');
let _cachedWyzowlKit = null;
let _elevenLabsQuotaExhaustedUntil = 0;

function loadWyzowlSfxKit() {
  if (_cachedWyzowlKit) return _cachedWyzowlKit;
  try {
    const jsonPath = path.join(WYZOWL_KIT_DIR, 'sounds.json');
    if (!fs.existsSync(jsonPath)) return [];
    const data = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
    _cachedWyzowlKit = Array.isArray(data?.sounds) ? data.sounds : [];
    return _cachedWyzowlKit;
  } catch {
    return [];
  }
}

const CATEGORY_TO_WYZOWL = {
  opener_hit: ['cinematic-hits', 'impacts', 'whooshes', 'logo-stings'],
  transition_whoosh: ['whooshes', 'swishes-and-zips', 'swipes'],
  ending_tail: ['shimmers', 'logo-stings', 'tones', 'celebration'],
  stat_reveal: ['notifications', 'data', 'money', 'pops'],
  ui_tap: ['interface', 'pops', 'keyboard'],
  text_pop: ['pops', 'appear-and-vanish', 'interface', 'notifications'],
  wrong_knock: ['impacts', 'foley', 'mechanical'],
};

function pickWyzowlFallbackClip(cue, usedIds = new Set()) {
  const sounds = loadWyzowlSfxKit();
  if (!sounds.length) return null;
  const preferredCats = CATEGORY_TO_WYZOWL[cue?.category] || ['pops', 'whooshes', 'interface'];
  for (const cat of preferredCats) {
    const candidates = sounds.filter((s) => s.category === cat && s.file && !usedIds.has(s.id));
    if (!candidates.length) continue;
    // Prefer soft/medium intensity and short, clean hits that never drown out speech
    const sorted = [...candidates].sort((a, b) => {
      const score = (s) => {
        let sc = 0;
        const inten = String(s.variant?.intensity || '').toLowerCase();
        if (inten === 'medium') sc += 3;
        else if (inten === 'soft') sc += 2;
        if (Number(s.duration) <= 1.2) sc += 2;
        if (Array.isArray(s.avoid_for) && s.avoid_for.some((x) => /on top of speech/i.test(x))) sc -= 2;
        return sc;
      };
      return score(b) - score(a);
    });
    for (const picked of sorted) {
      const absFile = path.join(WYZOWL_KIT_DIR, picked.file);
      if (fs.existsSync(absFile)) {
        usedIds.add(picked.id);
        return {
          absFile,
          id: picked.id,
          syncAt: Number(picked.sync?.at) || 0,
          underVoiceDb: Number(picked.under_voiceover_db) || -4,
          duration: Number(picked.duration) || 0.6,
        };
      }
    }
  }
  return null;
}

function mixCuesWithFfmpeg({ cues = [], duration = 10, outputPath }) {
  return new Promise((resolve) => {
    const valid = cues.filter((c) => c && c.absFile && fs.existsSync(c.absFile));
    if (!valid.length) return resolve(false);

    const safeDur = Math.max(1, Number(duration) || 10);
    const args = ['-hide_banner', '-y', '-f', 'lavfi', '-i', `anullsrc=r=48000:cl=stereo:d=${safeDur.toFixed(3)}`];
    for (const c of valid) {
      args.push('-i', c.absFile);
    }

    const chains = [];
    const mixPads = ['[0:a]'];
    valid.forEach((c, idx) => {
      const inIdx = idx + 1;
      const syncOffset = Math.max(0, Number(c.syncAt) || 0);
      const startSec = Math.max(0, (Number(c.tSec) || 0) - syncOffset);
      const delayMs = Math.max(0, Math.round(startSec * 1000));
      const hpf = Math.max(60, Math.min(400, Number(c.hpfHz) || 110));
      const maxLen = Math.max(0.32, Math.min(2.2, Number(c.maxLenSec) || 0.85));
      const fadeOut = Math.min(0.10, maxLen * 0.25);
      const fadeStart = Math.max(0, +(maxLen - fadeOut).toFixed(3));
      // Clear, audible SFX level (-4 dB to -9 dB) before gentle sidechain ducking in compositor/remux
      const gainDb = Math.max(-9.5, Math.min(-3.5, (Number(c.gainDb) || -10) + 6));
      chains.push(
        `[${inIdx}:a]aresample=48000,aformat=channel_layouts=stereo,atrim=0:${maxLen.toFixed(3)},afade=t=out:st=${fadeStart}:d=${fadeOut.toFixed(3)},highpass=f=${hpf},volume=${gainDb}dB,adelay=${delayMs}|${delayMs}[s${idx}]`
      );
      mixPads.push(`[s${idx}]`);
    });

    chains.push(
      `${mixPads.join('')}amix=inputs=${mixPads.length}:duration=first:dropout_transition=0:normalize=0,alimiter=limit=0.92,atrim=0:${safeDur.toFixed(3)}[outa]`
    );

    args.push(
      '-filter_complex', chains.join(';'),
      '-map', '[outa]',
      '-ar', '48000',
      '-ac', '2',
      '-c:a', 'pcm_s16le',
      outputPath
    );

    const child = spawn('ffmpeg', args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let stderr = '';
    const timer = setTimeout(() => {
      try { child.kill('SIGKILL'); } catch {}
      resolve(false);
    }, 45000);
    child.stderr.on('data', (d) => { stderr += d.toString(); });
    child.on('error', () => { clearTimeout(timer); resolve(false); });
    child.on('close', (code) => {
      clearTimeout(timer);
      const ok = code === 0 && fs.existsSync(outputPath) && fs.statSync(outputPath).size > 256;
      if (!ok) console.warn('[PIPELINE-B-SFX] FFmpeg SFX mix error:', stderr.slice(-260));
      resolve(ok);
    });
  });
}

function runPythonSfxTool(args = [], timeoutMs = 45000) {
  return new Promise((resolve) => {
    if (!fs.existsSync(SFX_TOOL_PATH)) {
      return resolve({ ok: false, code: -1, stdout: '', stderr: 'sfx_tool.py not found' });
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
      resolve({ ok: false, code: -1, stdout, stderr: 'sfx_tool.py timed out' });
    }, timeoutMs);
    child.stdout.on('data', (d) => { stdout += d.toString(); });
    child.stderr.on('data', (d) => { stderr += d.toString(); });
    child.on('error', (err) => {
      clearTimeout(timer);
      resolve({ ok: false, code: -1, stdout, stderr: err.message });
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

function mapArgonTypeToFn(rawType = '', isLast = false, isFirst = false, isFullScreen = false) {
  const t = String(rawType || '').toUpperCase();
  if (isFirst) return { fnKey: 'opener_hit', category: 'opener_hit', tier: 'S', gainDb: -11, maxLenSec: 0.75 };
  if (isLast || t === 'SUCCESS_CHORD' || t === 'DING') {
    return { fnKey: 'ending_tail', category: 'ending_tail', tier: 'S', gainDb: -12, maxLenSec: 1.4 };
  }
  if (t === 'WHOOSH' || t === 'WHOOSH_IN' || t === 'TRANSITION' || isFullScreen) {
    return { fnKey: 'transition_whoosh', category: 'transition_whoosh', tier: 'A', gainDb: -14, maxLenSec: 0.55 };
  }
  if (t === 'CASH_REGISTER' || t === 'STAT' || t === 'COUNTER') {
    return { fnKey: 'stat_reveal', category: 'text_pop', tier: 'B', gainDb: -17, maxLenSec: 0.45 };
  }
  if (t === 'KEYBOARD' || t === 'NOTIFICATION' || t === 'UI') {
    return { fnKey: 'ui_tap', category: 'ui_tap', tier: 'B', gainDb: -19, maxLenSec: 0.25 };
  }
  if (t === 'IMPACT' || t === 'WRONG' || t === 'WARNING') {
    return { fnKey: 'wrong_knock', category: 'text_pop', tier: 'B', gainDb: -18, maxLenSec: 0.3 };
  }
  return { fnKey: 'text_pop', category: 'text_pop', tier: 'B', gainDb: -18, maxLenSec: 0.3 };
}

function speechOverlapSec(words, a, b) {
  let tot = 0;
  for (const w of words) {
    const s = Number(w.s) || 0;
    const e = Number(w.e) || s;
    tot += Math.max(0, Math.min(b, e) - Math.max(a, s));
  }
  return tot;
}

/**
 * Plans, lints, generates (via ElevenLabs SFX v3), and aligns/mixes the complete sound
 * effects track (sfx.wav) for Pipeline B following .agents/skills/sfx-director.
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
  const elevenAvailable = isElevenLabsSfxConfigured();
  const wyzowlKitAvailable = loadWyzowlSfxKit().length > 0;

  if (!elevenAvailable && !wyzowlKitAvailable) {
    if (typeof onLog === 'function') {
      onLog('SFX_SKIPPED_NO_ELEVENLABS_KEY', { duration: safeDuration });
    }
    return {
      success: true,
      soundEffectsUrl: null,
      cues: [],
      cueCount: 0,
      wavPath: null,
      duration: safeDuration,
    };
  }

  const scenes = manifest?.scenes || editPlan?.scenes || [];
  const edlSegments = manifest?.edlSegments || editPlan?.edlSegments || [];
  const argonEvents = Array.isArray(manifest?.sfxEvents) && manifest.sfxEvents.length > 0
    ? manifest.sfxEvents
    : Array.isArray(editPlan?.sfxEvents)
    ? editPlan.sfxEvents
    : [];
  const rawEditWords = Array.isArray(manifest?.editWords)
    ? manifest.editWords
    : Array.isArray(editPlan?.editWords)
    ? editPlan.editWords
    : [];

  // 1. Build words.json & events.json on the FINAL edit timeline (pipeline-b-integration.md §2)
  const wordsJson = rawEditWords
    .filter((w) => w && Number.isFinite(Number(w.start)))
    .map((w) => ({
      w: String(w.word || w.text || '').trim(),
      s: +Number(w.start).toFixed(3),
      e: +Math.max(Number(w.start) + 0.06, Number(w.end) || Number(w.start) + 0.25).toFixed(3),
    }))
    .filter((w) => w.w.length > 0);

  const firstWordSec = wordsJson.length > 0 ? wordsJson[0].s : 0.6;
  const segmentCount = Math.max(scenes.length, edlSegments.length);
  const eventsJson = [];

  for (let i = 0; i < segmentCount; i++) {
    const sc = scenes.find((s) => Number(s?.segIdx) === i) || scenes[i] || {};
    const edl = edlSegments[i] || {};
    const eventId = edl.eventId || sc.eventId || `ov-${i + 1}`;
    const tIn = +(typeof edl.editStart === 'number' ? edl.editStart : i * (safeDuration / Math.max(1, segmentCount))).toFixed(3);
    const tOut = +(typeof edl.editEnd === 'number' ? edl.editEnd : (i + 1) * (safeDuration / Math.max(1, segmentCount))).toFixed(3);
    const segDur = Math.max(0.25, tOut - tIn);
    const isFullScreen = edl.layout === 'full_broll_cutaway' || edl.placement === 'fullscreen' || sc.placement === 'fullscreen';
    const isCleanSpeaker =
      (edl.placement === 'none' || edl.layout === 'jump_cut_only') && sc.shouldAnimate !== true && !isFullScreen;

    eventsJson.push({
      id: eventId,
      type: isFullScreen ? 'heroScene' : isCleanSpeaker ? 'cut' : 'textPop',
      tIn,
      tPeak: +(tIn + Math.min(0.18, segDur * 0.15)).toFixed(3),
      tOut,
      t: tIn,
      label: String(sc.title || sc.headline || `Beat ${i + 1}`).slice(0, 60),
    });
  }

  // 2. Lock ONE cohesive palette for the entire video (sfx-catalog.md §2)
  const palette = pickSfxPalette({
    topic: topic || manifest?.scenes?.[0]?.title || '',
    format: editPlan?.templateId || '',
    visualStyle: manifest?.visualDirection?.designStyle || editPlan?.visualDirection?.designStyle || '',
  });
  const usedTags = new Set();

  // 3. Build crisp, audible cuesheet aligned to animated entrances & cutaways
  const isFastPace = editPlan?.cuttingPace === 'fast';
  const maxCues = Math.max(3, Math.min(22, Math.floor(safeDuration * (isFastPace ? 0.35 : 0.25)) + 2));
  const MIN_SPACING_SEC = safeDuration > 60 ? 2.8 : isFastPace ? 1.35 : 1.9;
  let lastCueTime = -999;
  const cues = [];

  for (let i = 0; i < segmentCount && cues.length < maxCues; i++) {
    const sc = scenes.find((s) => Number(s?.segIdx) === i) || scenes[i] || {};
    const edl = edlSegments[i] || {};
    const ev = eventsJson[i];
    if (!ev) continue;

    const isFirst = i === 0;
    const isLast = i === segmentCount - 1 && segmentCount > 1;
    const isFullScreen = edl.layout === 'full_broll_cutaway' || edl.placement === 'fullscreen' || sc.placement === 'fullscreen';
    const isAnimated =
      isFirst ||
      isLast ||
      isFullScreen ||
      sc.shouldAnimate === true ||
      (edl.placement && edl.placement !== 'none' && edl.layout !== 'jump_cut_only');

    // Law 5: Silence is a sound — keep plain talking-head speaking cuts 100% bare
    if (!isAnimated) continue;

    const matchingArgon = argonEvents.find(
      (a) =>
        (a?.eventId && a.eventId === ev.id) ||
        (typeof a?.segIdx === 'number' && a.segIdx === i)
    );

    const spec = mapArgonTypeToFn(matchingArgon?.type || '', isLast, isFirst, isFullScreen);
    const fresh = ensureFreshSfxPrompt(matchingArgon?.prompt || sc.sfxCues?.[0]?.prompt || '', {
      palette,
      fnKey: spec.fnKey,
      usedTags,
      variantIdx: i,
    });

    // Opener law: must resolve before first word if speaker starts early
    let tSec = fresh.anchor === 'peak' ? ev.tPeak : ev.tIn;
    if (isFirst) {
      tSec = firstWordSec >= 0.4 ? 0.04 : 0.0;
    } else if (isLast && wordsJson.length > 0) {
      const lastEnd = wordsJson[wordsJson.length - 1].e;
      tSec = Math.min(safeDuration - 0.25, Math.max(ev.tIn, lastEnd));
    }
    tSec = +Math.max(0, Math.min(safeDuration - 0.2, tSec)).toFixed(3);

    if (tSec - lastCueTime < MIN_SPACING_SEC && !isLast) continue;

    // Speech-safety pass: lower gain & shorten duration if overlapping speech
    const reqDur = Math.max(0.5, Math.min(2.2, +(fresh.durationSec * 1.4).toFixed(2)));
    const ov = speechOverlapSec(wordsJson, tSec, tSec + Math.min(reqDur, spec.maxLenSec));
    const overlapsSpeech = ov > 0.04;
    if (overlapsSpeech && (spec.category === 'riser' || spec.category === 'impact')) {
      continue; // Law 3: zero risers/impacts over speech
    }

    // Speech-friendly balance: keep natural whoosh/pop tail intact (never chop at 0.28s!)
    // and avoid crushing cues to -20dB since the final mux already sidechain-ducks gently under voice.
    const gainDb = overlapsSpeech ? Math.max(-13, spec.gainDb - 1.5) : spec.gainDb;
    const maxLenSec = overlapsSpeech ? Math.max(0.45, Math.min(spec.maxLenSec, 0.85)) : spec.maxLenSec;
    const offsetSec = +(tSec - (fresh.anchor === 'peak' ? ev.tPeak : ev.tIn)).toFixed(3);
    const isFree = spec.category === 'opener_hit' || spec.category === 'ending_tail';

    lastCueTime = tSec;
    cues.push({
      id: `c${String(cues.length + 1).padStart(2, '0')}`,
      ...(isFree ? {} : { eventId: ev.id, offsetSec }),
      tSec,
      tier: spec.tier,
      category: spec.category,
      anchor: fresh.anchor,
      sourceTag: fresh.sourceTag,
      prompt: fresh.prompt,
      model: process.env.ELEVEN_SFX_MODEL || 'eleven_text_to_sound_v3',
      durationSec: reqDur,
      promptInfluence: fresh.anchor === 'peak' ? 0.38 : 0.55,
      gainDb,
      hpfHz: fresh.hpfHz || 120,
      maxLenSec,
      fadeOutSec: 0.05,
      leadSec: 0,
      reason: matchingArgon?.reason || (isFirst ? 'opening hook arrival' : isLast ? 'closing payoff resolve' : `${ev.type} visual anchor on ${ev.label}`),
    });
  }

  // Fallback anchor if short clip had zero animated beats
  if (cues.length === 0) {
    const picked = pickFreshPaletteVariant(palette, 'opener_hit', usedTags, 0);
    cues.push({
      id: 'c01',
      tSec: 0.04,
      tier: 'S',
      category: 'opener_hit',
      anchor: picked.anchor,
      sourceTag: picked.sourceTag,
      prompt: `${picked.prompt}, ${SFX_SAFETY_SUFFIX}`,
      model: process.env.ELEVEN_SFX_MODEL || 'eleven_text_to_sound_v3',
      durationSec: Math.max(0.5, +(picked.durationSec * 1.3).toFixed(2)),
      promptInfluence: 0.55,
      gainDb: -14,
      hpfHz: picked.hpfHz || 110,
      maxLenSec: 0.45,
      fadeOutSec: 0.06,
      leadSec: 0,
      reason: 'clean cold-open accent before speaker hook',
    });
  }

  if (typeof onLog === 'function') {
    onLog('SFX_PLANNING_STARTED', {
      palette: palette.name,
      plannedCues: cues.length,
      duration: safeDuration,
      engine: 'elevenlabs-sfx-v3',
    });
  }

  // Persist words.json, events.json, cuesheet.json into runDir
  const wordsPath = path.join(runDir, 'sfx_words.json');
  const eventsPath = path.join(runDir, 'sfx_events.json');
  const cuesheetPath = path.join(runDir, 'cuesheet.json');
  const cuesheet = {
    fps: 30,
    durationSec: +safeDuration.toFixed(3),
    palette: palette.name,
    scene: {
      genre: editPlan?.templateId || 'talkingHead',
      energy: editPlan?.cuttingPace === 'fast' ? 4 : editPlan?.cuttingPace === 'slow' ? 2 : 3,
      notes: `Locked palette: ${palette.name}`,
    },
    duckDb: 14,
    cues,
  };
  try {
    fs.writeFileSync(wordsPath, JSON.stringify(wordsJson, null, 2), 'utf8');
    fs.writeFileSync(eventsPath, JSON.stringify(eventsJson, null, 2), 'utf8');
    fs.writeFileSync(cuesheetPath, JSON.stringify(cuesheet, null, 2), 'utf8');
  } catch {}

  // 4. Lint cuesheet via scripts/sfx_tool.py (drop any erroring cue before paying ElevenLabs)
  const lintRes = await runPythonSfxTool(['lint', cuesheetPath, '--words', wordsPath, '--events', eventsPath], 15000);
  if (!lintRes.ok && lintRes.stdout && lintRes.stdout.includes('ERROR')) {
    const badIds = new Set(
      lintRes.stdout
        .split(/\r?\n/)
        .filter((l) => l.startsWith('ERROR'))
        .map((l) => l.match(/ERROR\s+(c\d+):/)?.[1])
        .filter(Boolean)
    );
    if (badIds.size > 0 && badIds.size < cuesheet.cues.length) {
      cuesheet.cues = cuesheet.cues.filter((c) => !badIds.has(c.id));
      try { fs.writeFileSync(cuesheetPath, JSON.stringify(cuesheet, null, 2), 'utf8'); } catch {}
    }
  }

  // 5. Generate/cache every cue via ElevenLabs SFX v3 (with instant 15m circuit-breaker to CC0 wyzowl-sfx-kit if quota exceeded)
  const usedWyzowlIds = new Set();
  let elevenQuotaExhausted = !elevenAvailable || Date.now() < _elevenLabsQuotaExhaustedUntil;
  let usedWyzowlFallbackCount = 0;

  const resolved = await runWithConcurrency(cuesheet.cues, 4, async (cue) => {
    if (!elevenQuotaExhausted) {
      try {
        const { filePath, cached } = await generateSfxClipFile({
          text: cue.prompt,
          durationSeconds: cue.durationSec,
          promptInfluence: cue.promptInfluence,
          returnMeta: true,
        });
        return { ...cue, file: path.basename(filePath), absFile: filePath, cached, engine: 'elevenlabs-sfx-v3' };
      } catch (err) {
        const msg = String(err?.message || '');
        if (/quota_exceeded|401|402|insufficient/i.test(msg)) {
          elevenQuotaExhausted = true;
          _elevenLabsQuotaExhaustedUntil = Date.now() + 15 * 60 * 1000;
        }
        console.warn(`[PIPELINE-B-SFX] ElevenLabs cue ${cue.id} failed, falling back to CC0 wyzowl-sfx-kit:`, msg.slice(0, 140));
      }
    }

    const kitClip = pickWyzowlFallbackClip(cue, usedWyzowlIds);
    if (kitClip) {
      usedWyzowlFallbackCount += 1;
      return {
        ...cue,
        file: path.basename(kitClip.absFile),
        absFile: kitClip.absFile,
        syncAt: kitClip.syncAt,
        cached: true,
        engine: 'wyzowl-sfx-kit',
      };
    }
    return null;
  });

  const readyCues = resolved.filter((c) => c && c.absFile && fs.existsSync(c.absFile));
  if (readyCues.length === 0) {
    if (typeof onLog === 'function') {
      onLog('SFX_GENERATION_EMPTY', { reason: 'No ElevenLabs or CC0 SFX kit clips available' });
    }
    return { success: true, soundEffectsUrl: null, cues: [], cueCount: 0, wavPath: null, duration: safeDuration };
  }

  cuesheet.cues = readyCues.map(({ absFile: _unused, cached: _c, syncAt: _sa, engine: _e, ...rest }) => rest);
  try { fs.writeFileSync(cuesheetPath, JSON.stringify(cuesheet, null, 2), 'utf8'); } catch {}

  // 6. Align + Mix: use sfx_tool.py ONLY when all clips live in ELEVENLABS_SFX_CACHE_DIR, otherwise fast FFmpeg multi-clip mixer
  const voiceSourcePath =
    fs.existsSync(path.join(runDir, 'clean_video.mp4'))
      ? path.join(runDir, 'clean_video.mp4')
      : fs.existsSync(path.join(runDir, 'raw_16k.wav'))
      ? path.join(runDir, 'raw_16k.wav')
      : fs.existsSync(path.join(runDir, 'raw_video.mp4'))
      ? path.join(runDir, 'raw_video.mp4')
      : null;

  let mixedViaTool = false;
  if (voiceSourcePath && usedWyzowlFallbackCount === 0) {
    const mixRes = await runPythonSfxTool(
      [
        'mix',
        cuesheetPath,
        '--voice', voiceSourcePath,
        '--clips', ELEVENLABS_SFX_CACHE_DIR,
        '--out', targetWavPath,
        '--words', wordsPath,
        '--duck-db', '12',
      ],
      60000
    );
    if (mixRes.ok && fs.existsSync(targetWavPath) && fs.statSync(targetWavPath).size > 256) {
      mixedViaTool = true;
      console.log(`[PIPELINE-B-SFX] ✅ ElevenLabs SFX v3 + sfx_tool.py (${palette.name}) mixed ${readyCues.length} cue(s) -> ${targetWavPath}`);
    } else {
      console.warn('[PIPELINE-B-SFX] sfx_tool.py mix unavailable, using FFmpeg mixer:', mixRes.stderr?.slice(0, 180));
    }
  }

  // 7. Fast deterministic FFmpeg mixer (works with both wyzowl-sfx-kit CC0 WAVs and ElevenLabs MP3s)
  if (!mixedViaTool) {
    const ffMixed = await mixCuesWithFfmpeg({
      cues: readyCues,
      duration: safeDuration,
      outputPath: targetWavPath,
    });
    if (ffMixed) {
      console.log(`[PIPELINE-B-SFX] ✅ FFmpeg mixed ${readyCues.length} real SFX cue(s) (${usedWyzowlFallbackCount > 0 ? 'wyzowl-sfx-kit CC0' : 'ElevenLabs'}) -> ${targetWavPath}`);
    } else if (!elevenQuotaExhausted) {
      try {
        const nodeBeats = readyCues.map((c, idx) => ({
          eventId: c.eventId || `ov-${idx + 1}`,
          start: c.tSec,
          end: Math.min(safeDuration, c.tSec + c.durationSec),
          sfxCues: [
            {
              eventId: c.eventId || `ov-${idx + 1}`,
              prompt: c.prompt,
              category: c.category,
              anchor: c.anchor,
              hpfHz: c.hpfHz,
              durationSec: c.durationSec,
              offsetSec: 0,
            },
          ],
        }));
        await renderTimelineSoundtrackWithElevenLabs({
          duration: safeDuration,
          beats: nodeBeats,
          format: 'talkingHead',
          mode: 'talkingHead',
          topic: topic || palette.name,
          voiceEnabled: true,
          outputPath: targetWavPath,
        });
      } catch (elErr) {
        console.warn('[PIPELINE-B-SFX] Node ElevenLabs mix failed:', elErr?.message);
      }
    }
  }

  const sfxEngineTag = usedWyzowlFallbackCount === readyCues.length
    ? 'wyzowl-sfx-kit-cc0'
    : usedWyzowlFallbackCount > 0
    ? 'elevenlabs+wyzowl-sfx-kit'
    : 'elevenlabs-sfx-v3';

  const hasWav = fs.existsSync(targetWavPath) && fs.statSync(targetWavPath).size > 256;
  const cuesOut = readyCues.map((c, idx) => ({
    id: c.id,
    eventId: c.eventId || `ov-${idx + 1}`,
    sound: c.prompt,
    moment_s: c.tSec,
    role: c.category,
    anchor: c.anchor,
    palette: palette.name,
    sourceTag: c.sourceTag,
    gain_db: c.gainDb,
    reason: c.reason,
    engine: c.engine || sfxEngineTag,
  }));

  if (typeof onLog === 'function') {
    onLog('SFX_GENERATION_COMPLETED', {
      palette: palette.name,
      wavSize: hasWav ? fs.statSync(targetWavPath).size : 0,
      cueCount: cuesOut.length,
      mixedViaTool,
      engine: sfxEngineTag,
    });
  }

  return {
    success: true,
    soundEffectsUrl: hasWav ? `/api/pipeline-b/media/${runId}/sfx` : null,
    cues: hasWav ? cuesOut : [],
    cueCount: hasWav ? cuesOut.length : 0,
    wavPath: hasWav ? targetWavPath : null,
    palette: palette.name,
    duration: safeDuration,
  };
}

/**
 * Mixes clean video audio track with sfx.wav ducked under voice
 * using FFmpeg amix into the final export MP4.
 */
export function mixVideoWithSfx({ cleanPath, sfxPath, outputPath, assPath = null, duration = 60, hasAudio = true }) {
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
    const filterComplex =
      hasSfx && hasAudio
        ? `${videoFilter};[0:a]aresample=async=1:first_pts=0,aformat=sample_rates=48000:channel_layouts=stereo,asplit=2[voiceOut][voiceKey];[1:a]aresample=async=1:first_pts=0,aformat=sample_rates=48000:channel_layouts=stereo,volume=1.15[sfxBase];[sfxBase][voiceKey]sidechaincompress=threshold=0.08:ratio=2.2:attack=15:release=180[sfxDuck];[voiceOut][sfxDuck]amix=inputs=2:duration=first:dropout_transition=2:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000,alimiter=limit=0.95[aout]`
        : hasSfx
        ? `${videoFilter};[1:a]aresample=async=1:first_pts=0,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000,alimiter=limit=0.95[aout]`
        : hasAudio
        ? `${videoFilter};[0:a]aresample=async=1:first_pts=0,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000,alimiter=limit=0.95[aout]`
        : videoFilter;

    const args = [
      '-y',
      '-i', absCleanPath,
      ...(hasSfx ? ['-i', absSfxPath] : []),
      '-filter_complex', filterComplex,
      '-map', '[vout]',
      ...(hasSfx || hasAudio ? ['-map', '[aout]'] : ['-an']),
      '-fps_mode', 'cfr',
      '-r', '30',
      ...getH264VideoEncodeArgs({ preset: 'fast', crf: 18, profile: 'high' }),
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
        resolve({ success: fs.existsSync(outputPath), outputPath, mixed: false, warning: stderr.slice(-220) });
      }
    });
  });
}
