import { useCallback, useEffect, useRef, useState } from 'react';
import { getApiUrl } from '../../../config/apiConfig';
import { isCinemaVideoEngine } from '../../../config/cinemaVideoEngines';
import { isVivixVideoModel } from '../../../config/vivixVideo';
import { useAppStore } from '../../../store';

const POLL_INTERVAL = 4000;
const HISTORY_LIMIT = 120;
const FAILED_STATUSES = new Set(['failed', 'error', 'canceled', 'cancelled']);
const QUEUED_STATUSES = new Set(['queued', 'waiting', 'created']);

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

  useEffect(() => {
    if (!key || history.key !== key) return;
    for (const job of history.jobs) {
      if (!job.loading || (!job.jobId && !job.url) || workers.current.has(job.id)) continue;
      const controller = new AbortController();
      workers.current.set(job.id, controller);
      const { signal } = controller;
      const stillOwned = () => !signal.aborted && useAppStore.getState().userProfile?.id === userId;
      const statusPath = isVivixVideoModel(job.engineId) ? '/api/cinema/vivix/jobs' : '/api/magi2/status';

      const finish = (status, data) => {
        if (!stillOwned()) return;
        const settled = { ...job, ...data, status, loading: false };
        recordCinemaJob(settled);
        if (status === 'completed') {
          const metadata = { folder: 'cinema', duration: job.duration, resolution: job.resolution, cinemaJobId: job.jobId };
          useAppStore.getState().addProjectAsset({
            ...settled, category: 'generation', name: job.prompt.slice(0, 40), metadata,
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
        while (stillOwned()) {
          const response = document.hidden ? null
            : await fetch(getApiUrl(`${statusPath}/${encodeURIComponent(job.jobId)}`), { signal }).catch(() => null);
          if (!stillOwned()) return;
          if (response && response.status < 500 && ![401, 403, 429].includes(response.status)) {
            const result = await response.json().catch(() => ({}));
            const provider = result.provider || lastProvider;
            const url = result.videoUrl || result.url;
            if (!response.ok || FAILED_STATUSES.has(result.status)) {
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
          await new Promise(resolve => setTimeout(resolve, POLL_INTERVAL));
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
