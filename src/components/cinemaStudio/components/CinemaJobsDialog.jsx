import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, FileSpreadsheet, ListVideo, X } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { CinemaEngineIcon } from './CinemaEngineIcon';

const FILTERS = [['all', 'All'], ['active', 'Active'], ['completed', 'Completed'], ['failed', 'Failed']];
const PROVIDERS = { vivix: 'Vivix', tein: 'Tein', topview: 'Topview', meta: 'Meta' };
const STATUS_LABELS = { generating: 'Submitting', queued: 'Queued', processing: 'Rendering', completed: 'Completed', failed: 'Failed' };

function csvCell(value) {
  const raw = String(value ?? '');
  const safe = /^[\s]*[=+\-@]/.test(raw) ? "'" + raw : raw;
  return '"' + safe.replaceAll('"', '""') + '"';
}

function exportJobs(jobs) {
  const rows = [['Job ID', 'Engine', 'Provider', 'Mode', 'Status', 'Resolution', 'Seconds', 'Submitted', 'Prompt', 'Error']];
  for (const job of jobs) {
    rows.push([job.jobId || job.id, job.engine, PROVIDERS[job.provider] || job.provider, job.mode,
      STATUS_LABELS[job.status] || job.status, job.resolution, job.duration, new Date(job.ts).toISOString(), job.prompt, job.error]);
  }
  const file = new Blob(['\ufeff', rows.map(row => row.map(csvCell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'cinema-jobs.csv';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function CinemaJobsDialog({ jobs, onClose, onDownload }) {
  const dialogRef = useRef(null);
  const [filter, setFilter] = useState('all');
  const [selected, setSelected] = useState(() => new Set());
  const [expanded, setExpanded] = useState(null);
  const counts = {
    all: jobs.length,
    active: jobs.filter(job => job.loading).length,
    completed: jobs.filter(job => job.status === 'completed').length,
    failed: jobs.filter(job => job.status === 'failed').length,
  };
  const visible = jobs.filter(job => filter === 'all' || (filter === 'active' ? job.loading : job.status === filter));
  const selectedJobs = jobs.filter(job => selected.has(job.id));
  const allVisibleSelected = visible.length > 0 && visible.every(job => selected.has(job.id));

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const toggleVisible = () => setSelected(previous => {
    const next = new Set(previous);
    for (const item of visible) {
      if (allVisibleSelected) next.delete(item.id);
      else next.add(item.id);
    }
    return next;
  });
  const toggleJob = (id) => setSelected(previous => {
    const next = new Set(previous);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  });

  return createPortal(
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}
      aria-labelledby="cinema-jobs-title"
      className="m-auto w-[min(44rem,calc(100%-1rem))] max-h-[85dvh] overflow-hidden rounded-2xl border border-white/10 bg-[#0d0e12] text-white shadow-2xl backdrop:bg-black/75 backdrop:backdrop-blur-sm"
    >
      <div className="flex max-h-[85dvh] flex-col">
        <header className="flex shrink-0 items-center justify-between border-b border-white/10 px-4 py-3.5">
          <div className="flex items-center gap-2">
            <ListVideo className="size-4 text-[#c8f135]" aria-hidden="true" />
            <h2 id="cinema-jobs-title" className="text-base font-semibold">Cinema Jobs</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close Cinema jobs" className="grid size-8 place-items-center rounded-lg text-neutral-400 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-lime-400">
            <X className="size-4" />
          </button>
        </header>

        <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-white/10 px-4 py-3">
          {FILTERS.map(([value, label]) => (
            <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)} className={cn(
              'rounded-lg px-2.5 py-1.5 text-xs focus-visible:outline-2 focus-visible:outline-lime-400',
              filter === value ? 'bg-[#c8f135]/15 text-[#d5ff40]' : 'text-neutral-400 hover:bg-white/5 hover:text-white',
            )}>
              {label} <span className="tabular-nums opacity-75">{counts[value]}</span>
            </button>
          ))}
        </div>

        {jobs.length > 0 && (
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-2.5 text-xs">
            <label className="flex items-center gap-2 text-neutral-300">
              <input type="checkbox" checked={allVisibleSelected} disabled={!visible.length} onChange={toggleVisible} className="size-4 accent-[#c8f135]" />
              Select visible
            </label>
            <button type="button" disabled={!selectedJobs.length} onClick={() => exportJobs(selectedJobs)} className="flex items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1.5 text-neutral-200 hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-lime-400 disabled:opacity-40">
              <FileSpreadsheet className="size-3.5" /> Export selected{selectedJobs.length > 0 && ` (${selectedJobs.length})`}
            </button>
          </div>
        )}

        <div className="min-h-0 overflow-y-auto px-4 py-2">
          {visible.length === 0 && (
            <p className="py-10 text-center text-sm text-neutral-400">
              {jobs.length ? 'No jobs match this filter.' : 'Generate a Muse 2, MAYA, or Magic clip to see its job here.'}
            </p>
          )}
          <ul className="divide-y divide-white/10">
            {visible.map(job => (
              <li key={job.id} className="py-2.5">
                <div className="flex items-center gap-2.5">
                  <input type="checkbox" aria-label={`Select ${job.engine} job ${job.jobId || job.id}`} checked={selected.has(job.id)} onChange={() => toggleJob(job.id)} className="size-4 shrink-0 accent-[#c8f135]" />
                  <CinemaEngineIcon engine={job.engineId} className="size-7" />
                  <button
                    type="button" aria-expanded={expanded === job.id}
                    onClick={() => setExpanded(expanded === job.id ? null : job.id)}
                    className="min-w-0 flex-1 rounded-md text-left focus-visible:outline-2 focus-visible:outline-lime-400"
                  >
                    <span className="block truncate text-sm text-neutral-100">{job.prompt}</span>
                    <span className="block truncate text-xs text-neutral-400">
                      {job.engine} · {job.mode === 'text_to_video' ? 'Text to video' : 'With references'} · {job.resolution} · {job.duration}s
                    </span>
                  </button>
                  <span className={cn(
                    'shrink-0 rounded-md px-2 py-1 text-[11px] font-medium',
                    job.status === 'completed' ? 'bg-emerald-400/10 text-emerald-300'
                      : job.status === 'failed' ? 'bg-red-400/10 text-red-300' : 'bg-cyan-400/10 text-cyan-200',
                  )}>{STATUS_LABELS[job.status] || job.status}</span>
                  {job.status === 'completed' && job.url && (
                    <button type="button" onClick={() => onDownload(job.url, 'video', job.id)} aria-label="Download clip" className="grid size-8 shrink-0 place-items-center rounded-lg text-neutral-400 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-lime-400">
                      <Download className="size-4" />
                    </button>
                  )}
                </div>
                {expanded === job.id && (
                  <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-2 gap-y-1 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2.5 text-xs">
                    <dt className="text-neutral-400">Provider</dt>
                    <dd>{PROVIDERS[job.provider] || job.engine}</dd>
                    <dt className="text-neutral-400">Job ID</dt>
                    <dd className="break-all font-mono">{job.jobId || job.id}</dd>
                    <dt className="text-neutral-400">Submitted</dt>
                    <dd>{new Date(job.ts).toLocaleString()}</dd>
                    <dt className="text-neutral-400">Prompt</dt>
                    <dd className="whitespace-pre-wrap break-words">{job.prompt}</dd>
                    {job.error && <><dt className="text-neutral-400">Error</dt><dd className="break-words text-red-300">{job.error}</dd></>}
                  </dl>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </dialog>,
    document.body,
  );
}
