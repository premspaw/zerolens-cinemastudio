// server/prism-agent/prismRouter.js — Isolated HTTP Router for PRISM Lab (/api/prism-agent)
import express from 'express';
import crypto from 'crypto';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import {
  PRISM_AGENT_IDENTITY,
  resolveBrainChain,
  loadPrismMemory,
  recordPipelineBFeedback,
  recordPipelineCFeedback,
  buildMemoryPromptContext,
  callPrismBrain,
  runPrismPipelineBAgent,
  runPrismPipelineCAgent,
} from './index.js';
import { loadPrismCKnowledgeBase } from './googleAdkWorkflow.js';
import { createUtilityAuth } from '../utils/utilityAuth.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 150 * 1024 * 1024, files: 1 },
});

export default function createPrismRouter(deps = {}) {
  const router = express.Router();
  const authGuard = typeof deps.requireAuth === 'function'
    ? createUtilityAuth(deps.requireAuth)
    : (_req, _res, next) => next();
  const runsRoot = path.join(process.cwd(), 'workspace', 'prism-agent', 'runs');

  router.get('/status', authGuard, (req, res) => {
    const memory = loadPrismMemory();
    res.json({
      success: true,
      identity: PRISM_AGENT_IDENTITY,
      brainChain: resolveBrainChain(),
      keys: {
        deepgram: Boolean(process.env.DEEPGRAM_API_KEY),
        geminiVertex: Boolean(process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON || fs.existsSync(path.join(process.cwd(), 'new-zerolens-api.json'))),
        geminiApiKey: Boolean(process.env.GEMINI_API_KEY),
        openai: Boolean(process.env.OPENAI_API_KEY),
        openrouter: Boolean(process.env.OPENROUTER_API_KEY),
      },
      memory,
    });
  });

  router.post('/pipeline-b', authGuard, upload.single('video'), async (req, res) => {
    try {
      if (!req.file?.buffer) {
        return res.status(400).json({ success: false, error: 'Upload a video file (field: video).' });
      }
      const runId = `prism-b-${Date.now()}-${crypto.randomBytes(12).toString('hex')}`;
      const runDir = path.join(runsRoot, runId);
      fs.mkdirSync(runDir, { recursive: true });
      const rawPath = path.join(runDir, 'raw_input.mp4');
      fs.writeFileSync(rawPath, req.file.buffer);

      const cuttingPace = ['fast', 'normal', 'slow'].includes(req.body?.cuttingPace) ? req.body.cuttingPace : 'fast';
      const creatorId = String(req.body?.creatorId || 'lab-creator').trim();
      const userScript = String(req.body?.userScript || '').trim();
      const provider = String(req.body?.provider || '').trim();

      const result = await runPrismPipelineBAgent({
        runId,
        videoPath: rawPath,
        userScript,
        cuttingPace,
        creatorId,
        ...(provider ? { brainConfig: { provider } } : {}),
      });

      return res.json({
        success: true,
        ...result,
        videoUrl: result.cleanVideoPath ? `/api/prism-agent/media/${runId}/clean` : null,
      });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // Streamed via HTML <video src="..."> (which cannot attach Bearer headers); protected by 96-bit unguessable runId token
  router.get('/media/:runId/clean', (req, res) => {
    const safeRunId = String(req.params.runId || '').replace(/[^a-zA-Z0-9_-]/g, '');
    if (!/^prism-b-\d+-[a-f0-9]{24}$/.test(safeRunId)) {
      return res.status(404).json({ error: 'Video not found' });
    }
    const filePath = path.join(runsRoot, safeRunId, 'clean_video.mp4');
    if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'Video not found' });

    const stat = fs.statSync(filePath);
    const range = req.headers.range;
    if (range) {
      const [s, e] = range.replace(/bytes=/, '').split('-');
      const start = Math.max(0, parseInt(s, 10) || 0);
      const end = e ? Math.min(stat.size - 1, parseInt(e, 10)) : stat.size - 1;
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${stat.size}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': end - start + 1,
        'Content-Type': 'video/mp4',
      });
      return fs.createReadStream(filePath, { start, end }).pipe(res);
    }
    res.writeHead(200, { 'Content-Length': stat.size, 'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes' });
    return fs.createReadStream(filePath).pipe(res);
  });

  router.post('/pipeline-c', authGuard, async (req, res) => {
    try {
      const prompt = String(req.body?.prompt || '').trim();
      if (!prompt) return res.status(400).json({ success: false, error: 'Prompt is required.' });
      const templateId = String(req.body?.templateId || 'productAd').trim();
      const targetDurationSec = Math.max(8, Math.min(60, Number(req.body?.targetDurationSec) || 16));
      const brandId = String(req.body?.brandId || 'lab-brand').trim();
      const provider = String(req.body?.provider || '').trim();

      const result = await runPrismPipelineCAgent({
        prompt,
        templateId,
        targetDurationSec,
        brandId,
        ...(provider ? { brainConfig: { provider } } : {}),
      });
      return res.json({ success: true, ...result });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  router.post('/chat', authGuard, async (req, res) => {
    try {
      const { messages = [], activePlan = null, creatorId = 'lab-creator', brandId = 'lab-brand', provider = '' } = req.body || {};
      if (!Array.isArray(messages) || !messages.length) {
        return res.status(400).json({ success: false, error: 'messages[] is required' });
      }
      const kb = loadPrismCKnowledgeBase();
      const memB = buildMemoryPromptContext({ creatorId, domain: 'pipelineB' });
      const memC = buildMemoryPromptContext({ brandId, domain: 'pipelineC' });
      const historyText = messages.slice(-12).map((m) => `${m.role === 'assistant' ? 'PRISM' : 'USER'}: ${m.content}`).join('\n');

      const out = await callPrismBrain({
        ...(provider ? { brainConfig: { provider } } : {}),
        jsonMode: false,
        systemPrompt: [
          `You are PRISM, the ZeroLens Autonomous Commercial & Video Editor Agent.`,
          `Be direct, practical, and helpful. You know Nano Banana 2 keyframe prompting, Omni Flash 1.2 (4-15s clips, Image 1/2 indexing), Deepgram Nova-3 + FFmpeg cut editing, and Pipeline C productAd/microDrama/zack3d.`,
          kb ? `KNOWLEDGE BASE SUMMARY:\n${kb.slice(0, 3500)}` : '',
          memB,
          memC,
          activePlan ? `CURRENT ACTIVE PLAN CONTEXT:\n${JSON.stringify(activePlan).slice(0, 3500)}` : '',
        ].filter(Boolean).join('\n\n'),
        userPrompt: `${historyText}\nPRISM:`,
      });

      return res.json({ success: true, reply: out.text, model: out.model, provider: out.provider });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  router.post('/feedback', authGuard, (req, res) => {
    try {
      const { domain = 'pipelineB', creatorId = 'lab-creator', brandId = 'lab-brand', mode = '', note = '', winningHook = '', productLock = '' } = req.body || {};
      if (domain === 'pipelineC') {
        const brand = recordPipelineCFeedback({ brandId, winningHook, productLock, avoidPattern: note });
        return res.json({ success: true, brand });
      }
      const proposedCuts = mode === 'too_aggressive' ? [{ start: 1.0, end: 1.25, affectedText: 'pause' }] : [];
      const userFinalCuts = mode === 'missed_silence' ? [{ start: 1.0, end: 1.35, affectedText: 'dead_air' }] : [];
      const profile = recordPipelineBFeedback({ creatorId, proposedCuts, userFinalCuts, note });
      return res.json({ success: true, profile });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  return router;
}
