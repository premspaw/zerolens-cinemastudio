// server/prism-agent/audioSeamCritic.js — Acoustic Silence & Splice-Seam Critic using FFmpeg
// Verifies cut boundaries so consonants/syllables aren't clipped mid-speech.

import { spawn } from 'child_process';

function runFfmpegStderr(args, timeoutMs = 30000) {
  return new Promise((resolve) => {
    const child = spawn('ffmpeg', args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let stderr = '';
    const timer = setTimeout(() => { try { child.kill('SIGKILL'); } catch {} resolve({ code: -1, stderr }); }, timeoutMs);
    child.stderr.on('data', (d) => { stderr += d.toString(); });
    child.on('error', () => { clearTimeout(timer); resolve({ code: -1, stderr }); });
    child.on('close', (code) => { clearTimeout(timer); resolve({ code: code ?? -1, stderr }); });
  });
}

/**
 * Detects real acoustic silence windows (in seconds) using FFmpeg `silencedetect`.
 * Returns [{ start, end, duration }].
 */
export async function detectAcousticSilences(mediaPath, { noiseDb = -34, minSilenceSec = 0.20, totalDuration = 0 } = {}) {
  const { code, stderr } = await runFfmpegStderr([
    '-hide_banner', '-i', mediaPath, '-vn',
    '-af', `silencedetect=noise=${noiseDb}dB:d=${minSilenceSec}`,
    '-f', 'null', '-',
  ]);
  if (code !== 0 && !stderr.includes('silence_')) return [];

  const silences = [];
  let curStart = null;
  for (const line of stderr.split(/\r?\n/)) {
    const sMatch = line.match(/silence_start:\s*([0-9.]+)/);
    if (sMatch) {
      curStart = parseFloat(sMatch[1]);
      continue;
    }
    const eMatch = line.match(/silence_end:\s*([0-9.]+)\s*\|\s*silence_duration:\s*([0-9.]+)/);
    if (eMatch) {
      const end = parseFloat(eMatch[1]);
      const duration = parseFloat(eMatch[2]);
      const start = curStart !== null ? curStart : Math.max(0, end - duration);
      silences.push({ start: +start.toFixed(3), end: +end.toFixed(3), duration: +duration.toFixed(3) });
      curStart = null;
    }
  }
  if (curStart !== null && totalDuration > curStart + minSilenceSec) {
    silences.push({ start: +curStart.toFixed(3), end: +totalDuration.toFixed(3), duration: +(totalDuration - curStart).toFixed(3) });
  }
  return silences;
}

async function measureWindowDb(mediaPath, startSec, durationSec = 0.045) {
  const safeStart = Math.max(0, Number(startSec) || 0);
  const safeDur = Math.max(0.02, Number(durationSec) || 0.045);
  const { stderr } = await runFfmpegStderr([
    '-hide_banner', '-ss', safeStart.toFixed(3), '-t', safeDur.toFixed(3),
    '-i', mediaPath, '-vn', '-af', 'volumedetect', '-f', 'null', '-',
  ], 15000);
  const meanMatch = stderr.match(/mean_volume:\s*(-?[0-9.]+)\s*dB/);
  const maxMatch = stderr.match(/max_volume:\s*(-?[0-9.]+)\s*dB/);
  return {
    meanDb: meanMatch ? parseFloat(meanMatch[1]) : -91,
    maxDb: maxMatch ? parseFloat(maxMatch[1]) : -91,
  };
}

/**
 * Inspects a tiny window just before each segment start & just after each segment end
 * on the raw media to detect clipped speech consonants/tails.
 */
export async function auditCutSeams(rawMediaPath, edlSegments = [], {
  rawDuration = 30,
  hotMeanDb = -26,
  hotMaxDb = -16,
  probeWindowSec = 0.045,
} = {}) {
  const issues = [];
  const checkable = edlSegments.filter((s) => s.layout !== 'APPENDED_FULL_ANIMATION' && s.rawEnd > s.rawStart);

  for (let i = 0; i < checkable.length; i++) {
    const seg = checkable[i];
    // Check immediately before rawStart (if we trimmed leading speech)
    if (seg.rawStart > 0.06) {
      const beforeStart = Math.max(0, seg.rawStart - probeWindowSec);
      const { meanDb, maxDb } = await measureWindowDb(rawMediaPath, beforeStart, probeWindowSec);
      if (meanDb > hotMeanDb || maxDb > hotMaxDb) {
        issues.push({ segIdx: seg.idx ?? i, edge: 'start', rawTime: seg.rawStart, meanDb, maxDb, padSec: 0.05 });
      }
    }
    // Check immediately after rawEnd (if we trimmed a word tail)
    if (seg.rawEnd < rawDuration - 0.06) {
      const { meanDb, maxDb } = await measureWindowDb(rawMediaPath, seg.rawEnd, probeWindowSec);
      if (meanDb > hotMeanDb || maxDb > hotMaxDb) {
        issues.push({ segIdx: seg.idx ?? i, edge: 'end', rawTime: seg.rawEnd, meanDb, maxDb, padSec: 0.055 });
      }
    }
  }
  return issues;
}

/**
 * Repairs flagged cut seams by expanding `rawStart` / `rawEnd` cleanly without overlapping
 * neighbors, then rebuilds contiguous `editStart`..`editEnd` timestamps.
 */
export function repairClippedBoundaries(edlSegments = [], seamIssues = [], rawDuration = 30) {
  if (!seamIssues.length || !edlSegments.length) return edlSegments;
  const issueMap = new Map();
  for (const iss of seamIssues) {
    if (!issueMap.has(iss.segIdx)) issueMap.set(iss.segIdx, {});
    issueMap.get(iss.segIdx)[iss.edge] = iss.padSec || 0.05;
  }

  const next = edlSegments.map((s) => ({ ...s }));
  for (let i = 0; i < next.length; i++) {
    const seg = next[i];
    if (seg.layout === 'APPENDED_FULL_ANIMATION') continue;
    const adj = issueMap.get(seg.idx ?? i);
    if (!adj) continue;
    const prevEnd = i > 0 ? next[i - 1].rawEnd : 0;
    const nextStart = i + 1 < next.length && next[i + 1].layout !== 'APPENDED_FULL_ANIMATION'
      ? next[i + 1].rawStart
      : rawDuration;

    if (adj.start) seg.rawStart = +Math.max(prevEnd, seg.rawStart - adj.start).toFixed(3);
    if (adj.end) seg.rawEnd = +Math.min(nextStart, seg.rawEnd + adj.end).toFixed(3);
  }

  let cursor = 0;
  return next.map((seg, idx) => {
    const dur = seg.layout === 'APPENDED_FULL_ANIMATION'
      ? Math.max(0.5, Number(seg.editEnd) - Number(seg.editStart) || 4.0)
      : Math.max(0.1, +(seg.rawEnd - seg.rawStart).toFixed(3));
    const out = { ...seg, idx, editStart: +cursor.toFixed(3), editEnd: +(cursor + dur).toFixed(3) };
    cursor += dur;
    return out;
  });
}

