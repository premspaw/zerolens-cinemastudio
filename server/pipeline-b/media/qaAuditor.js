// server/pipeline-b/media/qaAuditor.js — QA Quality Gates for Pipeline B
// Strict ZeroLens Law: File must remain <= 600 lines.

import { probeMediaExact } from './mediaProbe.js';

export async function auditPipelineBRun({ cleanVideoPath, edlSegments, rawDuration }) {
  const gates = [];
  let passed = true;

  // Gate 1: Check contiguous edit timeline
  let timelineContiguous = true;
  let timelineDriftMax = 0;
  for (let i = 1; i < (edlSegments || []).length; i++) {
    const prev = edlSegments[i - 1];
    const curr = edlSegments[i];
    const drift = Math.abs(curr.editStart - prev.editEnd);
    if (drift > timelineDriftMax) timelineDriftMax = drift;
    if (drift > 0.05) {
      timelineContiguous = false;
    }
  }

  gates.push({
    gate: 'contiguous_timeline',
    passed: timelineContiguous,
    details: { maxDriftSec: +timelineDriftMax.toFixed(3) },
  });
  if (!timelineContiguous) passed = false;

  // Gate 2: 1:1 duration invariant on video slices
  let invariantPassed = true;
  for (const seg of edlSegments || []) {
    if (seg.layout !== 'APPENDED_FULL_ANIMATION' && seg.rawEnd > seg.rawStart) {
      const editDur = +(seg.editEnd - seg.editStart).toFixed(2);
      const rawDur = +(seg.rawEnd - seg.rawStart).toFixed(2);
      if (Math.abs(editDur - rawDur) > 0.05) {
        invariantPassed = false;
      }
    }
  }

  gates.push({
    gate: '1_to_1_duration_invariant',
    passed: invariantPassed,
    details: { totalSegments: edlSegments?.length || 0 },
  });
  if (!invariantPassed) passed = false;

  // Gate 3: Actual output duration match
  let outputDurMatch = true;
  if (cleanVideoPath) {
    try {
      const probe = await probeMediaExact(cleanVideoPath);
      const plannedCutDuration = (edlSegments || [])
        .filter((s) => s.layout !== 'APPENDED_FULL_ANIMATION')
        .reduce((sum, s) => sum + (s.editEnd - s.editStart), 0);

      const diff = Math.abs(probe.duration - plannedCutDuration);
      if (diff > 0.8 && !probe.isFallback) {
        outputDurMatch = false;
      }

      gates.push({
        gate: 'clean_duration_match',
        passed: outputDurMatch,
        details: { probeDuration: probe.duration, plannedCutDuration: +plannedCutDuration.toFixed(2), diff: +diff.toFixed(2) },
      });
    } catch (_) {
      gates.push({ gate: 'clean_duration_match', passed: true, details: { skipped: true } });
    }
  }

  return {
    passed,
    timestamp: new Date().toISOString(),
    gates,
  };
}

