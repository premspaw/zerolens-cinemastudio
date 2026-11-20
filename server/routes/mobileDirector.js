import { directReference, fetchReferenceVideoFromUrl } from '../agents/cameraDirector.js';
import { mountLive } from '../agents/cameraDirectorLive.js';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';
import { mountMobileTakeUpload } from './mobileTakeUpload.js';

async function synthesizeDirectorAudio(text, voiceName = 'Kore') {
  if (!text || typeof text !== 'string') return null;
  const hash = crypto.createHash('md5').update(`${voiceName}:${text.trim()}`).digest('hex');
  const filename = `director_${hash}.wav`;
  const dir = path.resolve('public', 'audio', 'director');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const outPath = path.join(dir, filename);
  const audioUrl = `/audio/director/${filename}`;
  if (fs.existsSync(outPath) && fs.statSync(outPath).size > 200) {
    return audioUrl;
  }
  try {
    const { synthesizeGeminiTtsAudio } = await import('./edits/shared/media.js');
    const res = await synthesizeGeminiTtsAudio({
      text: text.slice(0, 400),
      voice: 'IN-SLANG',
      outputPath: outPath,
    });
    if (res?.ok) return audioUrl;
  } catch (err) {
    console.warn('[Director TTS synthesis error]:', err?.message);
  }
  return null;
}

export function mountMobileDirector(router, { root, getSession, updateSession, analyze, project, location, keyFile, storage }) {
  const takeDir = path.join(root, 'mobile-takes');
  fs.mkdirSync(takeDir, { recursive: true });
  const take = multer({ dest: takeDir, limits: { files: 1, fileSize: 100 * 1024 ** 2 } });
  const reference = multer({ limits: { files: 1, fileSize: 15 * 1024 ** 2 } });
  const handleUpload = (mw) => (req, res, next) => mw(req, res, (err) => {
    if (!err) return next();
    const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    return res.status(status).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'Uploaded video exceeds size limit.' : (err.message || 'Upload failed.') });
  });
  const known = (req, res, next) => {
    const id = req.query.session;
    const session = typeof id === 'string' && /^[\w-]{1,160}$/.test(id) ? getSession(id) : null;
    if (!session) {
      return res.status(404).json({ error: 'Open a fresh phone link from Script Room.' });
    }
    if (session.expiresAt && Date.now() > session.expiresAt && !session.hasVideo) {
      return res.status(410).json({ error: 'This phone link expired. Open a fresh phone link from Script Room.' });
    }
    req.recordSession = id;
    next();
  };
  const cloud = (req, res, next) => {
    const session = getSession(req.recordSession);
    if (!session.creatorId) return res.status(403).json({error:'Open a new recording session from signed-in Script Room for cloud coaching.'});
    if (session.hasVideo || Date.now() > session.cloudExpiresAt || !session.cloudExpiresAt)
      return res.status(410).json({error:'Start a fresh Script Room session for cloud coaching.'});
    next();
  };
  mountLive(router, {known, cloud, getSession, project, location, keyFile});
  router.post('/mobile-director/status', known, (req, res) => {
    const status = req.body?.status;
    if (!['mobile_connected', 'recording'].includes(status)) return res.sendStatus(400);
    if (!getSession(req.recordSession).hasVideo) updateSession(req.recordSession, { status });
    res.json({ success: true });
  });
  mountMobileTakeUpload(router, { known, getSession, updateSession, storage });
  router.post('/mobile-director/take', known, handleUpload(take.single('video')), (req, res) => {
    if (!req.file) return res.sendStatus(400);
    const id = req.recordSession;
    try {
      if (getSession(id).hasVideo) { fs.unlinkSync(req.file.path); return res.json({ success: true }); }
      if (getSession(id).phoneUpload) {
        fs.unlinkSync(req.file.path);
        return res.status(409).json({ error: 'Resume the active private recording upload.' });
      }
      if (!req.file.size) {
        fs.unlinkSync(req.file.path);
        return res.status(400).json({ error: 'Empty recording received. Please retake.' });
      }
      const rawType = (req.file.mimetype || '').split(';')[0].trim().toLowerCase();
      const extFromName = path.extname(req.file.originalname || '').toLowerCase();
      const octetExtMap = {
        '.mp4': 'video/mp4',
        '.m4v': 'video/mp4',
        '.webm': 'video/webm',
        '.mov': 'video/quicktime',
        '.mkv': 'video/x-matroska',
        '.3gp': 'video/3gpp',
      };
      const type =
        (!rawType || rawType === 'application/octet-stream' || rawType === 'text/plain') &&
        octetExtMap[extFromName]
          ? octetExtMap[extFromName]
          : rawType;
      const extByMime = {
        'video/webm': 'webm',
        'video/mp4': 'mp4',
        'video/x-m4v': 'mp4',
        'application/mp4': 'mp4',
        'video/x-matroska': 'mkv',
        'video/quicktime': 'mov',
        'video/3gpp': '3gp',
        'video/3gpp2': '3gp',
        'video/mpeg': 'mpg',
        'video/ogg': 'ogv',
      };
      const ext = extByMime[type] || (type.startsWith('video/') ? 'mp4' : undefined);
      if (!ext) {
        console.warn('[mobile-director/take] 415 unsupported format:', {
          mimetype: req.file.mimetype,
          originalname: req.file.originalname,
        });
        fs.unlinkSync(req.file.path);
        return res.status(415).json({ error: `Unsupported recording format (${type || 'unknown'}). Use MP4 or WebM.` });
      }
      const validPace = ['fast', 'normal', 'slow'].includes(req.body?.cuttingPace) ? req.body.cuttingPace : undefined;
      const validTemplate = typeof req.body?.templateId === 'string' && /^[a-zA-Z0-9_-]{2,40}$/.test(req.body.templateId.trim())
        ? req.body.templateId.trim()
        : undefined;
      updateSession(id, {
        hasVideo: true,
        status: 'completed',
        mediaKey: req.file.filename,
        takeSeconds: Math.min(3600, Math.max(1, Number(req.body?.duration) || 1)),
        videoFileName: `phone-take.${ext}`,
        videoType: type,
        ...(validPace ? { cuttingPace: validPace } : {}),
        ...(validTemplate ? { templateId: validTemplate } : {}),
      });
      res.json({ success: true });
    } catch (err) { fs.rmSync(req.file.path, { force: true }); throw err; }
  });
  const maybeUploadReference = (req, res, next) => {
    const ct = (req.headers['content-type'] || '').toLowerCase();
    if (ct.includes('multipart/form-data')) {
      return handleUpload(reference.single('video'))(req, res, next);
    }
    return next();
  };

  router.post('/mobile-director/reference', known, cloud, maybeUploadReference, async (req, res) => {
    const beats = getSession(req.recordSession)?.beats;
    if (!Array.isArray(beats) || !beats.length) {
      return res.status(400).json({ error: 'Add script beats to this session first.' });
    }
    const refUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
    let video = null;
    try {
      if (req.file) {
        if (!req.file.mimetype?.startsWith('video/')) {
          return res.status(400).json({ error: 'Choose a short reference video.' });
        }
        video = req.file;
      } else if (refUrl) {
        video = await fetchReferenceVideoFromUrl(refUrl);
      } else {
        return res.status(400).json({ error: 'Upload a reference video or paste a video / Instagram link.' });
      }

      const { styleBlueprint, cues } = await directReference({ analyze, beats, video });
      updateSession(req.recordSession, {
        performanceCues: cues,
        styleBlueprint: styleBlueprint || null,
        ...(refUrl ? { referenceUrl: refUrl } : {}),
      });
      res.json({ success: true, styleBlueprint, cues });
    } catch (err) {
      const msg = err?.message || 'Reference analysis failed. Retry or record with your script.';
      const status = refUrl && msg.includes('Could not download') ? 422 : 502;
      res.status(status).json({ error: msg });
    }
  });
  router.post('/mobile-director/evaluate-beat', known, async (req, res) => {
    const { beatIndex, expectedLine, deliveryCue, performerSpoken, performerMovement } = req.body || {};
    if (typeof expectedLine !== 'string') return res.status(400).json({ error: 'expectedLine required' });

    try {
      const { callVertexGenerateContent } = await import('../lib/vertexClient.js');

      const masterBrainModel = process.env.ARGON_MODEL || process.env.PRIMARY_MODEL || 'gemini-4-argon';

      const prompt = `You are Aragon 4, Master Brain and Executive Director of ZeroLens.
You are actively directing a performer on camera in real-time for Beat ${(Number(beatIndex) || 0) + 1}.

Target Script:
- Spoken Line: "${expectedLine}"
- Delivery Cue & Action: "${deliveryCue || 'Natural speech and energetic hand movement'}"

Performer's Actual Delivery:
- Spoken Words Captured: "${performerSpoken || '(performer was silent or words unclear)'}"
- Physical Movement Detected:
  * Hand Movement: ${performerMovement?.handMoved ? 'Active hand gestures detected' : 'Hands stayed down / stationary'}
  * Headroom: ${performerMovement?.headRoom || 'good'}
  * Centered: ${performerMovement?.isCentered ? 'Yes' : 'No'}
  * Posture: ${performerMovement?.posture || 'good'}

Director Evaluation Rules:
1. If the performer said the core message reasonably well AND performed the required physical action (e.g. hand movement/gestures), mark passed = true.
2. If the performer was silent, butchered the line, or forgot crucial physical cues (e.g. forgot to move hands when cue asked for it), mark passed = false and nextAction = "retry".
3. Speak as a passionate, encouraging movie director giving live instruction to the actor. Keep the critique under 2 short sentences. If passed, celebrate and instruct them to move to the next beat. If retry, tell them specifically what to say and what action to do (e.g., "shake your hands!").

Return ONLY valid JSON:
{
  "passed": boolean,
  "critique": "short spoken director advice",
  "nextAction": "advance" | "retry",
  "coachingNotes": "brief bullet tip"
}`;

      let evalResult = null;
      try {
        const aiRes = await callVertexGenerateContent({
          model: masterBrainModel,
          contents: prompt,
          jsonMode: true,
          thinkingLevel: 'low',
        });
        evalResult = JSON.parse(aiRes.text);
      } catch (e) {
        // Fallback to gemini-3.8-flash if argon is unavailable
        const aiRes = await callVertexGenerateContent({
          model: 'gemini-3.8-flash',
          contents: prompt,
          jsonMode: true,
        });
        evalResult = JSON.parse(aiRes.text);
      }

      // Generate TTS voice audio for Aragon's spoken critique using Vertex AI 3.8 Flash TTS
      let audioUrl = null;
      if (evalResult?.critique) {
        audioUrl = await synthesizeDirectorAudio(evalResult.critique);
      }

      return res.json({
        success: true,
        passed: !!evalResult.passed,
        critique: evalResult.critique || 'Good take!',
        nextAction: evalResult.nextAction || (evalResult.passed ? 'advance' : 'retry'),
        coachingNotes: evalResult.coachingNotes || '',
        audioUrl,
        model: masterBrainModel,
      });
    } catch (err) {
      console.error('[Aragon Director Evaluation Error]:', err);
      return res.status(502).json({ error: err.message });
    }
  });

  router.post('/mobile-director/tts', known, async (req, res) => {
    const text = req.body?.text;
    if (!text || typeof text !== 'string') return res.status(400).json({ error: 'Text required' });
    const voiceName = req.body?.voiceName || 'Kore';
    try {
      const audioUrl = await synthesizeDirectorAudio(text, voiceName);
      return res.json({ success: true, audioUrl, model: 'gemini-3.8-flash-tts' });
    } catch (err) {
      return res.status(502).json({ error: err.message });
    }
  });
  return async (session, res) => {
    if (session?.takeStorage === 'r2') {
      try {
        const url = await storage.createPrivateR2ReadUrl({ key: session.mediaKey, contentType: session.videoType });
        return res.redirect(302, url);
      } catch { return res.status(503).json({ error: 'Recording storage is temporarily unavailable.' }); }
    }
    if (!/^[a-f0-9]{32}$/.test(session?.mediaKey || '')) return res.sendStatus(404);
    return res.type(session.videoType).sendFile(path.resolve(takeDir, session.mediaKey));
  };
}
