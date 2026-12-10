import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { MAX_EDIT_TABLE_CLIPS, MAX_EDIT_TABLE_DURATION_SEC, MAX_EDIT_TABLE_TOTAL_BYTES } from './editTableMediaHelpers.js';
import {
  buildUserUploadPrefix,
  cleanupRedundantRawR2Keys,
  createEditTablePresignedUploads,
  downloadR2KeyToFile,
  sanitizeRunId,
  sanitizeUserId,
  writeEditTableRunState,
} from './editTableR2Store.js';

const cleanName = (value, fallback) => path.basename(String(value || fallback)).slice(0, 180) || fallback;
const safeDuration = (value) => Math.min(300, Math.max(0.1, Number(value) || 0.1));

function publicClip(clip) {
  return {
    id: clip.id,
    name: clip.name,
    duration: clip.duration,
    rawStart: 0,
    rawEnd: clip.duration,
    sizeBytes: clip.sizeBytes,
    hasAudio: clip.hasAudio !== false,
  };
}

function writeLibraryState(runFolder, runId, userId, clips) {
  const durations = clips.map((clip) => clip.duration);
  const state = {
    runId,
    userId,
    createdAt: new Date().toISOString(),
    rawLibraryOnly: true,
    r2RawKeys: clips.map((clip) => clip.r2Key).filter(Boolean),
    sourceClips: clips,
    clips: [],
    words: [],
    metadata: {
      duration: durations.reduce((sum, duration) => sum + duration, 0),
      width: Number(clips[0]?.width) || 1080,
      height: Number(clips[0]?.height) || 1920,
      hasAudio: true,
    },
  };
  writeEditTableRunState(runFolder, state);
  return state;
}

async function pruneRawLibrary(runsRoot, userId) {
  const entries = fs.existsSync(runsRoot) ? fs.readdirSync(runsRoot, { withFileTypes: true }) : [];
  const runs = entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => {
      const folder = path.join(runsRoot, entry.name);
      const statePath = path.join(folder, 'edit_table.json');
      if (!fs.existsSync(statePath)) return null;
      try {
        const state = JSON.parse(fs.readFileSync(statePath, 'utf8'));
        if (!state.rawLibraryOnly || sanitizeUserId(state.userId) !== userId) return null;
        return { folder, statePath, state, updatedAt: fs.statSync(statePath).mtimeMs };
      } catch { return null; }
    })
    .filter(Boolean)
    .sort((a, b) => b.updatedAt - a.updatedAt);

  const keep = new Set();
  for (const run of runs) {
    for (const clip of run.state.sourceClips || []) {
      if (keep.size < 5) keep.add(`${run.state.runId}:${clip.id}`);
    }
  }

  for (const run of runs) {
    const retained = [];
    const removed = [];
    for (const clip of run.state.sourceClips || []) {
      (keep.has(`${run.state.runId}:${clip.id}`) ? retained : removed).push(clip);
    }
    if (!removed.length) continue;
    await cleanupRedundantRawR2Keys(removed.map((clip) => clip.r2Key).filter(Boolean));
    for (const clip of removed) {
      if (clip.localFileName) fs.rmSync(path.join(run.folder, path.basename(clip.localFileName)), { force: true });
    }
    if (retained.length) {
      run.state.sourceClips = retained;
      run.state.r2RawKeys = retained.map((clip) => clip.r2Key).filter(Boolean);
      writeEditTableRunState(run.folder, run.state);
    } else {
      fs.rmSync(run.folder, { recursive: true, force: true });
    }
  }
}

export function mountEditTableLibraryRoutes(router, { runsRoot, tableUpload }) {
  router.post('/edit-table/r2-presign', async (req, res) => {
    try {
      const result = await createEditTablePresignedUploads({ userId: req.body?.userId, files: req.body?.files || [] });
      return res.json({ success: true, ...result });
    } catch (err) {
      console.error('[EDIT_TABLE_R2_PRESIGN_ERROR]:', err);
      const status = Number(err?.status) || 500;
      return res.status(status).json({ success: false, error: status >= 500 ? 'Cloud video upload is temporarily unavailable.' : (err?.message || 'Presign failed') });
    }
  });

  router.post('/edit-table/library-register', async (req, res) => {
    try {
      const userId = sanitizeUserId(req.body?.userId);
      const runId = sanitizeRunId(req.body?.runId);
      const suppliedClips = Array.isArray(req.body?.sourceClips) ? req.body.sourceClips.slice(0, MAX_EDIT_TABLE_CLIPS) : [];
      if (!runId || !suppliedClips.length) return res.status(400).json({ success: false, error: 'No raw clips were provided.' });
      const rawPrefix = `${buildUserUploadPrefix(userId)}${runId}/raw/`;
      const clips = suppliedClips.map((clip, index) => {
        const r2Key = String(clip.r2Key || '');
        if (!r2Key.startsWith(rawPrefix)) throw Object.assign(new Error('Invalid raw upload key scope.'), { status: 403 });
        const duration = safeDuration(clip.duration);
        return {
          id: `src-${index + 1}`,
          name: cleanName(clip.name, `Raw clip ${index + 1}`),
          duration,
          rawStart: 0,
          rawEnd: duration,
          sizeBytes: Math.max(0, Number(clip.sizeBytes) || 0),
          width: Math.max(1, Number(clip.width) || 1080),
          height: Math.max(1, Number(clip.height) || 1920),
          hasAudio: true,
          r2Key,
          publicUrl: String(clip.publicUrl || ''),
        };
      });
      if (clips.reduce((sum, clip) => sum + clip.duration, 0) > MAX_EDIT_TABLE_DURATION_SEC) {
        await cleanupRedundantRawR2Keys(clips.map((clip) => clip.r2Key));
        return res.status(400).json({ success: false, error: 'Raw clip library uploads can total up to 5 minutes at a time.' });
      }
      const runFolder = path.join(runsRoot, runId);
      fs.mkdirSync(runFolder, { recursive: true });
      writeLibraryState(runFolder, runId, userId, clips);
      await pruneRawLibrary(runsRoot, userId);
      return res.json({ success: true, runId, sourceClips: clips.map(publicClip) });
    } catch (err) {
      const status = Number(err?.status) || 500;
      return res.status(status).json({ success: false, error: status >= 500 ? 'Could not save raw clips to the library.' : err.message });
    }
  });

  router.post('/edit-table/library-upload', tableUpload.array('videos', MAX_EDIT_TABLE_CLIPS), async (req, res) => {
    const files = Array.isArray(req.files) ? req.files : [];
    const userId = sanitizeUserId(req.body?.userId);
    const runId = `et-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
    const runFolder = path.join(runsRoot, runId);
    try {
      const metadata = JSON.parse(req.body?.sourceMetadata || '[]');
      if (!files.length || metadata.length !== files.length) {
        return res.status(400).json({ success: false, error: 'Video metadata did not match the uploaded clips.' });
      }
      if (files.reduce((sum, file) => sum + (Number(file.size) || 0), 0) > MAX_EDIT_TABLE_TOTAL_BYTES) {
        return res.status(413).json({ success: false, error: 'Total upload exceeds the 500 MB limit.' });
      }
      fs.mkdirSync(runFolder, { recursive: true });
      const clips = files.map((file, index) => {
        const item = metadata[index] || {};
        const duration = safeDuration(item.duration);
        const localFileName = `library_source_${index + 1}${path.extname(file.originalname || '.mp4').replace(/[^.a-zA-Z0-9]/g, '').slice(0, 8) || '.mp4'}`;
        fs.copyFileSync(file.path, path.join(runFolder, localFileName));
        return {
          id: `src-${index + 1}`,
          name: cleanName(file.originalname, `Raw clip ${index + 1}`),
          duration,
          rawStart: 0,
          rawEnd: duration,
          sizeBytes: Number(file.size) || Number(item.sizeBytes) || 0,
          width: Math.max(1, Number(item.width) || 1080),
          height: Math.max(1, Number(item.height) || 1920),
          hasAudio: true,
          localFileName,
        };
      });
      if (clips.reduce((sum, clip) => sum + clip.duration, 0) > MAX_EDIT_TABLE_DURATION_SEC) {
        fs.rmSync(runFolder, { recursive: true, force: true });
        return res.status(400).json({ success: false, error: 'Raw clip library uploads can total up to 5 minutes at a time.' });
      }
      writeLibraryState(runFolder, runId, userId, clips);
      await pruneRawLibrary(runsRoot, userId);
      return res.json({ success: true, runId, sourceClips: clips.map(publicClip) });
    } catch (err) {
      fs.rmSync(runFolder, { recursive: true, force: true });
      return res.status(400).json({ success: false, error: err?.message || 'Could not save raw clips to the library.' });
    } finally {
      for (const file of files) fs.rmSync(file.path, { force: true });
    }
  });

  router.post('/edit-table/library-clip/open', async (req, res) => {
    try {
      const userId = sanitizeUserId(req.body?.userId);
      const libraryRunId = sanitizeRunId(req.body?.runId);
      const sourceClipId = String(req.body?.sourceClipId || '').slice(0, 64);
      const libraryFolder = path.join(runsRoot, libraryRunId);
      const statePath = path.join(libraryFolder, 'edit_table.json');
      if (!libraryRunId || !fs.existsSync(statePath)) return res.status(404).json({ success: false, error: 'Saved raw clip was not found.' });
      const libraryState = JSON.parse(fs.readFileSync(statePath, 'utf8'));
      if (!libraryState.rawLibraryOnly || sanitizeUserId(libraryState.userId) !== userId) {
        return res.status(404).json({ success: false, error: 'Saved raw clip was not found.' });
      }
      const source = (libraryState.sourceClips || []).find((clip) => clip.id === sourceClipId);
      if (!source) return res.status(404).json({ success: false, error: 'Saved raw clip was not found.' });

      const runId = `et-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
      const runFolder = path.join(runsRoot, runId);
      fs.mkdirSync(runFolder, { recursive: true });
      const rawVideoPath = path.join(runFolder, 'raw_video.mp4');
      if (source.localFileName) {
        fs.copyFileSync(path.join(libraryFolder, path.basename(source.localFileName)), rawVideoPath);
      } else if (!source.publicUrl && source.r2Key) {
        await downloadR2KeyToFile(source.r2Key, rawVideoPath);
      } else if (!source.r2Key) {
        return res.status(404).json({ success: false, error: 'Raw clip storage is no longer available.' });
      }

      const clip = publicClip(source);
      const duration = clip.duration;
      const state = {
        runId,
        userId,
        createdAt: new Date().toISOString(),
        r2ProxyKey: source.r2Key || null,
        r2ProxyUrl: source.publicUrl || null,
        r2RawKeys: [],
        metadata: { duration, width: source.width || 1080, height: source.height || 1920, hasAudio: source.hasAudio !== false },
        sourceClips: [clip],
        clips: [{ id: `clip-${source.id}`, sourceId: source.id, label: source.name, rawStart: 0, rawEnd: duration, playbackRate: 1, zoom: 1, enabled: true }],
        words: [],
        silences: [],
        editorialCuts: [],
        capsuleMotion: null,
      };
      writeEditTableRunState(runFolder, state);

      const remaining = (libraryState.sourceClips || []).filter((item) => item.id !== sourceClipId);
      if (source.localFileName) fs.rmSync(path.join(libraryFolder, path.basename(source.localFileName)), { force: true });
      if (remaining.length) {
        libraryState.sourceClips = remaining;
        libraryState.r2RawKeys = remaining.map((item) => item.r2Key).filter(Boolean);
        writeEditTableRunState(libraryFolder, libraryState);
      } else {
        fs.rmSync(libraryFolder, { recursive: true, force: true });
      }

      return res.json({
        success: true,
        runId,
        rawVideoUrl: source.publicUrl || `/api/edit-table/asset/${runId}/raw_video.mp4`,
        editTableState: state,
      });
    } catch (err) {
      console.error('[EDIT_TABLE_LIBRARY_OPEN_ERROR]:', err);
      return res.status(500).json({ success: false, error: 'Could not open this raw clip on the timeline.' });
    }
  });

  router.post('/edit-table/library-clip/discard', async (req, res) => {
    try {
      const userId = sanitizeUserId(req.body?.userId);
      const runId = sanitizeRunId(req.body?.runId);
      const sourceClipId = String(req.body?.sourceClipId || '').slice(0, 64);
      const runFolder = path.join(runsRoot, runId);
      const statePath = path.join(runFolder, 'edit_table.json');
      if (!runId || !fs.existsSync(statePath)) return res.status(404).json({ success: false, error: 'Saved raw clip was not found.' });
      const state = JSON.parse(fs.readFileSync(statePath, 'utf8'));
      if (!state.rawLibraryOnly || sanitizeUserId(state.userId) !== userId) {
        return res.status(404).json({ success: false, error: 'Saved raw clip was not found.' });
      }
      const removed = (state.sourceClips || []).find((clip) => clip.id === sourceClipId);
      if (!removed) return res.status(404).json({ success: false, error: 'Saved raw clip was not found.' });
      await cleanupRedundantRawR2Keys([removed.r2Key].filter(Boolean));
      if (removed.localFileName) fs.rmSync(path.join(runFolder, path.basename(removed.localFileName)), { force: true });
      state.sourceClips = state.sourceClips.filter((clip) => clip.id !== sourceClipId);
      state.r2RawKeys = state.sourceClips.map((clip) => clip.r2Key).filter(Boolean);
      if (state.sourceClips.length) writeEditTableRunState(runFolder, state);
      else fs.rmSync(runFolder, { recursive: true, force: true });
      return res.json({ success: true });
    } catch (err) {
      console.error('[EDIT_TABLE_LIBRARY_DISCARD_ERROR]:', err);
      return res.status(500).json({ success: false, error: 'Could not remove this raw clip from the library.' });
    }
  });
}
