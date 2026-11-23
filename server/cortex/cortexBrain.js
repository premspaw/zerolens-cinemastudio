// ZeroLens Cortex — Unified App-Wide Self-Improving Production Brain & Training Memory
// Organizes anonymized production runs, live winning playbooks, anti-slop rules,
// and SFT / DPO JSONL training datasets by studio/pipeline folder:
//   cortex/{pipeline-c, pipeline-b, pipeline-a, ugc, studio, remix, marketing}/
//     ├── runs/<YYYY-MM>/<runId>.json
//     ├── playbook.json
//     └── datasets/{sft,dpo}.jsonl
// Persists to local disk (server/data/cortex/) + Cloudflare R2 (cortex/...) asynchronously.

import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { isR2Configured, readFromR2, writeToR2 } from '../../services/storageService.js';

export const CORTEX_PIPELINES = Object.freeze([
  'pipeline-c',
  'pipeline-b',
  'pipeline-a',
  'ugc',
  'studio',
  'remix',
  'marketing',
]);

const CORTEX_ROOT = path.resolve(process.cwd(), 'server', 'data', 'cortex');
const MAX_WINNING_PATTERNS = 30;
const MAX_ANTI_SLOP_RULES = 25;
const WINNER_SCORE_THRESHOLD = 70;
export const DPO_RETENTION_DAYS = Math.max(1, Number(process.env.CORTEX_DPO_RETENTION_DAYS || 30));

const playbookCache = new Map();
const runIndexCache = new Map(); // runId -> { pipeline, relPath, record }

export function normalizePipelineName(raw = '') {
  const value = String(raw || '').trim().toLowerCase();
  if (CORTEX_PIPELINES.includes(value)) return value;
  if (value.includes('pipeline_c') || value.includes('ai-studio') || value.includes('styles')) return 'pipeline-c';
  if (value.includes('pipeline_b') || value.includes('talking') || value.includes('auto-edit')) return 'pipeline-b';
  if (value.includes('pipeline_a') || value.includes('edits') || value.includes('motion')) return 'pipeline-a';
  if (value.includes('ugc')) return 'ugc';
  if (value.includes('remix') || value.includes('swap') || value.includes('influencer')) return 'remix';
  if (value.includes('marketing') || value.includes('ads')) return 'marketing';
  return 'studio';
}

/**
 * Scrubs PII, private signed URLs, and raw base64 payloads so shared playbooks
 * and training datasets never leak private user identity or assets.
 */
export function scrubPrivateData(value, depth = 0) {
  if (depth > 8 || value == null) return value;
  if (typeof value === 'string') {
    if (value.startsWith('data:') && value.length > 120) return '[REDACTED_DATA_URI]';
    return value
      .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[REDACTED_EMAIL]')
      .replace(/(^|[\s(])(?:\+\d{1,3}[\s.-])?(?:\(\d{3}\)[\s.-]?|\d{3}[\s.-])\d{3}[\s.-]\d{4}\b/g, '$1[REDACTED_PHONE]')
      .replace(/https?:\/\/[^\s"'<>]+?(?:X-Amz-Signature|token|sig|key)=[^\s"'<>]+/gi, '[REDACTED_SIGNED_URL]')
      .slice(0, 8000);
  }
  if (Array.isArray(value)) {
    return value.slice(0, 60).map((item) => scrubPrivateData(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (/^(?:userId|user_id|ownerUserId|email|phone|authorization|token|apiKey|secret|password)$/i.test(k)) {
        continue;
      }
      out[k] = scrubPrivateData(v, depth + 1);
    }
    return out;
  }
  return value;
}

export function computeRunQualityScore(signals = {}) {
  let score = 50;
  if (signals.validationPassedFirstTry) score += 20;
  if (signals.validationRetried) score -= 10;
  if (signals.exportCompleted) score += 10;
  if (signals.downloaded || signals.savedToGallery) score += 25;
  if (signals.liked) score += 15;
  const regenCount = Math.max(0, Number(signals.regeneratedCount) || 0);
  score -= regenCount * 15;
  if (signals.deleted || signals.aborted) score -= 25;
  return Math.max(0, Math.min(100, Math.round(score)));
}

function emptyPlaybook(pipeline) {
  return {
    version: 1,
    pipeline,
    updatedAt: new Date().toISOString(),
    stats: {
      totalRuns: 0,
      winners: 0,
      downloads: 0,
      regenerations: 0,
      sftExamples: 0,
      dpoPairs: 0,
      avgScore: 0,
    },
    winningPatterns: [],
    antiSlopRules: [],
  };
}

function pipelineDir(pipeline) {
  return path.join(CORTEX_ROOT, pipeline);
}

async function ensureDir(dirPath) {
  await fs.promises.mkdir(dirPath, { recursive: true });
}

async function syncTextToR2(r2Key, content, contentType = 'application/json') {
  if (!isR2Configured()) return;
  try {
    await writeToR2(r2Key, content, contentType);
  } catch (err) {
    console.warn(`[CORTEX] R2 sync skipped for ${r2Key}:`, err?.message || err);
  }
}

export async function loadCortexPlaybook(rawPipeline) {
  const pipeline = normalizePipelineName(rawPipeline);
  if (playbookCache.has(pipeline)) {
    return playbookCache.get(pipeline);
  }
  const localFile = path.join(pipelineDir(pipeline), 'playbook.json');
  try {
    if (fs.existsSync(localFile)) {
      const parsed = JSON.parse(await fs.promises.readFile(localFile, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        playbookCache.set(pipeline, parsed);
        return parsed;
      }
    }
  } catch (err) {
    console.warn(`[CORTEX] Could not read local playbook for ${pipeline}:`, err?.message || err);
  }

  if (isR2Configured()) {
    try {
      const r2Raw = await readFromR2(`cortex/${pipeline}/playbook.json`);
      if (r2Raw) {
        const parsed = typeof r2Raw === 'string' ? JSON.parse(r2Raw) : r2Raw;
        if (parsed && typeof parsed === 'object') {
          playbookCache.set(pipeline, parsed);
          await ensureDir(pipelineDir(pipeline));
          await fs.promises.writeFile(localFile, JSON.stringify(parsed, null, 2), 'utf8').catch(() => {});
          return parsed;
        }
      }
    } catch {
      // No remote playbook yet; start fresh.
    }
  }

  const fresh = emptyPlaybook(pipeline);
  playbookCache.set(pipeline, fresh);
  return fresh;
}

async function saveCortexPlaybook(pipeline, playbook) {
  playbook.updatedAt = new Date().toISOString();
  playbookCache.set(pipeline, playbook);
  const dir = pipelineDir(pipeline);
  await ensureDir(dir);
  const serialized = JSON.stringify(playbook, null, 2);
  await fs.promises.writeFile(path.join(dir, 'playbook.json'), serialized, 'utf8');
  void syncTextToR2(`cortex/${pipeline}/playbook.json`, serialized, 'application/json');
}

async function appendJsonlDataset(pipeline, kind, entry) {
  const dir = path.join(pipelineDir(pipeline), 'datasets');
  await ensureDir(dir);
  const filePath = path.join(dir, `${kind}.jsonl`);
  const line = `${JSON.stringify(scrubPrivateData(entry))}\n`;
  await fs.promises.appendFile(filePath, line, 'utf8');
  // Sync full dataset snapshot to R2 asynchronously when small enough (< 25 MB)
  try {
    const stat = await fs.promises.stat(filePath);
    if (stat.size <= 25 * 1024 * 1024 && isR2Configured()) {
      const fullContent = await fs.promises.readFile(filePath, 'utf8');
      void syncTextToR2(`cortex/${pipeline}/datasets/${kind}.jsonl`, fullContent, 'application/x-ndjson');
    }
  } catch {
    // Ignore R2 sync failures
  }
}

function distillCraftPattern(record) {
  const craft = record.craft || {};
  return {
    runId: record.runId,
    score: record.score,
    templateId: record.templateId || 'default',
    language: record.language || 'en',
    durationSec: Number(record.durationSec) || 15,
    contentSource: record.contentSource || 'brief',
    styleSource: record.styleSource || 'preset',
    audioRole: record.audioRole || 'none',
    modelUsed: record.modelUsed || '',
    summary: String(craft.summary || record.summary || '').slice(0, 320),
    styleBible: craft.styleBible || null,
    audioBible: craft.audioBible || null,
    beatPacing: Array.isArray(craft.beatPacing) ? craft.beatPacing.slice(0, 20) : [],
    cameraNotes: Array.isArray(craft.cameraNotes) ? craft.cameraNotes.slice(0, 8) : [],
    editStats: craft.editStats || null,
    updatedAt: new Date().toISOString(),
  };
}

function addAntiSlopRule(playbook, rawReason, context = {}) {
  const cleanReason = String(rawReason || '').replace(/\s+/g, ' ').trim().slice(0, 240);
  if (!cleanReason || cleanReason.length < 6) return;
  const key = cleanReason.toLowerCase().slice(0, 80);
  const existing = playbook.antiSlopRules.find((r) => r.key === key);
  if (existing) {
    existing.count += 1;
    existing.lastSeenAt = new Date().toISOString();
  } else {
    playbook.antiSlopRules.push({
      key,
      rule: cleanReason,
      templateId: context.templateId || 'all',
      count: 1,
      lastSeenAt: new Date().toISOString(),
    });
  }
  playbook.antiSlopRules.sort((a, b) => b.count - a.count);
  if (playbook.antiSlopRules.length > MAX_ANTI_SLOP_RULES) {
    playbook.antiSlopRules = playbook.antiSlopRules.slice(0, MAX_ANTI_SLOP_RULES);
  }
}

function promoteWinnerIfQualified(playbook, record) {
  if (record.score < WINNER_SCORE_THRESHOLD) return false;
  const pattern = distillCraftPattern(record);
  const idx = playbook.winningPatterns.findIndex((p) => p.runId === record.runId);
  if (idx >= 0) {
    playbook.winningPatterns[idx] = pattern;
  } else {
    playbook.winningPatterns.push(pattern);
    playbook.stats.winners += 1;
  }
  playbook.winningPatterns.sort((a, b) => b.score - a.score);
  if (playbook.winningPatterns.length > MAX_WINNING_PATTERNS) {
    playbook.winningPatterns = playbook.winningPatterns.slice(0, MAX_WINNING_PATTERNS);
  }
  return true;
}

/**
 * Records a completed production run (any pipeline) into its folder:
 *   cortex/<pipeline>/runs/<YYYY-MM>/<runId>.json
 * Updates playbook stats, promotes winners, and appends SFT training data when qualified.
 */
export async function recordCortexRun({
  pipeline: rawPipeline,
  runId = `cx-${Date.now()}-${randomUUID().slice(0, 8)}`,
  templateId = 'default',
  language = 'en',
  durationSec = 15,
  contentSource = 'brief',
  styleSource = 'preset',
  audioRole = 'none',
  modelUsed = '',
  inputSummary = '',
  outputSnapshot = null,
  craft = {},
  signals = {},
  antiSlopIssues = [],
} = {}) {
  const pipeline = normalizePipelineName(rawPipeline);
  const month = new Date().toISOString().slice(0, 7);
  const safeRunId = String(runId || `cx-${Date.now()}`).replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);

  const normalizedSignals = {
    validationPassedFirstTry: Boolean(signals.validationPassedFirstTry),
    validationRetried: Boolean(signals.validationRetried),
    exportCompleted: Boolean(signals.exportCompleted),
    downloaded: Boolean(signals.downloaded),
    savedToGallery: Boolean(signals.savedToGallery),
    liked: Boolean(signals.liked),
    regeneratedCount: Math.max(0, Number(signals.regeneratedCount) || 0),
    deleted: Boolean(signals.deleted),
    aborted: Boolean(signals.aborted),
  };
  const score = computeRunQualityScore(normalizedSignals);

  const record = scrubPrivateData({
    runId: safeRunId,
    pipeline,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    templateId,
    language,
    durationSec: Number(durationSec) || 0,
    contentSource,
    styleSource,
    audioRole,
    modelUsed,
    inputSummary: String(inputSummary || '').slice(0, 1200),
    craft,
    outputSnapshot,
    signals: normalizedSignals,
    score,
    sftExported: false,
  });

  const relPath = path.join('runs', month, `${safeRunId}.json`);
  const fullPath = path.join(pipelineDir(pipeline), relPath);
  await ensureDir(path.dirname(fullPath));
  const serialized = JSON.stringify(record, null, 2);
  await fs.promises.writeFile(fullPath, serialized, 'utf8');
  void syncTextToR2(`cortex/${pipeline}/runs/${month}/${safeRunId}.json`, serialized, 'application/json');

  runIndexCache.set(safeRunId, { pipeline, relPath, record });
  if (runIndexCache.size > 500) {
    const oldestKey = runIndexCache.keys().next().value;
    if (oldestKey) runIndexCache.delete(oldestKey);
  }

  const playbook = await loadCortexPlaybook(pipeline);
  const prevTotal = playbook.stats.totalRuns;
  playbook.stats.totalRuns = prevTotal + 1;
  playbook.stats.avgScore = +(((playbook.stats.avgScore * prevTotal) + score) / playbook.stats.totalRuns).toFixed(2);
  if (normalizedSignals.downloaded || normalizedSignals.savedToGallery) playbook.stats.downloads += 1;
  if (normalizedSignals.regeneratedCount > 0) playbook.stats.regenerations += normalizedSignals.regeneratedCount;

  for (const issue of Array.isArray(antiSlopIssues) ? antiSlopIssues : []) {
    addAntiSlopRule(playbook, issue, { templateId });
  }

  const promoted = promoteWinnerIfQualified(playbook, record);
  if (promoted && record.outputSnapshot && !record.sftExported) {
    record.sftExported = true;
    await appendJsonlDataset(pipeline, 'sft', {
      runId: record.runId,
      pipeline,
      score: record.score,
      metadata: { templateId, language, durationSec, contentSource, styleSource, audioRole, modelUsed },
      messages: [
        { role: 'system', content: `ZeroLens ${pipeline} production director (template=${templateId}, lang=${language}, duration=${durationSec}s)` },
        { role: 'user', content: record.inputSummary || `${templateId} ${durationSec}s production` },
        { role: 'assistant', content: typeof record.outputSnapshot === 'string' ? record.outputSnapshot : JSON.stringify(record.outputSnapshot) },
      ],
    });
    playbook.stats.sftExamples += 1;
  }

  await saveCortexPlaybook(pipeline, playbook);
  return { runId: safeRunId, pipeline, score, promoted };
}

/**
 * Records a DPO preference pair (rejected draft vs. chosen repaired/winning output)
 * for future model fine-tuning and live anti-slop learning.
 */
export async function recordCortexPreferencePair({
  pipeline: rawPipeline,
  runId = '',
  templateId = 'default',
  prompt = '',
  rejected = null,
  chosen = null,
  reason = '',
  contentSource = 'brief',
  isUserUpload = false,
  userOptedInTraining = false,
  retentionDays = DPO_RETENTION_DAYS,
} = {}) {
  const pipeline = normalizePipelineName(rawPipeline);
  if (!rejected || !chosen) return null;

  // Exclude user-uploaded scripts/audio/assets from DPO training datasets by default unless explicitly opted in
  const containsUserUpload = Boolean(isUserUpload) || contentSource === 'script' || contentSource === 'audio';
  const allowUploadTraining = Boolean(userOptedInTraining) || process.env.CORTEX_ALLOW_UPLOAD_TRAINING === 'true';
  if (containsUserUpload && !allowUploadTraining) {
    // Still capture anonymized anti-slop rule in playbook without storing the user's uploaded script/audio
    const playbook = await loadCortexPlaybook(pipeline);
    if (reason) addAntiSlopRule(playbook, reason, { templateId });
    await saveCortexPlaybook(pipeline, playbook);
    return { pipeline, recorded: false, excludedReason: 'user_upload_opt_out' };
  }

  const now = Date.now();
  const expiresAt = new Date(now + Math.max(1, Number(retentionDays) || DPO_RETENTION_DAYS) * 86_400_000).toISOString();

  // Prune expired DPO entries before appending
  const dpoFile = path.join(pipelineDir(pipeline), 'datasets', 'dpo.jsonl');
  try {
    if (fs.existsSync(dpoFile)) {
      const lines = (await fs.promises.readFile(dpoFile, 'utf8')).split(/\r?\n/).filter(Boolean);
      const retained = lines.filter((line) => {
        try {
          const parsed = JSON.parse(line);
          return !parsed.expiresAt || Date.parse(parsed.expiresAt) > now;
        } catch {
          return false;
        }
      });
      if (retained.length !== lines.length) {
        await fs.promises.writeFile(dpoFile, retained.length ? `${retained.join('\n')}\n` : '', 'utf8');
      }
    }
  } catch {
    // Ignore pruning read errors
  }

  await appendJsonlDataset(pipeline, 'dpo', {
    runId: String(runId || `dpo-${Date.now()}`).slice(0, 80),
    pipeline,
    templateId,
    createdAt: new Date(now).toISOString(),
    expiresAt,
    prompt: String(prompt || '').slice(0, 2000),
    rejected: typeof rejected === 'string' ? rejected.slice(0, 12000) : rejected,
    chosen: typeof chosen === 'string' ? chosen.slice(0, 12000) : chosen,
    reason: String(reason || '').slice(0, 400),
  });

  const playbook = await loadCortexPlaybook(pipeline);
  playbook.stats.dpoPairs += 1;
  if (reason) addAntiSlopRule(playbook, reason, { templateId });
  await saveCortexPlaybook(pipeline, playbook);
  return { pipeline, recorded: true, expiresAt };
}

/**
 * Records a real-time user outcome signal on an existing run (e.g. downloaded,
 * saved_to_gallery, regenerated, deleted, liked) from any frontend page.
 */
export async function recordCortexSignal({
  pipeline: rawPipeline,
  runId = '',
  signal = '',
  templateId = 'default',
  reason = '',
  metadata = {},
} = {}) {
  const pipeline = normalizePipelineName(rawPipeline);
  const sig = String(signal || '').trim().toLowerCase();
  const safeRunId = String(runId || '').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);

  const cached = safeRunId ? runIndexCache.get(safeRunId) : null;
  const playbook = await loadCortexPlaybook(pipeline);

  if (cached && cached.pipeline === pipeline) {
    const rec = cached.record;
    if (sig === 'downloaded') {
      rec.signals.downloaded = true;
      playbook.stats.downloads += 1;
    } else if (sig === 'saved_to_gallery') {
      rec.signals.savedToGallery = true;
      playbook.stats.downloads += 1;
    } else if (sig === 'liked') {
      rec.signals.liked = true;
    } else if (sig === 'regenerated') {
      rec.signals.regeneratedCount = (rec.signals.regeneratedCount || 0) + 1;
      playbook.stats.regenerations += 1;
      if (reason) addAntiSlopRule(playbook, reason, { templateId: rec.templateId || templateId });
    } else if (sig === 'deleted' || sig === 'aborted') {
      rec.signals.deleted = true;
      if (reason) addAntiSlopRule(playbook, reason, { templateId: rec.templateId || templateId });
    }
    rec.score = computeRunQualityScore(rec.signals);
    rec.updatedAt = new Date().toISOString();

    const fullPath = path.join(pipelineDir(pipeline), cached.relPath);
    const serialized = JSON.stringify(rec, null, 2);
    await ensureDir(path.dirname(fullPath));
    await fs.promises.writeFile(fullPath, serialized, 'utf8').catch(() => {});
    void syncTextToR2(`cortex/${pipeline}/${cached.relPath.replace(/\\/g, '/')}`, serialized, 'application/json');

    const promoted = promoteWinnerIfQualified(playbook, rec);
    if (promoted && rec.outputSnapshot && !rec.sftExported) {
      rec.sftExported = true;
      await appendJsonlDataset(pipeline, 'sft', {
        runId: rec.runId,
        pipeline,
        score: rec.score,
        metadata: { templateId: rec.templateId, language: rec.language, durationSec: rec.durationSec },
        messages: [
          { role: 'system', content: `ZeroLens ${pipeline} production director` },
          { role: 'user', content: rec.inputSummary || `${rec.templateId} production` },
          { role: 'assistant', content: typeof rec.outputSnapshot === 'string' ? rec.outputSnapshot : JSON.stringify(rec.outputSnapshot) },
        ],
      });
      playbook.stats.sftExamples += 1;
    }
    await saveCortexPlaybook(pipeline, playbook);
    return { ok: true, pipeline, runId: safeRunId, score: rec.score };
  }

  // No cached run found (e.g. after server restart or from a page without a prior runId):
  // still capture the signal cleanly into playbook stats & anti-slop rules!
  if (sig === 'downloaded' || sig === 'saved_to_gallery') {
    playbook.stats.downloads += 1;
  } else if (sig === 'regenerated') {
    playbook.stats.regenerations += 1;
    if (reason) addAntiSlopRule(playbook, reason, { templateId });
  } else if (sig === 'deleted' || sig === 'aborted') {
    if (reason) addAntiSlopRule(playbook, reason, { templateId });
  }
  await saveCortexPlaybook(pipeline, playbook);
  return { ok: true, pipeline, runId: safeRunId || null, signal: sig, metadata: scrubPrivateData(metadata) };
}

/**
 * Live Read Loop (<5ms): retrieves the top 2-3 winning craft patterns and top 5
 * anti-slop avoidance rules for a pipeline to inject into the active LLM brain.
 */
export async function getCortexGuidance({
  pipeline: rawPipeline,
  templateId = '',
  language = '',
  durationSec = 0,
  maxPatterns = 2,
  maxRules = 5,
} = {}) {
  const pipeline = normalizePipelineName(rawPipeline);
  const playbook = await loadCortexPlaybook(pipeline);

  const scoredPatterns = (playbook.winningPatterns || [])
    .map((p) => {
      let relevance = Number(p.score) || 0;
      if (templateId && p.templateId === templateId) relevance += 25;
      if (language && String(p.language || '').toLowerCase() === String(language).toLowerCase()) relevance += 15;
      if (durationSec && p.durationSec && Math.abs(p.durationSec - durationSec) <= 8) relevance += 10;
      return { pattern: p, relevance };
    })
    .sort((a, b) => b.relevance - a.relevance)
    .slice(0, maxPatterns)
    .map((x) => x.pattern);

  const rules = (playbook.antiSlopRules || [])
    .filter((r) => !templateId || r.templateId === 'all' || r.templateId === templateId)
    .slice(0, maxRules);

  if (!scoredPatterns.length && !rules.length) {
    return { text: '', patternsCount: 0, rulesCount: 0 };
  }

  const lines = [`[ZEROLENS CORTEX — LEARNED PRODUCTION MEMORY (${pipeline})]`];
  if (scoredPatterns.length) {
    lines.push('PROVEN HIGH-SCORING PATTERNS (adapt craft, never copy private specifics):');
    scoredPatterns.forEach((p, i) => {
      const styleNote = p.styleBible?.look ? `Look: ${p.styleBible.look}; Lens: ${p.styleBible.lensRange || ''}; Lighting: ${p.styleBible.lighting || ''}` : '';
      const paceNote = p.beatPacing?.length ? `Beat pacing: [${p.beatPacing.join('s, ')}s]` : '';
      lines.push(`- Pattern ${i + 1} (score ${p.score}, ${p.templateId}, ${p.durationSec}s): ${[p.summary, styleNote, paceNote].filter(Boolean).join(' | ')}`);
    });
  }
  if (rules.length) {
    lines.push('ANTI-SLOP AVOIDANCE RULES (learned from past user fixes & validation retries):');
    rules.forEach((r) => {
      lines.push(`- Avoid: ${r.rule} (seen ${r.count}x)`);
    });
  }

  return {
    text: lines.join('\n'),
    patternsCount: scoredPatterns.length,
    rulesCount: rules.length,
  };
}

export async function getAllCortexStats() {
  const summary = {};
  for (const pipeline of CORTEX_PIPELINES) {
    const pb = await loadCortexPlaybook(pipeline);
    summary[pipeline] = {
      ...pb.stats,
      winningPatternsCount: pb.winningPatterns.length,
      antiSlopRulesCount: pb.antiSlopRules.length,
      updatedAt: pb.updatedAt,
    };
  }
  return summary;
}

export async function readCortexDataset(rawPipeline, kind = 'sft') {
  const pipeline = normalizePipelineName(rawPipeline);
  const safeKind = kind === 'dpo' ? 'dpo' : 'sft';
  const filePath = path.join(pipelineDir(pipeline), 'datasets', `${safeKind}.jsonl`);
  if (fs.existsSync(filePath)) {
    return fs.promises.readFile(filePath, 'utf8');
  }
  if (isR2Configured()) {
    try {
      const remote = await readFromR2(`cortex/${pipeline}/datasets/${safeKind}.jsonl`);
      if (typeof remote === 'string') return remote;
    } catch {
      // No remote dataset yet
    }
  }
  return '';
}
