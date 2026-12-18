// server/routes/edits/subrouters/editTableCutoutAndRemake.js
// Behind-Speaker Cutout (`hyperframes remove-background`), Remake Any Video Style
// (`hyperframes measure` + LLM), and Pre-Built Motion Blocks Catalog for Edit Table.
// Strict ZeroLens Law: File must remain <= 600 lines.

import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { startEditTableAsyncJob } from './editTableJobs.js';
import { ensureLocalRawVideoFromR2, sanitizeRunId, sanitizeUserId, writeEditTableRunState } from './editTableR2Store.js';
import { callEditorModel, editorModelError } from './editTableModel.js';
import { extractJsonObject } from '../shared/llmParsers.js';
import { generateBeatMatchedHtmlOverlays } from './editTableHtmlOverlays.js';
import { decomposeVideoFile } from '../../../services/reaVideoService.js';

const execFileAsync = promisify(execFile);
const LOCAL_HF_BIN = path.resolve(process.cwd(), 'node_modules', 'hyperframes', 'bin', 'hyperframes.mjs');
const CATALOG_SUMMARY_PATH = path.resolve(process.cwd(), 'server', 'skills', 'hyperframes-editing', 'catalog-summary.json');

function runHyperframesCli(subArgs = [], { timeoutMs = 180000 } = {}) {
  const bin = fs.existsSync(LOCAL_HF_BIN) ? process.execPath : (process.platform === 'win32' ? 'npx.cmd' : 'npx');
  const args = fs.existsSync(LOCAL_HF_BIN) ? [LOCAL_HF_BIN, ...subArgs] : ['--no-install', 'hyperframes', ...subArgs];
  const shell = !fs.existsSync(LOCAL_HF_BIN) && process.platform === 'win32';
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, shell });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      try { child.kill('SIGKILL'); } catch {}
      reject(new Error(`Media processing timed out after ${Math.round(timeoutMs / 1000)}s`));
    }, timeoutMs);
    child.stdout.on('data', (d) => { stdout += d.toString(); });
    child.stderr.on('data', (d) => { stderr += d.toString(); });
    child.on('error', (err) => { clearTimeout(timer); reject(err); });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0) resolve({ stdout, stderr });
      else reject(new Error((stderr || stdout || `Exited with code ${code}`).slice(-400)));
    });
  });
}

async function measureReferenceVideo(videoPath) {
  const probe = {};
  const runJson = async (subCmd) => {
    try {
      const bin = fs.existsSync(LOCAL_HF_BIN) ? process.execPath : (process.platform === 'win32' ? 'npx.cmd' : 'npx');
      const args = fs.existsSync(LOCAL_HF_BIN)
        ? [LOCAL_HF_BIN, 'measure', subCmd, videoPath]
        : ['--no-install', 'hyperframes', 'measure', subCmd, videoPath];
      const { stdout } = await execFileAsync(bin, args, { timeout: 30000, windowsHide: true, shell: !fs.existsSync(LOCAL_HF_BIN) && process.platform === 'win32' });
      const idx = stdout.indexOf('{');
      return idx >= 0 ? JSON.parse(stdout.slice(idx)) : null;
    } catch {
      return null;
    }
  };
  const [p, cuts, look] = await Promise.all([runJson('probe'), runJson('cuts'), runJson('look')]);
  if (p) probe.probe = p;
  if (cuts) probe.cuts = { count: cuts?.cuts?.length ?? cuts?.shots?.length ?? 0, avgShotSec: cuts?.avgShotDuration ?? null };
  if (look) probe.look = look;
  return probe;
}

export function loadMotionBlocksCatalogSummary() {
  try {
    if (fs.existsSync(CATALOG_SUMMARY_PATH)) {
      return JSON.parse(fs.readFileSync(CATALOG_SUMMARY_PATH, 'utf8'));
    }
  } catch {}
  return { total: 0, items: [] };
}

export function mountEditTableCutoutAndRemakeRoutes(router, { deps, runsRoot, tableUpload }) {
  // GET /api/edit-table/motion-blocks — returns indexed pre-built motion blocks catalog
  router.get('/edit-table/motion-blocks', (_req, res) => {
    const catalog = loadMotionBlocksCatalogSummary();
    return res.json({ success: true, total: catalog.total || 0, items: catalog.items || [] });
  });

  // POST /api/edit-table/speaker-cutout — extracts transparent foreground speaker cutout so animations sit behind the person
  router.post('/edit-table/speaker-cutout', async (req, res) => {
    try {
      const runId = sanitizeRunId(req.body?.runId);
      const userId = sanitizeUserId(req.body?.userId);
      const quality = ['fast', 'balanced', 'best'].includes(req.body?.quality) ? req.body.quality : 'balanced';
      if (!runId) return res.status(400).json({ success: false, error: 'Upload a video first.' });

      const runFolder = path.join(runsRoot, runId);
      const cutoutPath = path.join(runFolder, 'speaker_cutout.webm');
      const cutoutUrl = `/api/edit-table/asset/${runId}/speaker_cutout.webm`;
      if (fs.existsSync(cutoutPath) && fs.statSync(cutoutPath).size > 2048 && req.body?.force !== true) {
        return res.json({ success: true, runId, speakerCutoutUrl: cutoutUrl, cached: true });
      }

      const job = await startEditTableAsyncJob({
        kind: 'speaker-cutout',
        runId,
        userId,
        initialStep: 'Separating speaker from background...',
        work: async (report) => {
          const rawVideoPath = path.join(runFolder, 'raw_video.mp4');
          await report(15, 'Preparing source video...');
          if (!fs.existsSync(rawVideoPath)) {
            await ensureLocalRawVideoFromR2({ runFolder, rawVideoPath });
          }
          if (!fs.existsSync(rawVideoPath)) {
            throw Object.assign(new Error('Source video was not found.'), { status: 404 });
          }
          await report(35, 'Creating speaker cutout so animations can play behind you...');
          const temporary = path.join(runFolder, `speaker-${randomUUID()}.webm`);
          const sourceMtime = fs.statSync(rawVideoPath).mtimeMs;
          try {
            await runHyperframesCli(
              ['remove-background', rawVideoPath, '-o', temporary, '--quality', quality, '--json'],
              { timeoutMs: 40 * 60 * 1000 }
            );
            if (!fs.existsSync(temporary) || fs.statSync(temporary).size < 2048) {
              throw new Error('Speaker cutout did not finish cleanly.');
            }
            if (fs.statSync(rawVideoPath).mtimeMs !== sourceMtime) throw new Error('Video changed. Retry the speaker cutout.');
            fs.renameSync(temporary, cutoutPath);
          } finally {
            fs.rmSync(temporary, { force: true });
          }
          const statePath = path.join(runFolder, 'edit_table.json');
          if (fs.existsSync(statePath)) {
            try {
              const st = JSON.parse(fs.readFileSync(statePath, 'utf8'));
              st.speakerCutoutUrl = cutoutUrl;
              writeEditTableRunState(runFolder, st);
            } catch {}
          }
          await report(98, 'Speaker cutout ready.');
          return { success: true, runId, speakerCutoutUrl: cutoutUrl };
        },
      });
      return res.status(202).json({ success: true, async: true, jobId: job.jobId, runId, status: job.status });
    } catch (err) {
      return res.status(err?.status || 500).json({ success: false, error: err?.message || 'Could not create speaker cutout.' });
    }
  });

  // POST /api/edit-table/remake-video — analyzes a reference video's pacing, look, and style, then remakes the current timeline to match
  router.post('/edit-table/remake-video', tableUpload.single('referenceVideo'), async (req, res) => {
    const refFile = req.file;
    try {
      const runId = sanitizeRunId(req.body?.runId);
      const engine = String(req.body?.engine || 'neon').trim().toLowerCase();
      const durationSec = Math.max(3, Number(req.body?.durationSec) || 20);
      const userNote = String(req.body?.userNote || '').trim();
      const swapCharacter = String(req.body?.swapCharacter || '').trim();
      const swapObject = String(req.body?.swapObject || '').trim();
      const swapLocation = String(req.body?.swapLocation || '').trim();
      let words = [];
      try {
        words = typeof req.body?.words === 'string' ? JSON.parse(req.body.words) : (Array.isArray(req.body?.words) ? req.body.words : []);
      } catch {}

      let decomposed = null;
      let measured = null;
      if (refFile?.path && fs.existsSync(refFile.path)) {
        decomposed = await decomposeVideoFile(refFile.path, { lang: String(req.body?.lang || 'en') });
        measured = decomposed?.measured || (await measureReferenceVideo(refFile.path));
      }

      const entitySwaps = [
        swapCharacter ? `Replace original character/subject with: ${swapCharacter}` : '',
        swapObject ? `Replace original main object/product with: ${swapObject}` : '',
        swapLocation ? `Replace original location/setting with: ${swapLocation}` : '',
      ].filter(Boolean);

      const systemPrompt = `You are a Video Remake Director powered by rea-video shot-by-shot analysis.
Given a reference video's shot-by-shot blueprint (VIDEO.md / pacing & look measurements), optional entity swaps (character, object, location), and the creator's transcript, choose the exact edit styling AND produce clean remake shot prompts where every requested character, object, or location is exchanged cleanly (never leaking the original entity).
Return ONLY valid JSON:
{
  "summary": "1 short plain sentence describing the matched remake style (zero technical terms)",
  "cameraPreset": "beast_fast | zoom_in | zoom_out | pan_sweep | reset",
  "colorGrade": "none | auto | subtle | neutral_punch | warm_cinematic",
  "captionStyle": "hormozi | beast | pill | neon | editorial | clean | trailer | pinterest | cinzel | whisper",
  "templateId": "auto | minimal_edu | cutout | clay3d | stickman | chalkboard_edu | blackNeon | minimal | anime | glass | paperCut | illustrated_card | desktopStickman | kurzgesagtCosmos | tededPaperCut | voxHalftone",
  "behindSpeaker": true,
  "animationDirection": "1 concise visual direction sentence describing the visual energy, graphics style, and any swapped character/object/location",
  "remakeShots": [
    {
      "startSec": 0,
      "endSec": 5,
      "shotType": "ai_video | motion_graphic | talking_head",
      "recommendedEngine": "maya | happywan-prime | magi-2 | hyperframes",
      "prompt": "Exact generation prompt with requested character/object/location swaps applied"
    }
  ]
}`;
      const userPrompt = [
        decomposed?.videoMd ? `Reference video shot-by-shot blueprint (${decomposed.engine}):\n${decomposed.videoMd.slice(0, 8000)}` : '',
        measured ? `Reference video measurements:\n${JSON.stringify(measured)}` : 'No reference file uploaded; infer a punchy viral remake style from the creator note and transcript.',
        entitySwaps.length > 0 ? `MANDATORY ENTITY SWAPS (apply to every shot & overlay):\n- ${entitySwaps.join('\n- ')}` : '',
        userNote ? `Creator note: ${userNote}` : '',
        words.length > 0 ? `Creator transcript excerpt: ${words.slice(0, 60).map((w) => w.word || w.text).join(' ')}` : '',
      ].filter(Boolean).join('\n\n');

      const result = await callEditorModel({
        deps, engine, systemInstruction: systemPrompt, userPrompt,
        maxOutputTokens: 1200, reasoningEffort: 'low', timeoutMs: 35000,
      });
      const plan = extractJsonObject(result.text);
      if (!plan || typeof plan !== 'object') throw editorModelError(engine, Error('Invalid response'));

      const cameraPreset = ['beast_fast', 'zoom_in', 'zoom_out', 'pan_sweep', 'reset'].includes(plan?.cameraPreset) ? plan.cameraPreset : 'beast_fast';
      const colorGrade = ['none', 'auto', 'subtle', 'neutral_punch', 'warm_cinematic'].includes(plan?.colorGrade) ? plan.colorGrade : 'neutral_punch';
      const captionStyle = ['hormozi', 'beast', 'pill', 'neon', 'editorial', 'clean', 'trailer', 'pinterest', 'cinzel', 'whisper'].includes(plan?.captionStyle) ? plan.captionStyle : 'hormozi';
      const templateId = String(plan?.templateId || 'auto');

      const overlayResult = await generateBeatMatchedHtmlOverlays({
        deps,
        runsRoot,
        runId,
        words,
        durationSec,
        templateId,
        userInstruction: String(plan?.animationDirection || userNote || 'Match the reference video visual pacing and energy'),
        engine,
      });

      const overlays = (overlayResult?.overlays || []).map((ov) => ({
        ...ov,
        behindSpeaker: Boolean(plan?.behindSpeaker),
      }));

      return res.json({
        success: true,
        summary: String(plan?.summary || `Remade your video style with ${cameraPreset.replace('_', ' ')} pacing, matched color, captions, and animations.`),
        cameraPreset,
        colorGrade,
        captionStyle,
        templateId,
        behindSpeaker: Boolean(plan?.behindSpeaker),
        animationDirection: String(plan?.animationDirection || ''),
        remakeShots: Array.isArray(plan?.remakeShots) ? plan.remakeShots : [],
        reaVideoUsed: Boolean(decomposed?.reaVideoUsed),
        blueprint: decomposed?.videoMd ? decomposed.videoMd.slice(0, 6000) : null,
        measured,
        overlays,
      });
    } catch (err) {
      return res.status(500).json({ success: false, error: err?.message || 'Could not remake video style.' });
    } finally {
      if (refFile?.path) { try { fs.unlinkSync(refFile.path); } catch {} }
    }
  });
}
