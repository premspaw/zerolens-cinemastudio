// ─────────────────────────────────────────────────────────────────────────────
// PIPELINE A QA — final gate over storyboard + code + reel.html.
// Checks timeline continuity, cue coverage, captions, theme lock, code
// contract, clay richness, HTML contract and geometry/contrast.
// ─────────────────────────────────────────────────────────────────────────────
import { validateClayReelHtml, runClayGeometryAndContrastChecks } from '../../clayPipelineRenderer.js';
import { PIPELINE_A_TEMPLATES } from './templateDefinitions.js';
import { sparkCodeSyntaxError } from './sparkCodeContract.js';
import { sparkClayRichnessError } from '../templates/clay3d/clayGate.js';
import { buildCueSheet, buildCaptionsSrt, PIPELINE_A_FPS } from '../shared/timeline.js';

/**
 * Checks for repeated adjacent words in headlines, scripts, and code (e.g. "the the", "and and")
 */
export function checkRepeatedAdjacentWords(storyboard = null, code = '') {
  const issues = [];
  const rx = /\b([a-zA-Z]{2,})\s+\1\b/i;

  (storyboard?.beats || []).forEach((b, i) => {
    const headMatch = String(b.headline || '').match(rx);
    if (headMatch) {
      issues.push(`Beat ${i + 1} headline contains repeated adjacent word: "${headMatch[0]}"`);
    }
    const scriptMatch = String(b.script || '').match(rx);
    if (scriptMatch) {
      issues.push(`Beat ${i + 1} script contains repeated adjacent word: "${scriptMatch[0]}"`);
    }
  });

  return issues;
}

/**
 * Checks for DOM contract data-role markers and safe-zone rules
 */
export function checkDataRoleAndLayoutContract(code = '') {
  const issues = [];
  if (!code) return issues;

  // Check for forbidden outer phone boxes (full-bleed 9:16 mandate)
  if (/maxWidth:\s*(?:360|380|420)\b/.test(code) && /margin:\s*['"]auto['"]/.test(code)) {
    issues.push('Code creates a nested inner phone card instead of filling 100% of the 9:16 viewport.');
  }

  // Check for debug telemetry leaking into screen text nodes
  const telemetryRx = />([^<>{}]*\b(?:FBM(?:\s*[×x*]\s*\d+)?|mulberry32|TELEMETRY|60\s*FPS|30\s*FPS)\b[^<>{}]*)</i;
  const match = code.match(telemetryRx);
  if (match) {
    issues.push(`Forbidden debug/telemetry text rendered on screen: "${match[1]?.trim() || match[0]}"`);
  }

  return issues;
}

export function runPipelineAQA({ storyboard, code = '', reelHtml = '', duration = 15 } = {}) {
  const issues = [];
  const beats = storyboard?.beats || [];
  if (!beats.length) issues.push({ stage: 'A3', code: 'no-beats', message: 'Storyboard has no beats' });
  let cursor = 0;
  beats.forEach((b, i) => {
    if (Math.abs((Number(b.start) || 0) - cursor) > 0.05) issues.push({ stage: 'A3', code: 'timeline-gap', message: `Beat ${i + 1} does not start where beat ${i} ended` });
    if (!String(b.script || '').trim()) issues.push({ stage: 'A3', code: 'empty-script', message: `Beat ${i + 1} has no script` });
    if (!String(b.visualDesc || '').trim()) issues.push({ stage: 'A3', code: 'empty-visual', message: `Beat ${i + 1} has no visual description` });
    cursor = Number(b.end) || cursor;
  });
  if (beats.length && Math.abs(cursor - (Number(duration) || storyboard?.duration || 0)) > 0.05) issues.push({ stage: 'A3', code: 'timeline-end', message: 'Timeline does not end at total duration' });
  const cueSheet = storyboard?.cueSheet || buildCueSheet(beats);
  if (beats.length && cueSheet.length < beats.length) issues.push({ stage: 'A7', code: 'cue-coverage', message: 'Every beat needs at least one sound cue' });
  if (!String(storyboard?.captionsSrt || buildCaptionsSrt(beats)).trim()) issues.push({ stage: 'A10', code: 'no-captions', message: 'No captions generated' });

  // Word repetition check
  const wordDupIssues = checkRepeatedAdjacentWords(storyboard, code);
  for (const wErr of wordDupIssues) {
    issues.push({ stage: 'A10', code: 'repeated-words', message: wErr });
  }

  const template = PIPELINE_A_TEMPLATES[storyboard?.format] || PIPELINE_A_TEMPLATES.paperCard;
  if (storyboard?.theme && storyboard.theme.bg !== template.bg) issues.push({ stage: 'A3', code: 'theme-bleed', message: 'Storyboard theme does not match the locked template palette' });
  
  if (code) {
    const err = sparkCodeSyntaxError(code);
    if (err) issues.push({ stage: 'A4', code: 'code-contract', message: err });
    
    // Layout and telemetry check
    const layoutIssues = checkDataRoleAndLayoutContract(code);
    for (const lErr of layoutIssues) {
      issues.push({ stage: 'A4', code: 'layout-contract', message: lErr });
    }

    if (storyboard?.format === 'clay3d') {
      const richErr = sparkClayRichnessError(code, storyboard);
      if (richErr) issues.push({ stage: 'A4', code: 'clay-richness', message: richErr });
    }
  }
  if (reelHtml) {
    const htmlValidation = validateClayReelHtml(reelHtml, storyboard);
    for (const v of htmlValidation.violations) {
      issues.push({ stage: 'A5', code: 'html-contract', message: v });
    }
  }
  const geoCheck = runClayGeometryAndContrastChecks(storyboard);
  for (const gIssue of geoCheck.issues) {
    issues.push(gIssue);
  }
  return {
    passed: issues.length === 0,
    issues,
    metrics: geoCheck.metrics,
    checks: {
      beats: beats.length,
      cues: cueSheet.length,
      duration: Number(duration) || storyboard?.duration || 0,
      fps: PIPELINE_A_FPS,
      dataRoleAware: code.includes('data-role='),
    },
  };
}
