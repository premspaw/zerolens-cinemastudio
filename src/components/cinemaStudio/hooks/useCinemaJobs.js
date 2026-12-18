import { useCallback, useEffect, useRef, useState } from 'react';
import { getApiUrl } from '../../../config/apiConfig';
import { isCinemaVideoEngine, isMuseVideoModel } from '../../../config/cinemaVideoEngines';
import { isVivixVideoModel } from '../../../config/vivixVideo';
import { useAppStore } from '../../../store';

const POLL_INTERVAL = 4000;
const LONG_POLL_INTERVAL = 8000;
const SLOW_POLL_INTERVAL = 15000;
const LONG_POLL_AFTER_MS = 10 * 60 * 1000;
const SLOW_POLL_AFTER_MS = 25 * 60 * 1000;
// HappyWan Prime renders in 20-30 minutes and Magic 2 can take just as long. A job may
// only fail on a real terminal status from the provider — the ceiling below is the very
// last resort so a genuinely lost job cannot spin forever.
const TEIN_MAX_WATCH_MS = 75 * 60 * 1000;
const VIVIX_MAX_WATCH_MS = 30 * 60 * 1000;
// A server restart / Redis eviction can drop the job record while Tein keeps rendering,
// so a 404 is treated as transient for this long instead of failing the shot.
const MISSING_JOB_GRACE_MS = 10 * 60 * 1000;
// Failed jobs younger than this are re-checked once, to recover renders that finished
// after the UI gave up on them.
const RECONCILE_WINDOW_MS = 12 * 60 * 60 * 1000;
const HISTORY_LIMIT = 120;
const FAILED_STATUSES = new Set(['failed', 'error', 'canceled', 'cancelled']);
const QUEUED_STATUSES = new Set(['queued', 'waiting', 'created']);

function pollDelay(elapsedMs) {
  if (elapsedMs >= SLOW_POLL_AFTER_MS) return SLOW_POLL_INTERVAL;
  if (elapsedMs >= LONG_POLL_AFTER_MS) return LONG_POLL_INTERVAL;
  return POLL_INTERVAL;
}

function watchCeilingMs(engineId) {
  return isVivixVideoModel(engineId) || isMuseVideoModel(engineId) ? VIVIX_MAX_WATCH_MS : TEIN_MAX_WATCH_MS;
}

function jobAgeMs(job) {
  const anchor = Number(job?.startedAt) || Number(job?.ts);
  return Number.isFinite(anchor) && anchor > 0 ? Date.now() - anchor : 0;
}

function statusPathFor(engineId) {
  if (isVivixVideoModel(engineId)) return '/api/cinema/vivix/jobs';
  if (isMuseVideoModel(engineId)) return '/api/muse-video/status';
  return '/api/magi2/status';
}

function historyKey(ownerId) {
  return ownerId && ownerId !== 'anon' ? `cinema_video_jobs_${ownerId}` : null;
}

function readJobs(key) {
  try {
    const parsed = key ? JSON.parse(localStorage.getItem(key) || '[]') : [];
    return Array.isArray(parsed) ? parsed.filter(item => item?.id && isCinemaVideoEngine(item.engineId)) : [];
  } catch {
    return [];
  }
}

function saveJobs(key, jobs) {
  try {
    const accepted = jobs.filter(job => job.jobId || job.url || job.status === 'failed');
    const active = accepted.filter(job => job.loading);
    const recent = accepted.filter(job => !job.loading).slice(0, HISTORY_LIMIT);
    localStorage.setItem(key, JSON.stringify([...active, ...recent].sort((a, b) => b.ts - a.ts)));
  } catch { /* History still works in memory when storage is unavailable. */ }
}

export function useCinemaJobs({ userId, setGallery, refreshShorts }) {
  const key = historyKey(userId);
  const [history, setHistory] = useState(() => ({ key, jobs: readJobs(key) }));
  const historyRef = useRef(history);
  const workers = useRef(new Map());
  const reconciled = useRef(new Set());
  const refreshRef = useRef(refreshShorts);
  refreshRef.current = refreshShorts;

  const recordCinemaJob = useCallback((change) => {
    if (!key || useAppStore.getState().userProfile?.id !== userId) return;
    const local = historyRef.current.key === key ? historyRef.current.jobs : [];
    const known = new Map([...local, ...readJobs(key)].map(job => [job.id, job]));
    const old = known.get(change.id);
    if (old && !old.loading && change.loading) return;
    const job = { ...old, ...change };
    known.set(job.id, job);
    const jobs = [...known.values()].sort((a, b) => b.ts - a.ts);
    const next = { key, jobs };
    historyRef.current = next;
    saveJobs(key, jobs);
    setHistory(next);
    setGallery(previous => {
      const others = previous.filter(item => item.id !== job.id);
      if (job.status === 'failed') return others;
      return [{ ...job, cinemaJobOwner: userId, folder: 'cinema' }, ...others];
    });
  }, [key, setGallery, userId]);

  useEffect(() => {
    const restoreJobs = (storageUpdate = false) => {
      const saved = readJobs(key);
      const submitting = storageUpdate && historyRef.current.key === key
        ? historyRef.current.jobs.filter(job => job.status === 'generating' && !job.jobId) : [];
      const jobs = [...submitting, ...saved].sort((a, b) => b.ts - a.ts);
      const next = { key, jobs };
      historyRef.current = next;
      setHistory(next);
      setGallery(previous => {
        const restored = new Map(jobs.map(job => [job.id, job]));
        const others = previous.filter(item => (!item.cinemaJobOwner || item.cinemaJobOwner === userId) && !restored.has(item.id));
        const display = jobs.filter(job => job.loading || (job.status === 'completed' && job.url));
        return [...display.map(job => ({ ...job, cinemaJobOwner: userId, folder: 'cinema' })), ...others];
      });
    };
    restoreJobs();
    const onStorage = (event) => { if (event.key === key && key) restoreJobs(true); };
    window.addEventListener('storage', onStorage);
    const running = workers.current;
    return () => {
      window.removeEventListener('storage', onStorage);
      for (const controller of running.values()) controller.abort();
      running.clear();
    };
  }, [key, setGallery, userId]);

  // Some shots were marked failed while the engine was still rendering them (long HappyWan /
  // Magic 2 runs, cold starts, restarts). Re-check those once per session and restore the
  // video if the provider actually finished it.
  useEffect(() => {
    if (!key || history.key !== key) return;
    const stale = history.jobs.filter(job => !job.loading && job.status === 'failed' && job.jobId
      && !reconciled.current.has(job.id) && jobAgeMs(job) < RECONCILE_WINDOW_MS).slice(0, 8);
    if (!stale.length) return;
    let cancelled = false;

    const recover = async (job) => {
      reconciled.current.add(job.id);
      const response = await fetch(getApiUrl(`${statusPathFor(job.engineId)}/${encodeURIComponent(job.jobId)}`)).catch(() => null);
      if (!response || !response.ok) return;
      const result = await response.json().catch(() => ({}));
      const url = result.videoUrl || result.url;
      if (cancelled || result.status !== 'completed' || !url) return;
      if (useAppStore.getState().userProfile?.id !== userId) return;
      const settled = { ...job, ...result, url, status: 'completed', loading: false, error: '' };
      recordCinemaJob(settled);
      useAppStore.getState().addProjectAsset({
        ...settled,
        category: 'generation',
        name: (job.prompt || 'Cinema video').slice(0, 40),
        metadata: { folder: 'cinema', duration: job.duration, resolution: job.resolution, cinemaJobId: job.jobId },
      }, job.projectId);
      void refreshRef.current?.();
    };

    void Promise.all(stale.map(recover));
    return () => { cancelled = true; };
  }, [history, key, recordCinemaJob, userId]);

  useEffect(() => {
    if (!key || history.key !== key) return;
    for (const job of history.jobs) {
      if (!job.loading || (!job.jobId && !job.url) || workers.current.has(job.id)) continue;
      const controller = new AbortController();
      workers.current.set(job.id, controller);
      const { signal } = controller;
      const stillOwned = () => !signal.aborted && useAppStore.getState().userProfile?.id === userId;
      const statusPath = statusPathFor(job.engineId);

      const finish = (status, data) => {
        if (!stillOwned()) return;
        const settled = { ...job, ...data, status, loading: false };
        recordCinemaJob(settled);
        if (status === 'completed') {
          const metadata = { folder: 'cinema', duration: job.duration, resolution: job.resolution, cinemaJobId: job.jobId };
          useAppStore.getState().addProjectAsset({
            ...settled, category: 'generation', name: (job.prompt || 'Cinema video').slice(0, 40), metadata,
          }, job.projectId);
          if (isVivixVideoModel(job.engineId)) {
            void fetch(getApiUrl('/api/save-asset'), {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                url: settled.url, type: 'video', fileName: `vivix-${job.id}.mp4`, prompt: job.prompt,
                aspect: job.aspect, engine: job.engine, projectId: job.projectId, metadata,
              }),
            }).catch(() => {});
          }
        }
        void refreshRef.current?.();
      };

      const watch = async () => {
        if (job.url) {
          finish('completed', { url: job.url, error: '' });
          return;
        }
        let lastStatus = job.status;
        let lastProvider = job.provider;
        let missingSince = 0;
        const ceiling = watchCeilingMs(job.engineId);
        const engineLabel = job.engine || 'This engine';
        while (stillOwned()) {
          const age = Math.max(jobAgeMs(job), 0);
          if (age > ceiling) {
            finish('failed', {
              provider: lastProvider,
              error: `${engineLabel} has been rendering for ${Math.round(age / 60000)} minutes without finishing. Please retry — no video was returned for this shot.`,
            });
            return;
          }
          const response = document.hidden ? null
            : await fetch(getApiUrl(`${statusPath}/${encodeURIComponent(job.jobId)}`), { signal }).catch(() => null);
          if (!stillOwned()) return;
          if (response) {
            if (response.status === 404) {
              // Transient: a server restart can forget the job record while the render
              // is still running. Keep waiting instead of failing the shot.
              if (!missingSince) missingSince = Date.now();
              if (Date.now() - missingSince > MISSING_JOB_GRACE_MS) {
                finish('failed', {
                  provider: lastProvider,
                  error: 'The server lost track of this job (it may have restarted). Please retry — no video was returned.',
                });
                return;
              }
            } else if (response.ok) {
              missingSince = 0;
              const result = await response.json().catch(() => ({}));
              const provider = result.provider || lastProvider;
              const url = result.videoUrl || result.url;
              if (FAILED_STATUSES.has(result.status)) {
                finish('failed', { provider, error: result.error || 'This job could not be completed.' });
                return;
              }
              if (result.status === 'completed') {
                finish(url ? 'completed' : 'failed', url ? { provider, url, error: '' }
                  : { provider, error: 'The engine completed without a video file.' });
                return;
              }
              const status = QUEUED_STATUSES.has(result.status) ? 'queued' : 'processing';
              if (status !== lastStatus || provider !== lastProvider) {
                recordCinemaJob({ ...job, provider, status });
                lastStatus = status;
                lastProvider = provider;
              }
            }
            // Any other response (5xx, 401/403/429) is transient: the provider is still
            // working, so keep the card loading rather than inventing an error.
          }
          await new Promise(resolve => setTimeout(resolve, pollDelay(age)));
        }
      };

      const track = () => {
        const latest = readJobs(key).find(item => item.id === job.id);
        if (stillOwned() && (!latest || latest.loading)) return watch();
      };
      const request = navigator.locks?.request
        ? navigator.locks.request(`cinema-job:${key}:${job.id}`, { signal }, track)
        : track();
      void Promise.resolve(request).catch(error => finish('failed', { error: error.message })).finally(() => {
        if (workers.current.get(job.id) === controller) workers.current.delete(job.id);
      });
    }
  }, [history, key, recordCinemaJob, userId]);

  return { cinemaJobs: history.key === key ? history.jobs : [], recordCinemaJob };
}
