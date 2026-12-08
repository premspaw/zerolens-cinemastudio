// server/routes/edits/subrouters/editTableAiRoutes.js
// AI & Agent Endpoints for Edit Table:
// - POST /api/edit-table/hydrogen-agent
// - POST /api/edit-table/sam-background
// - POST /api/edit-table/filmstrip
// - POST /api/edit-table/best-takes
// - POST /api/edit-table/generate-overlays
// Strict ZeroLens Law: File must remain <= 600 lines.

import fs from 'fs';
import path from 'path';
import { callUnifiedDirectorLLM } from '../shared/llm.js';
import { extractJsonObject } from '../shared/llmParsers.js';
import { generateSceneImageNanoBanana } from '../shared/imageEngine.js';
import {
  HYDROGEN_EDIT_TABLE_SYSTEM_PROMPT,
  parseFallbackHydrogenOps,
  validateAndSanitizeHydrogenResponse,
} from './editTableHydrogenBrain.js';
import {
  buildPackedTranscriptMarkdown,
  extractFilmstripDrilldown,
  snapCutRangeToWordBoundaries,
} from './editTableVideoUseSkills.js';
import { selectBestTakesAcrossClips } from './editTablePowerFeatures.js';
import { generateBeatMatchedHtmlOverlays } from './editTableHtmlOverlays.js';
import { planAndGenerateEditTableSfx } from './editTableSfxEngine.js';

export function mountEditTableAiRoutes(router, { deps, consumeCredits, runsRoot }) {
  /**
   * POST /api/edit-table/hydrogen-agent
   * Gemini 4 Hydrogen right-side chatbot agent connected to all Edit Table timeline tools.
   */
  router.post('/edit-table/hydrogen-agent', async (req, res) => {
    try {
      const {
        runId,
        message,
        playheadSec = 0,
        editDuration = 30,
        selectedRange = null,
        clips = [],
        animations = [],
        backgrounds = [],
        words = [],
        silences = [],
      } = req.body || {};

      const promptText = String(message || '').trim();
      if (!promptText) {
        return res.status(400).json({ success: false, error: 'Message is required.' });
      }

      const packedPhrases = buildPackedTranscriptMarkdown(Array.isArray(words) ? words : [], 0.5);

      const contextPayload = JSON.stringify({
        editDuration: +Number(editDuration || 0).toFixed(2),
        playheadSec: +Number(playheadSec || 0).toFixed(2),
        selectedRange,
        activeClipCount: Array.isArray(clips) ? clips.filter((c) => c.enabled !== false).length : 0,
        prunedClipCount: Array.isArray(clips) ? clips.filter((c) => c.enabled === false).length : 0,
        animations: (Array.isArray(animations) ? animations : []).map((a) => ({
          id: a.id,
          startSec: a.startSec,
          endSec: a.endSec,
          template: a.template,
          headline: a.headline,
        })),
        backgrounds: (Array.isArray(backgrounds) ? backgrounds : []).map((b) => ({
          id: b.id,
          startSec: b.startSec,
          endSec: b.endSec,
          preset: b.preset,
        })),
        detectedSilencesCount: Array.isArray(silences) ? silences.length : 0,
        packedPhrases: packedPhrases || '(No speech transcript yet; use timestamps, selectedRange, or playheadSec)',
      });

      let parsed = null;
      let modelUsed = process.env.HYDROGEN_MODEL || 'gemini-4-hydrogen';

      try {
        const llmRes = await callUnifiedDirectorLLM({
          deps,
          role: 'wonder',
          engine: 'hydrogen',
          preferGemini: true,
          jsonMode: true,
          systemInstruction: HYDROGEN_EDIT_TABLE_SYSTEM_PROMPT,
          userPrompt: `TIMELINE CONTEXT:\n${contextPayload}\n\nUSER INSTRUCTION:\n${promptText}`,
          maxOutputTokens: 900,
          reasoningEffort: 'low',
          temperature: 0.25,
          timeoutMs: 18000,
        });
        parsed = extractJsonObject(llmRes?.text || '');
        if (llmRes?.modelUsed) modelUsed = llmRes.modelUsed;
      } catch (_) {}

      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.operations)) {
        parsed = parseFallbackHydrogenOps(promptText, { editDuration, playheadSec, selectedRange, words });
      } else {
        parsed = validateAndSanitizeHydrogenResponse(parsed, promptText, { editDuration });
        if (!parsed) {
          parsed = parseFallbackHydrogenOps(promptText, { editDuration, playheadSec, selectedRange, words });
        }
      }

      for (const op of parsed.operations) {
        if (op?.tool === 'pinpoint_cut' && Array.isArray(words) && words.length > 0) {
          const snapped = snapCutRangeToWordBoundaries(op.startSec, op.endSec, words, {
            leadPadSec: 0.05,
            tailPadSec: 0.08,
            maxDuration: Number(editDuration) || 300,
          });
          op.startSec = snapped.startSec;
          op.endSec = snapped.endSec;
        }
      }

      const safeRunId = String(runId || '').replace(/[^a-zA-Z0-9_-]/g, '');
      for (const op of parsed.operations) {
        if (op?.tool === 'set_background_sam' && op.preset === 'ai_custom' && op.customPrompt && safeRunId) {
          try {
            const imgRes = await generateSceneImageNanoBanana({
              deps,
              prompt: `Clean 9:16 studio background plate behind a speaker, shallow depth of field, no people, no text: ${op.customPrompt}`,
              aspectRatio: '9:16',
            });
            if (imgRes?.dataUri) {
              const m = imgRes.dataUri.match(/^data:image\/(\w+);base64,(.+)$/);
              if (m) {
                const filename = `bg_${Date.now()}.png`;
                const runFolder = path.join(runsRoot, safeRunId);
                fs.mkdirSync(runFolder, { recursive: true });
                fs.writeFileSync(path.join(runFolder, filename), Buffer.from(m[2], 'base64'));
                op.imageUrl = `/api/edit-table/asset/${safeRunId}/${filename}`;
              }
            }
          } catch (_) {}
        }
      }

      return res.json({
        success: true,
        modelUsed,
        reply: String(parsed.reply || 'Applied pinpoint update to your timeline.'),
        operations: parsed.operations,
      });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  /**
   * POST /api/edit-table/sam-background
   * Generates an AI background image via Nano Banana for a Meta SAM cutout segment.
   */
  router.post('/edit-table/sam-background', async (req, res) => {
    try {
      const { runId, prompt, aspectRatio = '9:16' } = req.body || {};
      const safeRunId = String(runId || `et-bg-${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '');
      const cleanPrompt = String(prompt || 'Modern dark studio lighting with subtle neon rim depth').trim();

      const imgRes = await generateSceneImageNanoBanana({
        deps,
        prompt: `Architectural or studio background environment behind a talking-head creator, empty center subject space, cinematic depth of field, no people, no text: ${cleanPrompt}`,
        aspectRatio: aspectRatio === '16:9' ? '16:9' : '9:16',
      });

      if (!imgRes?.dataUri) {
        return res.status(502).json({ success: false, error: 'Background model unavailable; choose a built-in studio preset.' });
      }

      const m = imgRes.dataUri.match(/^data:image\/(\w+);base64,(.+)$/);
      let imageUrl = imgRes.dataUri;
      if (m) {
        const filename = `bg_${Date.now()}.png`;
        const runFolder = path.join(runsRoot, safeRunId);
        fs.mkdirSync(runFolder, { recursive: true });
        fs.writeFileSync(path.join(runFolder, filename), Buffer.from(m[2], 'base64'));
        imageUrl = `/api/edit-table/asset/${safeRunId}/${filename}`;
      }

      const userId = req.headers['x-user-id'] || req.body?.userId;
      if (userId && consumeCredits) {
        try { await consumeCredits(userId, 1, 'edit_table_ai_bg'); } catch {}
      }

      return res.json({ success: true, imageUrl, modelUsed: imgRes.modelUsed || 'nano-banana' });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  /**
   * POST /api/edit-table/filmstrip
   * On-demand N-frame visual drill-down around a cut boundary or range.
   */
  router.post('/edit-table/filmstrip', async (req, res) => {
    try {
      const { runId, rawStartSec = 0, rawEndSec = 3, frameCount = 6 } = req.body || {};
      const safeRunId = String(runId || '').replace(/[^a-zA-Z0-9_-]/g, '');
      if (!safeRunId) return res.status(400).json({ success: false, error: 'runId is required.' });
      const rawVideoPath = path.join(runsRoot, safeRunId, 'raw_video.mp4');
      if (!fs.existsSync(rawVideoPath)) {
        return res.status(404).json({ success: false, error: 'Source video not found.' });
      }
      const frames = await extractFilmstripDrilldown(rawVideoPath, rawStartSec, rawEndSec, frameCount);
      return res.json({ success: true, frames });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  /**
   * POST /api/edit-table/best-takes
   * Multi-Take Best-Take Assembler: evaluates repeated phrases across clips.
   */
  router.post('/edit-table/best-takes', (req, res) => {
    try {
      const { words = [], sourceClips = [] } = req.body || {};
      const result = selectBestTakesAcrossClips(words, sourceClips);
      return res.json({ success: true, ...result });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  /**
   * POST /api/edit-table/generate-overlays
   * Generates beat-matched transparent HTML/SVG or Illustrated overlays from spoken words.
   */
  router.post('/edit-table/generate-overlays', async (req, res) => {
    try {
      const {
        runId,
        words = [],
        durationSec = 20,
        templateId = 'minimal_edu',
        targetStartSec = null,
        targetEndSec = null,
        userInstruction = '',
      } = req.body || {};

      const result = await generateBeatMatchedHtmlOverlays({
        deps,
        runsRoot,
        runId,
        words: Array.isArray(words) ? words : [],
        durationSec: Number(durationSec) || 20,
        templateId,
        targetStartSec: targetStartSec !== null && targetStartSec !== undefined ? Number(targetStartSec) : null,
        targetEndSec: targetEndSec !== null && targetEndSec !== undefined ? Number(targetEndSec) : null,
        userInstruction: String(userInstruction || '').trim(),
      });

      return res.json({ success: true, ...result });
    } catch (err) {
      return res.status(500).json({ success: false, error: err?.message || 'Overlay generation failed.' });
    }
  });

  /**
   * POST /api/edit-table/plan-sfx
   * Plans & generates sparse, talking-head-safe ElevenLabs SFX v3 cues synced to overlays & spoken moments.
   */
  router.post('/edit-table/plan-sfx', async (req, res) => {
    try {
      const {
        runId,
        words = [],
        animations = [],
        durationSec = 20,
        userInstruction = '',
      } = req.body || {};

      const result = await planAndGenerateEditTableSfx({
        runId,
        runsRoot,
        words: Array.isArray(words) ? words : [],
        animations: Array.isArray(animations) ? animations : [],
        durationSec: Number(durationSec) || 20,
        userInstruction: String(userInstruction || '').trim(),
      });

      return res.json({ success: true, ...result });
    } catch (err) {
      return res.status(err?.status || 500).json({ success: false, error: err?.message || 'SFX generation failed.' });
    }
  });
}
