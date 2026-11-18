import express from 'express';

export function createScriptTrainingRouter(ctx, trainingStore) {
  const router = express.Router();
  const {
    deps, storage, consumeCredits, upload, EDITS_ASYNC_JOBS, isAsyncJobRequest, runAsyncEditsJob,
    STORYBANK_DIR, PROJECTS_DIR, PROJECTS_INDEX_FILE, SESSIONS_FILE, CREATOR_CONTEXT_FILE, PERSONAL_MD_FILE, USER_JSON_DIR, RUNS_ROOT,
    ensureDirs, cleanReelsUserId, reelsUserId, resolveVerifiedReelsUserId, isSafeProjectId, reelsDbPath, scriptsDbPath,
    r2JsonReady, userDiskFile, readUserJson, writeUserJson, sanitizeAndFilterReels, readUserReels,
    DEFAULT_META_API_KEY, META_MODELS, getMetaBaseUrl, getModelApiKey, callMetaChat, parseJsonFromText,
    memorySessions, scheduleSessionsFlush, getSession, sendTake,
  } = ctx;
  const {
    TRAINING_FILE, SERIES_FILE, emptyTraining, loadTraining, saveTraining,
    wordsOf, sentencesOf, analyzeVoiceProfile, scoreByTask, pickExamples, chunkDocText, pickDocChunks,
    loadSeriesStore, saveSeriesStore, loadFilmStorytellerSkillText,
  } = trainingStore;

  router.get('/script-training', async (req, res) => {
    const userId = reelsUserId(req);
    const t = await loadTraining(userId);
    return res.json({
      success: true,
      userId,
      examples: t.examples,
      docs: t.docs.map(d => ({ ...d, content: undefined, chars: (d.content || '').length })),
      lessons: t.lessons.slice(-30),
      profile: t.profile,
      activeTemplate: t.activeTemplate || 'creator-voice',
      activeSkills: t.activeSkills || ['film-storyteller', 'creator-voice'],
      updatedAt: t.updatedAt,
    });
  });

  router.post('/script-training/settings', async (req, res) => {
    try {
      const userId = reelsUserId(req);
      const t = await loadTraining(userId);
      if (req.body?.activeTemplate) {
        t.activeTemplate = req.body.activeTemplate === 'film-writer' ? 'film-writer' : 'creator-voice';
      }
      if (Array.isArray(req.body?.activeSkills)) {
        t.activeSkills = req.body.activeSkills;
      }
      await saveTraining(t, userId);
      return res.json({ success: true, userId, activeTemplate: t.activeTemplate, activeSkills: t.activeSkills });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  router.post('/script-training/examples', async (req, res) => {
    try {
      const userId = reelsUserId(req);
      const t = await loadTraining(userId);
      const incoming = [];
      const addOne = (title, script, topic = '', notes = '') => {
        const clean = String(script || '').trim();
        if (clean.length < 20) return;
        incoming.push({ id: `ex-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, title: String(title || clean.split('\n')[0] || 'My script').slice(0, 140), topic: String(topic || '').slice(0, 200), script: clean.slice(0, 20000), notes: String(notes || '').slice(0, 1000), createdAt: new Date().toISOString() });
      };
      if (Array.isArray(req.body?.examples)) req.body.examples.forEach(e => addOne(e.title, e.script || e.text, e.topic, e.notes));
      else if (req.body?.text) String(req.body.text).split(/\n\s*(?:---|\*\*\*|##)\s*\n/).forEach((chunk, i) => addOne(req.body.title ? `${req.body.title} ${i + 1}` : '', chunk));
      else addOne(req.body?.title, req.body?.script, req.body?.topic, req.body?.notes);
      if (!incoming.length) return res.status(400).json({ success: false, error: 'Paste a script of at least a few lines.' });
      t.examples = [...incoming, ...t.examples].slice(0, 300);
      t.profile = analyzeVoiceProfile(t.examples, t.docs, t.lessons);
      await saveTraining(t, userId);
      return res.json({ success: true, userId, added: incoming.length, total: t.examples.length, profile: t.profile });
    } catch (err) { return res.status(500).json({ success: false, error: err.message }); }
  });

  router.post('/script-training/docs', async (req, res) => {
    try {
      const userId = reelsUserId(req);
      const name = String(req.body?.name || 'Knowledge doc').slice(0, 160);
      const content = String(req.body?.content || '').trim();
      if (content.length < 40) return res.status(400).json({ success: false, error: 'That document looks empty — paste or upload a .txt / .md file with your script knowledge.' });
      const t = await loadTraining(userId);
      const doc = { id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, name, content: content.slice(0, 200000), createdAt: new Date().toISOString() };
      t.docs = [doc, ...t.docs].slice(0, 50);
      t.profile = analyzeVoiceProfile(t.examples, t.docs, t.lessons);
      await saveTraining(t, userId);
      return res.json({ success: true, userId, doc: { id: doc.id, name: doc.name, chars: doc.content.length }, total: t.docs.length, profile: t.profile });
    } catch (err) { return res.status(500).json({ success: false, error: err.message }); }
  });

  router.post('/script-training/lessons', async (req, res) => {
    try {
      const userId = reelsUserId(req);
      const before = String(req.body?.before || '').slice(0, 20000);
      const after = String(req.body?.after || '').slice(0, 20000);
      if (!after.trim() || before === after) return res.json({ success: true, learned: false });
      const t = await loadTraining(userId);
      t.lessons = [...t.lessons, { id: `les-${Date.now()}`, before, after, note: String(req.body?.note || 'Creator edited the script — future drafts should follow the edited version.').slice(0, 500), createdAt: new Date().toISOString() }].slice(-100);
      t.profile = analyzeVoiceProfile(t.examples, t.docs, t.lessons);
      await saveTraining(t, userId);
      return res.json({ success: true, userId, learned: true, lessons: t.lessons.length, profile: t.profile });
    } catch (err) { return res.status(500).json({ success: false, error: err.message }); }
  });

  router.delete('/script-training/:kind/:id', async (req, res) => {
    const userId = reelsUserId(req);
    const t = await loadTraining(userId);
    if (req.params.kind === 'examples') t.examples = t.examples.filter(e => e.id !== req.params.id);
    if (req.params.kind === 'docs') t.docs = t.docs.filter(d => d.id !== req.params.id);
    t.profile = analyzeVoiceProfile(t.examples, t.docs, t.lessons);
    await saveTraining(t, userId);
    return res.json({ success: true, userId, profile: t.profile });
  });

  router.post('/script-training/analyze', async (req, res) => {
    const userId = reelsUserId(req);
    const t = await loadTraining(userId);
    t.profile = analyzeVoiceProfile(t.examples, t.docs, t.lessons);
    await saveTraining(t, userId);
    if (!t.profile) return res.status(400).json({ success: false, error: 'Add at least one of your own scripts first — Z needs your words to learn your voice.' });
    return res.json({ success: true, userId, profile: t.profile });
  });

  router.get('/script-skills', (req, res) => {
    const skillText = loadFilmStorytellerSkillText();
    return res.json({
      success: true,
      skills: [
        {
          id: 'film-writer',
          skillName: 'film-storyteller',
          name: 'Film Writer',
          description: 'Develop and write original scripts for films, documentaries, episodic series, YouTube videos, and short-form storytelling with continuity, claim ledgers, and scene screenplays.',
          loaded: Boolean(skillText),
          formats: ['film', 'documentary', 'youtube', 'short_form'],
          deliveries: ['standalone', 'series'],
          deliverables: ['full_script', 'outline', 'treatment', 'concept', 'episode_plan', 'series_bible', 'revision'],
          operations: ['develop', 'outline', 'draft', 'revise', 'critique'],
        },
        {
          id: 'creator-voice',
          skillName: 'creator-voice',
          name: 'Creator Voice (Z)',
          description: 'Personal short-form spoken scripts trained on your memories, hooks, and natural speaking cadence.',
          loaded: true,
          formats: ['short_form'],
          deliveries: ['standalone'],
          deliverables: ['full_script', 'revision'],
          operations: ['draft', 'revise'],
        },
      ],
    });
  });

  router.get('/script-series', async (req, res) => {
    const userId = reelsUserId(req);
    const series = await loadSeriesStore(userId);
    return res.json({ success: true, userId, series });
  });

  router.post('/script-series', async (req, res) => {
    try {
      const userId = reelsUserId(req);
      const body = req.body || {};
      const list = await loadSeriesStore(userId);
      const id = String(body.id || `ser-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
      const existingIdx = list.findIndex((s) => s.id === id);
      const base = existingIdx >= 0 ? list[existingIdx] : {
        id,
        title: 'Untitled Series',
        format: 'film',
        genre: 'Drama',
        logline: '',
        storyEngine: '',
        seasonArc: '',
        worldRules: '',
        totalPlannedEpisodes: 6,
        characters: [],
        continuity: {
          established_facts: [],
          changes: [],
          unresolved_threads: [],
          episode_payoff: '',
          season_progression: '',
        },
        episodes: [],
        createdAt: new Date().toISOString(),
      };
      const updated = {
        ...base,
        title: String(body.title ?? base.title).slice(0, 180),
        format: ['film', 'documentary', 'youtube', 'short_form'].includes(body.format) ? body.format : base.format,
        genre: String(body.genre ?? base.genre).slice(0, 120),
        logline: String(body.logline ?? base.logline).slice(0, 1000),
        storyEngine: String(body.storyEngine ?? base.storyEngine).slice(0, 1000),
        seasonArc: String(body.seasonArc ?? base.seasonArc).slice(0, 1500),
        worldRules: String(body.worldRules ?? base.worldRules).slice(0, 1500),
        totalPlannedEpisodes: Math.max(1, Math.min(20, Number(body.totalPlannedEpisodes || base.totalPlannedEpisodes) || 6)),
        characters: Array.isArray(body.characters) ? body.characters : base.characters,
        continuity: body.continuity && typeof body.continuity === 'object' ? {
          established_facts: Array.isArray(body.continuity.established_facts) ? body.continuity.established_facts : (base.continuity?.established_facts || []),
          changes: Array.isArray(body.continuity.changes) ? body.continuity.changes : (base.continuity?.changes || []),
          unresolved_threads: Array.isArray(body.continuity.unresolved_threads) ? body.continuity.unresolved_threads : (base.continuity?.unresolved_threads || []),
          episode_payoff: String(body.continuity.episode_payoff ?? base.continuity?.episode_payoff ?? ''),
          season_progression: String(body.continuity.season_progression ?? base.continuity?.season_progression ?? ''),
        } : base.continuity,
        episodes: Array.isArray(body.episodes) ? body.episodes : base.episodes,
        updatedAt: new Date().toISOString(),
      };
      if (existingIdx >= 0) list[existingIdx] = updated;
      else list.unshift(updated);
      await saveSeriesStore(list.slice(0, 50), userId);
      return res.json({ success: true, userId, series: updated, allSeries: list.slice(0, 50) });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  router.delete('/script-series/:id', async (req, res) => {
    const userId = reelsUserId(req);
    const list = (await loadSeriesStore(userId)).filter((s) => s.id !== req.params.id);
    await saveSeriesStore(list, userId);
    return res.json({ success: true, userId, series: list });
  });


  return router;
}
