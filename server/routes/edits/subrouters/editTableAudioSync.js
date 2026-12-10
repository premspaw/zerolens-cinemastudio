import fs from 'node:fs';
import path from 'node:path';
import { transcribeWords } from '../../../pipeline-b/media/wordTranscriber.js';
import { detectFfmpegSilences } from './editTableMediaHelpers.js';
import { detectEditorialWordCuts } from './editTableVideoUseSkills.js';
import { startEditTableAsyncJob } from './editTableJobs.js';
import { ensureLocalRawVideoFromR2, sanitizeRunId, sanitizeUserId, writeEditTableRunState } from './editTableR2Store.js';

export function mountEditTableAudioSyncRoute(router, runsRoot) {
  router.post('/edit-table/sync-audio-captions', async (req, res) => {
    try {
      const runId = sanitizeRunId(req.body?.runId);
      const userId = sanitizeUserId(req.body?.userId);
      const runFolder = path.join(runsRoot, runId);
      const statePath = path.join(runFolder, 'edit_table.json');
      if (!runId || !fs.existsSync(statePath)) {
        return res.status(404).json({ success: false, error: 'Timeline project was not found.' });
      }
      const initialState = JSON.parse(fs.readFileSync(statePath, 'utf8'));
      if (sanitizeUserId(initialState.userId) !== userId) {
        return res.status(404).json({ success: false, error: 'Timeline project was not found.' });
      }
      if (initialState.audioSyncComplete && req.body?.force !== true) {
        return res.json({ success: true, alreadySynced: true, words: initialState.words || [], silences: initialState.silences || [], editorialCuts: initialState.editorialCuts || [] });
      }

      const job = await startEditTableAsyncJob({
        kind: 'audio-caption-sync',
        runId,
        userId,
        initialStep: 'Queued audio and caption sync...',
        work: async (report) => {
          const rawVideoPath = path.join(runFolder, 'raw_video.mp4');
          await report(15, 'Preparing the timeline audio...');
          if (!fs.existsSync(rawVideoPath)) {
            await ensureLocalRawVideoFromR2({ runFolder, rawVideoPath });
          }
          if (!fs.existsSync(rawVideoPath)) {
            throw Object.assign(new Error('Timeline source audio was not found.'), { status: 404 });
          }

          let words = [];
          let silences = [];
          if (initialState.metadata?.hasAudio !== false) {
            await report(30, 'Transcribing speech and finding audio pauses...');
            const [asrResult, detectedSilences] = await Promise.all([
              transcribeWords({ videoPath: rawVideoPath, runDir: runFolder }),
              detectFfmpegSilences(rawVideoPath),
            ]);
            words = Array.isArray(asrResult?.words) ? asrResult.words : [];
            silences = Array.isArray(detectedSilences) ? detectedSilences : [];
          }

          const duration = Number(initialState.metadata?.duration) || 0;
          const editorialCuts = detectEditorialWordCuts(words, silences, duration);
          const state = {
            ...initialState,
            audioSyncComplete: true,
            audioSyncUpdatedAt: new Date().toISOString(),
            words,
            silences,
            editorialCuts,
          };
          await report(92, 'Saving synchronized words and audio markers...');
          writeEditTableRunState(runFolder, state);
          return { success: true, runId, words, silences, editorialCuts };
        },
      });
      return res.status(202).json({ success: true, async: true, jobId: job.jobId, runId, status: job.status });
    } catch (err) {
      console.error('[EDIT_TABLE_AUDIO_SYNC_ERROR]:', err);
      return res.status(err?.status || 500).json({ success: false, error: err?.message || 'Could not sync audio and captions.' });
    }
  });
}
