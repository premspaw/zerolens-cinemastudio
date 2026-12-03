import express from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import fetch from 'node-fetch';
import { handleTranscribeAudio } from '../../editsPipelineA.js';
import { validateUploadedMediaBeforeJob } from '../shared/media.js';
import { streamFileWithRange } from './renderExportRouter.js';

export function createReelsLibraryRouter(ctx) {
  const router = express.Router();
  const {
    deps, storage, consumeCredits, upload, EDITS_ASYNC_JOBS, isAsyncJobRequest, runAsyncEditsJob,
    STORYBANK_DIR, PROJECTS_DIR, PROJECTS_INDEX_FILE, SESSIONS_FILE, CREATOR_CONTEXT_FILE, PERSONAL_MD_FILE, USER_JSON_DIR, RUNS_ROOT,
    ensureDirs, cleanReelsUserId, reelsUserId, resolveVerifiedReelsUserId, isSafeProjectId, reelsDbPath, scriptsDbPath,
    r2JsonReady, userDiskFile, readUserJson, writeUserJson, sanitizeAndFilterReels, readUserReels,
    DEFAULT_META_API_KEY, META_MODELS, getMetaBaseUrl, getModelApiKey, callMetaChat, parseJsonFromText,
    memorySessions, scheduleSessionsFlush, getSession, sendTake,
  } = ctx;

  router.get('/zeroedits/reels', async (req, res) => {
    const userId = await resolveVerifiedReelsUserId(req);
    if (!userId) {
      return res.json({ success: true, data: [], userId: null, storage: 'isolated-empty' });
    }
    const reels = await readUserReels(userId);
    return res.json({ success: true, data: reels, userId, storage: r2JsonReady() ? 'r2+disk' : 'disk' });
  });

  const persistAudioDataUri = async (rawUrl, userId) => {
    const val = typeof rawUrl === 'string' ? rawUrl.trim() : '';
    if (!val || !val.startsWith('data:')) return val;
    const match = val.match(/^data:([^;]+);base64,(.+)$/i);
    if (!match) return val;
    const mime = match[1] || 'audio/wav';
    const ext = mime.includes('mpeg') || mime.includes('mp3') ? 'mp3' : mime.includes('ogg') ? 'ogg' : mime.includes('webm') ? 'webm' : 'wav';
    const buf = Buffer.from(match[2], 'base64');
    if (!buf.length) return '';
    const hash = crypto.createHash('sha256').update(buf).digest('hex').slice(0, 20);
    if (storage && typeof storage.uploadToGCS === 'function') {
      try {
        const key = `users/${userId}/zeroedits/audio/${hash}.${ext}`;
        const cdnUrl = await storage.uploadToGCS(buf, key, mime);
        if (cdnUrl) return cdnUrl;
      } catch (err) {
        console.warn('[EDITS-API] R2 audio upload failed, falling back to local public:', err?.message);
      }
    }
    try {
      const localDir = path.join(process.cwd(), 'public', 'audio', 'voiceovers');
      if (!fs.existsSync(localDir)) fs.mkdirSync(localDir, { recursive: true });
      const fileName = `${hash}.${ext}`;
      const localPath = path.join(localDir, fileName);
      if (!fs.existsSync(localPath)) fs.writeFileSync(localPath, buf);
      return `/audio/voiceovers/${fileName}`;
    } catch (_) {
      return val;
    }
  };

  router.put('/zeroedits/reels', async (req, res) => {
    try {
      const userId = await resolveVerifiedReelsUserId(req);
      if (!userId) {
        return res.status(401).json({ success: false, error: 'Authenticated user required to save reels.' });
      }
      if (!Array.isArray(req.body?.reels)) {
        return res.status(400).json({ success: false, error: 'reels array is required' });
      }
      const rawIncoming = req.body.reels.filter(
        (r) => r && r.id && (!r.ownerUserId || cleanReelsUserId(r.ownerUserId) === userId)
      );
      const incoming = await Promise.all(
        rawIncoming.map(async (r) => {
          const next = { ...r, ownerUserId: userId };
          if (Array.isArray(next.voiceTracks)) {
            next.voiceTracks = await Promise.all(
              next.voiceTracks.map(async (vt) =>
                vt && typeof vt.url === 'string' && vt.url.startsWith('data:')
                  ? { ...vt, url: await persistAudioDataUri(vt.url, userId) }
                  : vt
              )
            );
          }
          if (next.soundEffectsTrack && typeof next.soundEffectsTrack.url === 'string' && next.soundEffectsTrack.url.startsWith('data:')) {
            next.soundEffectsTrack = {
              ...next.soundEffectsTrack,
              url: await persistAudioDataUri(next.soundEffectsTrack.url, userId),
            };
          }
          return next;
        })
      );
      const deletedIdSet = new Set(
        Array.isArray(req.body?.deletedIds) ? req.body.deletedIds.map((x) => String(x || '').trim()).filter(Boolean) : []
      );
      const existing = await readUserReels(userId);
      const mergedMap = new Map();
      for (const r of existing) {
        if (r?.id && !deletedIdSet.has(String(r.id))) mergedMap.set(r.id, r);
      }
      for (const r of incoming) {
        if (deletedIdSet.has(String(r.id))) continue;
        const prev = mergedMap.get(r.id);
        const mergedVoiceTracks = Array.isArray(r.voiceTracks) && r.voiceTracks.length > 0
          ? r.voiceTracks.map((vt, idx) => {
              if (vt && !vt.url && Array.isArray(prev?.voiceTracks) && prev.voiceTracks[idx]?.url) {
                return { ...vt, url: prev.voiceTracks[idx].url };
              }
              return vt;
            })
          : prev?.voiceTracks;
        const mergedSfx =
          r.soundEffectsTrack?.url
            ? r.soundEffectsTrack
            : prev?.soundEffectsTrack?.url
            ? prev.soundEffectsTrack
            : r.soundEffectsTrack;
        mergedMap.set(
          r.id,
          prev
            ? {
                ...prev,
                ...r,
                sparkCode: r.sparkCode || prev.sparkCode || '',
                storyboard: r.storyboard || prev.storyboard,
                beats:
                  Array.isArray(r.beats) && r.beats.length > 0
                    ? r.beats
                    : prev.beats,
                voiceTracks: mergedVoiceTracks,
                soundEffectsTrack: mergedSfx,
                videoUrl: r.videoUrl || prev.videoUrl,
                finalDownloadUrl: r.finalDownloadUrl || prev.finalDownloadUrl,
                renderedVideoUrl: r.renderedVideoUrl || prev.renderedVideoUrl,
              }
            : r
        );
      }
      const reels = sanitizeAndFilterReels(Array.from(mergedMap.values())).cleaned.slice(-100);
      await writeUserJson(userId, 'zeroedits-reels', reels);
      console.log(`[EDITS-API] 💾 Saved ${reels.length} reels (disk${r2JsonReady() ? '+R2' : ''}) for user ${userId}`);
      return res.json({ success: true, userId, count: reels.length, path: reelsDbPath(userId), reels });
    } catch (err) {
      console.error('[EDITS-API] PUT /zeroedits/reels failed:', err.message);
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  router.post('/zeroedits/reels/delete', async (req, res) => {
    try {
      const userId = await resolveVerifiedReelsUserId(req);
      if (!userId) {
        return res.status(401).json({ success: false, error: 'Authenticated user required to delete reels.' });
      }
      const id = req.body?.id;
      if (!id) return res.status(400).json({ success: false, error: 'id is required' });
      const reels = (await readUserReels(userId)).filter((r) => r?.id !== id);
      await writeUserJson(userId, 'zeroedits-reels', reels);
      return res.json({ success: true, userId, count: reels.length });
    } catch (err) {
      console.error('[EDITS-API] POST /zeroedits/reels/delete failed:', err.message);
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // ──────────────────────────────────────────────────────────────────────────
  // Per-user ZeroEdits Script Room workspace in R2 + Disk
  // Persists drafts, savedScripts (with episode recall), taggedScriptIds,
  // lockedDrafts, and active Film Writer / Z Agent settings per user.
  // ──────────────────────────────────────────────────────────────────────────
  const emptyScriptWorkspace = () => ({
    drafts: {},
    standaloneDraft: null,
    standaloneStory: '',
    lockedDrafts: {},
    savedScripts: [],
    taggedScriptIds: [],
    settings: {
      agentTemplate: 'creator-voice',
      skill: 'film-storyteller',
      filmFormat: 'film',
      filmDelivery: 'standalone',
      filmDeliverable: 'full_script',
      filmLanguage: 'English',
      filmGenre: 'Drama',
      scriptLength: 45,
      episodeNumber: 1,
      totalPlannedEpisodes: 6,
      seriesTitle: '',
      seriesEngine: '',
      activeSeriesId: null,
    },
    updatedAt: null,
  });

  router.get('/zeroedits/scripts', async (req, res) => {
    try {
      const userId = await resolveVerifiedReelsUserId(req);
      if (!userId) {
        return res.json({
          success: true,
          userId: null,
          data: emptyScriptWorkspace(),
          storage: 'isolated-empty',
        });
      }
      const raw = await readUserJson(userId, 'zeroedits-scripts', emptyScriptWorkspace());
      const workspace = {
        ...emptyScriptWorkspace(),
        ...(raw && typeof raw === 'object' ? raw : {}),
        settings: {
          ...emptyScriptWorkspace().settings,
          ...(raw?.settings && typeof raw.settings === 'object' ? raw.settings : {}),
        },
        savedScripts: Array.isArray(raw?.savedScripts) ? raw.savedScripts : [],
        taggedScriptIds: Array.isArray(raw?.taggedScriptIds) ? raw.taggedScriptIds : [],
      };
      return res.json({
        success: true,
        userId,
        data: workspace,
        storage: r2JsonReady() ? 'r2+disk' : 'disk',
      });
    } catch (err) {
      console.error('[EDITS-API] GET /zeroedits/scripts failed:', err.message);
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  router.put('/zeroedits/scripts', async (req, res) => {
    try {
      const userId = await resolveVerifiedReelsUserId(req);
      if (!userId) {
        return res.status(401).json({ success: false, error: 'Authenticated user required to save scripts.' });
      }
      const body = req.body?.workspace || req.body || {};
      const current = await readUserJson(userId, 'zeroedits-scripts', emptyScriptWorkspace());
      const next = {
        ...emptyScriptWorkspace(),
        ...(current && typeof current === 'object' ? current : {}),
        drafts: body.drafts && typeof body.drafts === 'object' ? body.drafts : (current?.drafts || {}),
        standaloneDraft: body.standaloneDraft !== undefined ? body.standaloneDraft : (current?.standaloneDraft || null),
        standaloneStory: typeof body.standaloneStory === 'string' ? body.standaloneStory : (current?.standaloneStory || ''),
        lockedDrafts: body.lockedDrafts && typeof body.lockedDrafts === 'object' ? body.lockedDrafts : (current?.lockedDrafts || {}),
        savedScripts: Array.isArray(body.savedScripts)
          ? body.savedScripts.slice(0, 120)
          : (Array.isArray(current?.savedScripts) ? current.savedScripts : []),
        taggedScriptIds: Array.isArray(body.taggedScriptIds)
          ? body.taggedScriptIds.slice(0, 30)
          : (Array.isArray(current?.taggedScriptIds) ? current.taggedScriptIds : []),
        settings: {
          ...emptyScriptWorkspace().settings,
          ...(current?.settings || {}),
          ...(body.settings && typeof body.settings === 'object' ? body.settings : {}),
        },
        updatedAt: new Date().toISOString(),
      };
      await writeUserJson(userId, 'zeroedits-scripts', next);
      return res.json({
        success: true,
        userId,
        savedCount: next.savedScripts.length,
        path: scriptsDbPath(userId),
        updatedAt: next.updatedAt,
      });
    } catch (err) {
      console.error('[EDITS-API] PUT /zeroedits/scripts failed:', err.message);
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  router.get('/meta/models', async (req, res) => {
    try {
      const apiKey = getModelApiKey();
      const baseUrl = getMetaBaseUrl();
      const r = await fetch(`${baseUrl}/models`, {
        headers: { Authorization: `Bearer ${apiKey}` },
      });
      const remote = r.ok ? await r.json() : null;
      return res.json({
        success: true,
        baseUrl,
        configuredModels: META_MODELS,
        remoteModels: remote?.data || Object.values(META_MODELS).map((id) => ({ id, owned_by: 'meta' })),
      });
    } catch (err) {
      return res.json({
        success: true,
        baseUrl: getMetaBaseUrl(),
        configuredModels: META_MODELS,
        remoteModels: Object.values(META_MODELS).map((id) => ({ id, owned_by: 'meta' })),
      });
    }
  });

  router.get('/studio/project', async (req, res) => {
    try {
      ensureDirs();
      const userId = await resolveVerifiedReelsUserId(req);
      if (!userId) {
        return res.json({ success: true, projects: [] });
      }
      const { id } = req.query;
      if (id !== undefined) {
        if (!isSafeProjectId(id)) {
          return res.status(400).json({ success: false, error: 'Invalid project id' });
        }
        const file = path.join(PROJECTS_DIR, `${id}.json`);
        if (!fs.existsSync(file)) {
          return res.status(404).json({ success: false, error: 'Project not found' });
        }
        const project = JSON.parse(fs.readFileSync(file, 'utf8'));
        if (project?.ownerUserId && cleanReelsUserId(project.ownerUserId) !== userId) {
          return res.status(403).json({ success: false, error: 'Forbidden' });
        }
        return res.json({ success: true, project });
      }

      if (!fs.existsSync(PROJECTS_INDEX_FILE)) {
        return res.json({ success: true, projects: [] });
      }

      const indexData = JSON.parse(fs.readFileSync(PROJECTS_INDEX_FILE, 'utf8'));
      const projects = [];
      for (const item of indexData.projects || []) {
        const file = path.join(PROJECTS_DIR, `${item.id}.json`);
        let proj = item;
        if (fs.existsSync(file)) {
          try {
            proj = JSON.parse(fs.readFileSync(file, 'utf8'));
          } catch {
            proj = item;
          }
        }
        if (proj?.ownerUserId && cleanReelsUserId(proj.ownerUserId) === userId) {
          projects.push(proj);
        }
      }
      projects.sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0));
      return res.json({ success: true, projects });
    } catch (err) {
      console.error('[EDITS-API] Failed to get projects:', err);
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  router.post('/studio/project', async (req, res) => {
    try {
      ensureDirs();
      const userId = await resolveVerifiedReelsUserId(req);
      if (!userId) {
        return res.status(401).json({ success: false, error: 'Authenticated user required to save project.' });
      }
      const body = req.body || {};
      if (!body.title || !body.formatType) {
        return res.status(400).json({ success: false, error: 'Missing title or formatType' });
      }

      if (body.id !== undefined && !isSafeProjectId(body.id)) {
        return res.status(400).json({ success: false, error: 'Invalid project id' });
      }
      const id = body.id || `proj-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
      const existingFile = path.join(PROJECTS_DIR, `${id}.json`);
      if (fs.existsSync(existingFile)) {
        try {
          const prevProj = JSON.parse(fs.readFileSync(existingFile, 'utf8'));
          if (prevProj?.ownerUserId && cleanReelsUserId(prevProj.ownerUserId) !== userId) {
            return res.status(403).json({ success: false, error: 'Forbidden' });
          }
        } catch (_) {}
      }
      const now = new Date().toISOString();

      const fullProject = {
        id,
        ownerUserId: userId,
        title: body.title,
        formatType: body.formatType,
        description: body.description || '',
        storyPrompt: body.storyPrompt || '',
        goal: body.goal || 'personal-brand',
        lockedMemory: {
          isToneLocked: Boolean(body.lockedMemory?.isToneLocked),
          tonality: body.lockedMemory?.tonality || 'punchy',
          toneBible: body.lockedMemory?.toneBible || '',
          isVoiceLocked: Boolean(body.lockedMemory?.isVoiceLocked),
          voice: body.lockedMemory?.voice || 'EN-IN',
          voiceSpeed: body.lockedMemory?.voiceSpeed ?? 1.0,
          voicePitch: body.lockedMemory?.voicePitch ?? 1.0,
          isTemplateLocked: Boolean(body.lockedMemory?.isTemplateLocked),
          template: body.lockedMemory?.template || 'cutout',
          templateStyleName: body.lockedMemory?.templateStyleName || '',
          visualRules: body.lockedMemory?.visualRules || '',
          aspectRatio: body.lockedMemory?.aspectRatio || '9:16',
        },
        seriesMeta: body.seriesMeta || undefined,
        databaseFileName: `${id}.md`,
        activityLog: [
          ...(Array.isArray(body.activityLog) ? body.activityLog : []),
          { timestamp: now, action: 'PROJECT_SAVED', details: `Saved project "${body.title}"` }
        ],
        createdAt: body.createdAt || now,
        updatedAt: now,
      };

      // Write project JSON & MD
      fs.writeFileSync(path.join(PROJECTS_DIR, `${id}.json`), JSON.stringify(fullProject, null, 2), 'utf8');

      // Update index
      let index = { projects: [] };
      if (fs.existsSync(PROJECTS_INDEX_FILE)) {
        try {
          index = JSON.parse(fs.readFileSync(PROJECTS_INDEX_FILE, 'utf8'));
        } catch (_) {}
      }
      index.projects = (index.projects || []).filter(p => p.id !== id);
      index.projects.unshift({
        id,
        ownerUserId: userId,
        title: fullProject.title,
        formatType: fullProject.formatType,
        updatedAt: now,
      });
      fs.writeFileSync(PROJECTS_INDEX_FILE, JSON.stringify(index, null, 2), 'utf8');

      return res.json({ success: true, project: fullProject });
    } catch (err) {
      console.error('[EDITS-API] Failed to save project:', err);
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  router.delete('/studio/project', async (req, res) => {
    try {
      const userId = await resolveVerifiedReelsUserId(req);
      if (!userId) {
        return res.status(401).json({ success: false, error: 'Authenticated user required.' });
      }
      const { id } = req.query;
      if (!isSafeProjectId(id)) {
        return res.status(400).json({ success: false, error: 'Invalid project id' });
      }
      const file = path.join(PROJECTS_DIR, `${id}.json`);
      if (fs.existsSync(file)) {
        try {
          const existing = JSON.parse(fs.readFileSync(file, 'utf8'));
          if (existing?.ownerUserId && cleanReelsUserId(existing.ownerUserId) !== userId) {
            return res.status(403).json({ success: false, error: 'Forbidden' });
          }
        } catch (_) {}
        fs.unlinkSync(file);
      }
      const mdFile = path.join(PROJECTS_DIR, `${id}.md`);
      if (fs.existsSync(mdFile)) fs.unlinkSync(mdFile);

      if (fs.existsSync(PROJECTS_INDEX_FILE)) {
        try {
          const index = JSON.parse(fs.readFileSync(PROJECTS_INDEX_FILE, 'utf8'));
          index.projects = (index.projects || []).filter(p => p.id !== id);
          fs.writeFileSync(PROJECTS_INDEX_FILE, JSON.stringify(index, null, 2), 'utf8');
        } catch (_) {}
      }
      return res.json({ success: true });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });


  router.get('/script-session', (req, res) => {
    const id = req.query.session || req.query.sessionId;
    if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]{1,160}$/.test(id)) return res.status(400).json({ error: 'Session required' });
    const session = getSession(id);
    if (!session) return res.status(404).json({ error: 'Recording session not found' });
    if (session.expiresAt && Date.now() > session.expiresAt && !session.hasVideo) {
      return res.status(410).json({ error: 'This phone link expired. Open a fresh phone link from Script Room.' });
    }
    res.set('Cache-Control', 'no-store');
    if (req.query.media === '1') return sendTake(session, res);
    const { mediaKey, creatorId, phoneUpload, takeNonce, ...visible } = session;
    return res.json({
      success: true,
      session: {
        ...visible,
        cuttingPace: visible.cuttingPace || 'fast',
        templateId: visible.templateId || 'storyExplainer',
      },
    });
  });

  router.post('/script-session', async (req, res) => {
    try {
      const { sessionId, title, beats, activeBeatIndex, status, cuttingPace, templateId } = req.body || {};
      const sid = sessionId || 'prem-live-session';
      if (typeof sid !== 'string' || !/^[a-zA-Z0-9_-]{1,160}$/.test(sid) || Object.hasOwn(Object.prototype, sid)) return res.sendStatus(400);
      const creator = req.headers.authorization && typeof deps.requireAuth === 'function' ? await deps.requireAuth(req) : null;
      const previous = getSession(sid);
      if (previous?.creatorId && previous.creatorId !== creator?.id) return res.sendStatus(403);
      const safePace = ['fast', 'normal', 'slow'].includes(cuttingPace)
        ? cuttingPace
        : previous?.cuttingPace;
      const safeTemplate = typeof templateId === 'string' && /^[a-zA-Z0-9_-]{2,40}$/.test(templateId.trim())
        ? templateId.trim()
        : previous?.templateId;
      const sessionData = {
        ...previous,
        creatorId: previous?.creatorId || creator?.id || null,
        expiresAt: previous?.expiresAt || Date.now() + 24 * 3600000,
        cloudExpiresAt: previous?.cloudExpiresAt || Date.now() + 3600000,
        sessionId: sid,
        title: title || 'Live Reel Session',
        beats: beats || [],
        activeBeatIndex: activeBeatIndex || 0,
        ...(safePace ? { cuttingPace: safePace } : {}),
        ...(safeTemplate ? { templateId: safeTemplate } : {}),
        status: previous?.hasVideo ? 'completed' : status || previous?.status || 'ready',
        updatedAt: new Date().toISOString(),
      };
      memorySessions.set(sid, sessionData);
      scheduleSessionsFlush();

      const { mediaKey, creatorId, phoneUpload, takeNonce, ...visible } = sessionData;
      return res.json({ success: true, session: visible });
    } catch (err) {
      return res.status(err?.status || 500).json({ success: false, error: err.message });
    }
  });

  router.get('/you/brand-profile', (req, res) => {
    try {
      if (fs.existsSync(CREATOR_CONTEXT_FILE)) {
        const data = JSON.parse(fs.readFileSync(CREATOR_CONTEXT_FILE, 'utf8'));
        return res.json({ success: true, data: data.brandProfile || data });
      }
      return res.json({
        success: true,
        data: {
          websiteUrl: 'https://zerolens.in',
          brandName: 'ZeroLens',
          tonality: 'editorial_warm',
          colors: ['#141414', '#ECEAE3', '#E4491B'],
        },
      });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  router.post('/you/brand-profile', async (req, res) => {
    try {
      const { url } = req.body || {};
      const targetUrl = url || 'https://zerolens.in';
      let aiProfile = null;
      try {
        const raw = await callMetaChat({
          model: 'muse-wonder-1.0',
          systemPrompt: 'Analyze a creator or brand URL and return ONLY valid JSON: {"title":"","description":"","tonality":"editorial_warm","colors":["#0A0B0E","#D5FF40","#FFFFFF","#14161D"]}',
          userPrompt: `Analyze brand identity and aesthetic for URL: ${targetUrl}`,
          maxTokens: 1024,
          reasoningEffort: 'low',
        });
        aiProfile = parseJsonFromText(raw);
      } catch (_) {}

      return res.json({
        success: true,
        data: {
          websiteUrl: targetUrl,
          title: aiProfile?.title || 'ZeroLens Editorial Studio',
          description: aiProfile?.description || 'High craft creator studio with tactile tonality and Meta AI director.',
          tonality: aiProfile?.tonality || 'editorial_warm',
          colors: Array.isArray(aiProfile?.colors) && aiProfile.colors.length ? aiProfile.colors : ['#0A0B0E', '#D5FF40', '#FFFFFF', '#14161D'],
          analyzedAt: new Date().toISOString(),
        },
      });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  router.get('/you/gallery-sync', (req, res) => {
    try {
      if (fs.existsSync(CREATOR_CONTEXT_FILE)) {
        const data = JSON.parse(fs.readFileSync(CREATOR_CONTEXT_FILE, 'utf8'));
        return res.json({ success: true, galleryClips: data.galleryClips || [] });
      }
      return res.json({ success: true, galleryClips: [] });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  router.post('/you/gallery-sync', (req, res) => {
    try {
      const { galleryClips } = req.body || {};
      let data = {};
      if (fs.existsSync(CREATOR_CONTEXT_FILE)) {
        try { data = JSON.parse(fs.readFileSync(CREATOR_CONTEXT_FILE, 'utf8')); } catch (_) {}
      }
      data.galleryClips = galleryClips || [];
      fs.writeFileSync(CREATOR_CONTEXT_FILE, JSON.stringify(data, null, 2), 'utf8');
      return res.json({ success: true, count: data.galleryClips.length });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  router.get('/you/voice-brain', (req, res) => {
    try {
      let rawBank = '';
      if (fs.existsSync(PERSONAL_MD_FILE)) {
        rawBank = fs.readFileSync(PERSONAL_MD_FILE, 'utf8');
      }
      return res.json({
        success: true,
        voiceNotes: rawBank,
        hasArchive: Boolean(rawBank),
      });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  router.post('/you/voice-brain', async (req, res) => {
    try {
      const { text, audioTranscript, title } = req.body || {};
      const note = text || audioTranscript || '';
      if (note && fs.existsSync(PERSONAL_MD_FILE)) {
        fs.appendFileSync(PERSONAL_MD_FILE, `\n\n### ${title || 'Captured Note'} (${new Date().toLocaleDateString()})\n${note}`, 'utf8');
      }

      let aiMem = null;
      if (note.trim()) {
        try {
          const raw = await callMetaChat({
            model: 'muse-wonder-1.0',
            systemPrompt: 'You are Zee, a personal story memory analyst. Return ONLY valid JSON: {"category":"insight","title":"","zeeAnalysis":"","followUpQuestion":"","emotionTone":"","tags":["","",""],"reelHookIdea":""}',
            userPrompt: `Creator note (${title || 'Untitled'}):\n${note}`,
            maxTokens: 1024,
            reasoningEffort: 'low',
          });
          aiMem = parseJsonFromText(raw);
        } catch (err) {
          console.warn('[EDITS-API] voice-brain Meta fallback:', err.message);
        }
      }

      return res.json({
        success: true,
        memory: {
          category: aiMem?.category || 'insight',
          title: aiMem?.title || title || 'Creator Story Moment',
          story: note,
          zeeAnalysis: aiMem?.zeeAnalysis || 'Perceptive insight into storytelling rhythm and personal voice.',
          followUpQuestion: aiMem?.followUpQuestion || 'How does this moment shape your core mission for this season?',
          emotionTone: aiMem?.emotionTone || 'Authentic and focused',
          tags: Array.isArray(aiMem?.tags) && aiMem.tags.length ? aiMem.tags : ['craft', 'director', 'story'],
          reelHookIdea: aiMem?.reelHookIdea || `Here is the one thing about ${title || 'creating'} that changed everything for me.`,
        },
      });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  router.get('/context-memory', async (req, res) => {
    try {
      ensureDirs();
      const userId = await resolveVerifiedReelsUserId(req);
      if (!userId) return res.json({ success: true, userId: null, snapshot: null });
      const snapshot = await readUserJson(userId, 'creator-context', null);
      return res.json({ success: true, userId, snapshot: snapshot || null });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  router.post('/context-memory', async (req, res) => {
    try {
      ensureDirs();
      const userId = await resolveVerifiedReelsUserId(req);
      if (!userId) return res.status(401).json({ success: false, error: 'Authenticated user required.' });
      const body = req.body || {};
      const snapshot = body.snapshot || body;
      await writeUserJson(userId, 'creator-context', snapshot);
      return res.json({ success: true, userId });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // ──────────────────────────────────────────────────────────────────────────
  // 12. Audio Transcription & Webhooks
  // ──────────────────────────────────────────────────────────────────────────
  router.post(['/script-brain/transcribe', '/transcribe-audio'], upload.single('audio'), async (req, res) => {
    const check = await validateUploadedMediaBeforeJob(req);
    if (!check.ok) return res.status(check.status || 400).json({ success: false, error: check.error });
    if (isAsyncJobRequest(req)) {
      return runAsyncEditsJob(req, res, 'transcribe', (jobReq, jobRes) =>
        handleTranscribeAudio(jobReq, jobRes, deps)
      );
    }
    return handleTranscribeAudio(req, res, deps);
  });

  router.get('/audio-uploads/:filename', async (req, res) => {
    const safeName = path.basename(String(req.params.filename || '')).replace(/[^a-zA-Z0-9._-]/g, '');
    if (!safeName) return res.status(400).end();
    const dir = path.join(process.cwd(), 'workspace', 'audio-uploads');
    const filePath = path.join(dir, safeName);
    const ext = path.extname(safeName).toLowerCase();
    const ct =
      ext === '.wav' ? 'audio/wav'
      : ext === '.m4a' || ext === '.mp4' ? 'audio/mp4'
      : ext === '.ogg' ? 'audio/ogg'
      : ext === '.webm' ? 'audio/webm'
      : 'audio/mpeg';
    if (!fs.existsSync(filePath) && storage?.isR2Configured?.() && typeof storage?.getPublicUrl === 'function') {
      try {
        const r2Res = await fetch(storage.getPublicUrl(`audio-uploads/${safeName}`));
        if (r2Res.ok) {
          fs.mkdirSync(dir, { recursive: true });
          fs.writeFileSync(filePath, Buffer.from(await r2Res.arrayBuffer()));
        }
      } catch (_) {}
    }
    if (!fs.existsSync(filePath)) return res.status(404).end();
    return streamFileWithRange(filePath, req, res, ct);
  });

  router.get('/whatsapp/webhook', (req, res) => {
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];
    if (challenge) return res.send(challenge);
    return res.json({ status: 'ok', connected: true });
  });

  router.post('/whatsapp/webhook', (req, res) => {
    return res.json({ success: true, received: true });
  });

  router.get('/r2', (req, res) => {
    return res.json({
      configured: Boolean(process.env.R2_ACCESS_KEY_ID && process.env.R2_SECRET_ACCESS_KEY),
      bucket: process.env.R2_BUCKET_NAME || 'zerolensbucket-cdn',
    });
  });

  // Issue a short-lived direct-to-R2 upload URL for large ZeroEdits videos.
  // Returning HTTP 200 with configured:false lets the client cleanly fall
  // back to multipart upload instead of logging a misleading 404.
  router.post('/r2', async (req, res) => {
    if (typeof storage?.createPrivateR2UploadUrl !== 'function') {
      return res.json({ configured: false, uploadUrl: null, key: null });
    }

    try {
      const safeFilename = (path.basename(String(req.body?.filename || 'upload.mp4')) || 'upload.mp4')
        .replace(/[^\w.-]+/g, '_');
      const safeUser = String(req.headers['x-user-id'] || 'guest').replace(/[^a-zA-Z0-9_-]/g, '_');
      const contentType = String(req.body?.contentType || 'video/mp4');
      const key = `zeroedits/uploads/${safeUser}/${Date.now()}-${crypto.randomBytes(6).toString('hex')}-${safeFilename}`;
      const uploadUrl = await storage.createPrivateR2UploadUrl({ key, contentType, expiresIn: 900 });
      return res.json({ configured: true, uploadUrl, key, expiresIn: 900 });
    } catch (err) {
      console.warn('[EDITS-API] R2 presigned upload unavailable, client will use multipart fallback:', err.message);
      return res.json({ configured: false, uploadUrl: null, key: null });
    }
  });

  return router;
}
