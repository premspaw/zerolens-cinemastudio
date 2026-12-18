import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { MAX_EDIT_TABLE_CLIPS, MAX_EDIT_TABLE_TOTAL_BYTES, concatAndNormalizeClips } from './editTableMediaHelpers.js';
import { startEditTableAsyncJob } from './editTableJobs.js';
import {
  buildRunProxyKey,
  cleanupRedundantRawR2Keys,
  ensureLocalRawVideoFromR2,
  sanitizeRunId,
  sanitizeUserId,
  uploadLocalVideoToR2,
  withFfmpegSlot,
  writeEditTableRunState,
} from './editTableR2Store.js';

const activeAppends = new Set();

export function mountEditTableAppendRoute(router, { runsRoot, tableUpload }) {
  router.post('/edit-table/append', tableUpload.array('videos', MAX_EDIT_TABLE_CLIPS), async (req, res) => {
    const files = Array.isArray(req.files) ? req.files : [];
    const runId = sanitizeRunId(req.body?.runId);
    const userId = sanitizeUserId(req.body?.userId);
    const runFolder = path.join(runsRoot, runId);
    const statePath = path.join(runFolder, 'edit_table.json');
    const cleanupUploads = () => {
      for (const file of files) {
        try { fs.rmSync(file.path, { force: true }); } catch {}
      }
    };
    try {
      if (!runId || !fs.existsSync(statePath) || !files.length) {
        throw Object.assign(new Error('Timeline project or new clip was not found.'), { status: 404 });
      }
      const initialState = JSON.parse(fs.readFileSync(statePath, 'utf8'));
      if (initialState.rawLibraryOnly || sanitizeUserId(initialState.userId) !== userId) {
        throw Object.assign(new Error('Timeline project was not found.'), { status: 404 });
      }
      if ((initialState.sourceClips?.length || 0) + files.length > MAX_EDIT_TABLE_CLIPS) {
        throw Object.assign(new Error('A timeline can contain up to five source clips.'), { status: 400 });
      }
      if (files.reduce((sum, file) => sum + (Number(file.size) || 0), 0) > MAX_EDIT_TABLE_TOTAL_BYTES) {
        throw Object.assign(new Error('New clips exceed the 500 MB upload limit.'), { status: 413 });
      }
      if (activeAppends.has(runId)) {
        throw Object.assign(new Error('Another clip is already being added to this timeline.'), { status: 409 });
      }
      activeAppends.add(runId);
      let scheduled = false;
      try {
        const job = await startEditTableAsyncJob({
          kind: 'append', runId, userId, initialStep: 'Adding raw clips to the timeline...',
          work: async (report) => {
            const rawPath = path.join(runFolder, 'raw_video.mp4');
            const oldCopy = path.join(runFolder, `append-original-${crypto.randomUUID()}.mp4`);
            const combinedPath = path.join(runFolder, `append-combined-${crypto.randomUUID()}.mp4`);
            try {
              await report(10, 'Preparing existing timeline video...');
              if (!fs.existsSync(rawPath)) await ensureLocalRawVideoFromR2({ runFolder, rawVideoPath: rawPath });
              if (!fs.existsSync(rawPath)) throw new Error('Existing timeline video is unavailable.');
              fs.copyFileSync(rawPath, oldCopy);
              await report(30, 'Joining the selected raw clips...');
              const merged = await withFfmpegSlot(() => concatAndNormalizeClips({
                files: [{ path: oldCopy, originalname: 'Existing timeline.mp4' }, ...files],
                outputPath: combinedPath,
              }));
              const existingSources = Array.isArray(initialState.sourceClips) ? initialState.sourceClips : [];
              const addedSources = merged.sourceClips.slice(1).map((source, index) => ({
                ...source,
                id: `src-${existingSources.length + index + 1}`,
              }));
              const addedClips = addedSources.map((source) => ({
                id: `clip-${crypto.randomUUID()}`,
                sourceId: source.id,
                label: source.name,
                rawStart: source.rawStart,
                rawEnd: source.rawEnd,
                playbackRate: 1,
                zoom: 1,
                enabled: true,
              }));
              await report(80, 'Saving the expanded timeline source...');
              const oldKeys = [initialState.r2ProxyKey, ...(initialState.r2RawKeys || [])].filter(Boolean);
              const proxy = await uploadLocalVideoToR2({
                filePath: combinedPath,
                r2Key: buildRunProxyKey(userId, runId),
              }).catch(() => null);
              if (oldKeys.length && !proxy?.r2Key) throw new Error('Could not save the expanded video to cloud storage.');
              fs.renameSync(combinedPath, rawPath);
              fs.rmSync(path.join(runFolder, 'speaker_cutout.webm'), { force: true });
              const nextState = {
                ...initialState,
                speakerCutoutUrl: null,
                metadata: { ...initialState.metadata, duration: merged.totalDuration, width: merged.width, height: merged.height, fps: merged.fps, hasAudio: merged.hasAudio },
                sourceClips: [...existingSources, ...addedSources],
                clips: [...(initialState.clips || []), ...addedClips],
                audioSyncComplete: false,
                editorialCuts: [],
                silences: [],
                privateRawKey: null,
                r2ProxyKey: proxy?.r2Key || null,
                r2ProxyUrl: proxy?.publicUrl || null,
                r2RawKeys: [],
              };
              writeEditTableRunState(runFolder, nextState);
              await cleanupRedundantRawR2Keys(oldKeys.filter((key) => key !== proxy?.r2Key)).catch(() => {});
              await report(100, 'Raw clips added to the timeline.');
              return {
                success: true, runId,
                rawVideoUrl: `/api/edit-table/asset/${runId}/raw_video.mp4`,
                metadata: nextState.metadata,
                sourceClips: nextState.sourceClips,
                addedClips,
              };
            } finally {
              try { fs.rmSync(oldCopy, { force: true }); } catch {}
              try { fs.rmSync(combinedPath, { force: true }); } catch {}
              cleanupUploads();
              activeAppends.delete(runId);
            }
          },
        });
        scheduled = true;
        return res.status(202).json({ success: true, async: true, jobId: job.jobId, runId });
      } finally {
        if (!scheduled) activeAppends.delete(runId);
      }
    } catch (err) {
      cleanupUploads();
      return res.status(err?.status || 500).json({ success: false, error: err?.message || 'Could not add clips to the timeline.' });
    }
  });
}
