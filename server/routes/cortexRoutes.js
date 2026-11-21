// ZeroLens Cortex API Router — App-Wide Self-Improving Brain & Training Dataset Endpoints
import express from 'express';
import { createUtilityAuth } from '../utils/utilityAuth.js';
import {
  CORTEX_PIPELINES,
  getAllCortexStats,
  getCortexGuidance,
  loadCortexPlaybook,
  normalizePipelineName,
  readCortexDataset,
  recordCortexPreferencePair,
  recordCortexSignal,
} from '../cortex/cortexBrain.js';

export default function createCortexRouter(deps = {}) {
  const router = express.Router();
  const utilityAuth = createUtilityAuth(deps.requireAuth);

  // POST /api/cortex/signal — fire-and-forget user outcome telemetry from any page
  router.post('/signal', utilityAuth, async (req, res) => {
    try {
      const { pipeline = 'studio', runId = '', signal = '', templateId = 'default', reason = '', metadata = {} } = req.body || {};
      const allowedSignals = new Set(['downloaded', 'saved_to_gallery', 'regenerated', 'deleted', 'aborted', 'liked']);
      const normalizedSig = String(signal || '').trim().toLowerCase();
      if (!allowedSignals.has(normalizedSig)) {
        return res.status(400).json({ error: `Unsupported signal "${signal}".` });
      }
      const result = await recordCortexSignal({
        pipeline,
        runId,
        signal: normalizedSig,
        templateId: String(templateId || 'default').slice(0, 60),
        reason: String(reason || '').slice(0, 400),
        metadata: metadata && typeof metadata === 'object' ? metadata : {},
      });
      return res.json(result);
    } catch (err) {
      console.warn('[CORTEX] Signal capture error:', err?.message || err);
      return res.status(500).json({ error: 'Could not record Cortex signal.' });
    }
  });

  // POST /api/cortex/preference — record a DPO preference pair (rejected vs chosen)
  router.post('/preference', utilityAuth, async (req, res) => {
    try {
      const { pipeline = 'studio', runId = '', templateId = 'default', prompt = '', rejected = null, chosen = null, reason = '' } = req.body || {};
      if (!rejected || !chosen) {
        return res.status(400).json({ error: 'Both rejected and chosen outputs are required.' });
      }
      const result = await recordCortexPreferencePair({
        pipeline,
        runId,
        templateId,
        prompt,
        rejected,
        chosen,
        reason,
      });
      return res.json({ ok: true, ...result });
    } catch (err) {
      console.warn('[CORTEX] Preference capture error:', err?.message || err);
      return res.status(500).json({ error: 'Could not record preference pair.' });
    }
  });

  // GET /api/cortex/stats — folder-by-folder stats across all studios & pipelines
  router.get('/stats', utilityAuth, async (_req, res) => {
    try {
      const pipelines = await getAllCortexStats();
      return res.json({ ok: true, brain: 'ZeroLens Cortex', folders: CORTEX_PIPELINES, pipelines });
    } catch (err) {
      return res.status(500).json({ error: err?.message || 'Could not load Cortex stats.' });
    }
  });

  // GET /api/cortex/playbook/:pipeline — inspect live learned playbook & anti-slop rules
  router.get('/playbook/:pipeline', utilityAuth, async (req, res) => {
    try {
      const pipeline = normalizePipelineName(req.params.pipeline);
      const playbook = await loadCortexPlaybook(pipeline);
      const guidance = await getCortexGuidance({
        pipeline,
        templateId: String(req.query.templateId || ''),
        language: String(req.query.language || ''),
        durationSec: Number(req.query.durationSec) || 0,
      });
      return res.json({ ok: true, pipeline, playbook, previewGuidance: guidance.text });
    } catch (err) {
      return res.status(500).json({ error: err?.message || 'Could not load Cortex playbook.' });
    }
  });

  // GET /api/cortex/export?pipeline=pipeline-c&format=sft|dpo — download JSONL dataset for training
  router.get('/export', utilityAuth, async (req, res) => {
    try {
      const pipeline = normalizePipelineName(String(req.query.pipeline || 'pipeline-c'));
      const format = String(req.query.format || 'sft').toLowerCase() === 'dpo' ? 'dpo' : 'sft';
      const content = await readCortexDataset(pipeline, format);
      res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="zerolens-cortex-${pipeline}-${format}.jsonl"`);
      return res.send(content);
    } catch (err) {
      return res.status(500).json({ error: err?.message || 'Could not export Cortex dataset.' });
    }
  });

  return router;
}

