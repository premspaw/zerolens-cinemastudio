import React, { useRef, useState } from 'react';
import { ArrowDownToLine, Check, Film, Image, Layers3, Play } from 'lucide-react';
import { cn } from '../../lib/utils';
import { listEstateGallery } from './realEstateGallery';

const STAGES = [
  ['analysis', 'Analyze'], ['storyboard', 'Plan'], ['reference', 'Keyframes'], ['video', 'Clips'], ['assembly', 'Export'],
];
const FILTERS = [['all', 'All'], ['films', 'Films'], ['clips', 'Clips'], ['images', 'Images']];
const PAGE_SIZE = 12;
const actionStyle = 'flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-white/10 px-2.5 text-xs font-medium text-white/75 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40] disabled:opacity-50';

function Pipeline({ workflow, isPausing, onNewFilm }) {
  const status = workflow?.status;
  const hasStopped = status === 'paused' || status === 'failed';
  const stage = workflow?.phase === 'analysis-complete' ? 'storyboard' : workflow?.phase;
  const step = status === 'completed' ? STAGES.length : STAGES.findIndex(([id]) => id === stage);
  const done = workflow?.segments?.filter((shot) => shot.url).length || 0;
  const message = isPausing ? 'Pausing at the current step'
    : status === 'paused' ? 'Paused. Continue from the saved step.'
    : status === 'failed' ? 'Stopped at the current step'
    : workflow?.statusLabel || 'Ready to start';

  return (
    <section aria-label="Film Pipeline" className="rounded-xl border border-white/[0.09] bg-[#0a0a0d] p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h2 className="text-sm font-semibold text-white">Pipeline</h2>
          <p role="status" className="text-xs text-white/65">{message}</p>
        </div>
        {onNewFilm && <button type="button" onClick={onNewFilm} className={actionStyle}>Start New Film</button>}
      </div>
      <ol className="mt-3 flex flex-wrap gap-1.5">
        {STAGES.map(([id, name], index) => (
          <li key={id} aria-current={index === step ? 'step' : undefined} className={cn(
            'flex min-h-7 items-center gap-1 rounded-full border px-2.5 text-[11px] font-medium',
            index < step ? 'border-[#D5FF40]/20 bg-[#D5FF40]/10 text-[#E5FF92]'
              : index === step && hasStopped ? 'border-amber-300/30 bg-amber-300/10 text-amber-100'
                : index === step ? 'border-[#D5FF40]/45 bg-[#D5FF40]/15 text-[#E5FF92]' : 'border-white/10 text-white/55',
          )}>
            {index < step && <Check className="size-3" aria-label="Complete" />}
            {name}
            {id === 'video' && workflow?.segments?.length > 0 && (
              <span className="tabular-nums opacity-80">{done}/{workflow.segments.length}</span>
            )}
          </li>
        ))}
      </ol>
      {workflow?.error && <p role="alert" className="mt-2 text-pretty text-xs text-rose-300">{workflow.error}</p>}
    </section>
  );
}

export default function RealEstateResults({
  workflow, history, isPausing, onNewFilm, onRegenerateScene, onOpenStudio, uploadsBusy,
}) {
  const [filter, setFilter] = useState('all');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [selection, setSelection] = useState(null);
  const viewer = useRef(null);
  const items = listEstateGallery(workflow, history);
  const selected = items.find(({ id }) => id === selection?.id) || selection || items[0];
  const filtered = filter === 'all' ? items : items.filter(({ kind }) => kind === filter);
  const isFeaturedFilm = selected?.kind === 'films' && selected.url === workflow?.filmUrl;
  const resolution = workflow?.resolution || '720p';

  const open = (asset) => {
    setSelection(asset);
    viewer.current?.scrollIntoView({ block: 'nearest' });
  };

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <Pipeline workflow={workflow} isPausing={isPausing} onNewFilm={onNewFilm} />

      {selected && (
        <section ref={viewer} aria-label="Film Preview" className="overflow-hidden rounded-xl border border-white/[0.09] bg-[#0a0a0d]">
          <div className="flex min-h-12 flex-wrap items-center justify-between gap-2 px-3">
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2">
              <h2 className="truncate text-sm font-semibold">{selected.name}</h2>
              {selected.duration && <span className="text-xs tabular-nums text-white/55">{selected.duration}s{isFeaturedFilm ? ` · ${resolution}` : ''}</span>}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {isFeaturedFilm && <button type="button" onClick={onOpenStudio} className={actionStyle}>Open in Studio</button>}
              <a className={actionStyle} href={selected.url} download aria-label={`Download ${selected.name}`}><ArrowDownToLine className="size-4" aria-hidden="true" /></a>
            </div>
          </div>
          {selected.kind === 'images' ? (
            <img src={selected.url} alt={selected.name} className="block h-[clamp(150px,37dvh,420px)] w-full bg-black object-contain" />
          ) : (
            <video key={selected.url} src={selected.url} poster={selected.poster} controls playsInline preload="metadata" className="block h-[clamp(150px,37dvh,420px)] w-full bg-black object-contain" />
          )}
        </section>
      )}

      <section aria-label="Creation Gallery" className="rounded-xl border border-white/[0.09] bg-[#0a0a0d] p-3.5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-2.5">
          <h2 className="flex items-center gap-2 text-sm font-semibold"><Layers3 className="size-4 text-[#D5FF40]" aria-hidden="true" /> Creation Gallery</h2>
          <div aria-label="Filter gallery" className="flex flex-wrap gap-1 rounded-full border border-white/10 bg-black/40 p-1">
            {FILTERS.map(([id, label]) => (
              <button key={id} type="button" aria-pressed={filter === id} onClick={() => { setFilter(id); setLimit(PAGE_SIZE); }}
                className="min-h-7 rounded-full px-2.5 text-[11px] font-semibold text-white/60 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40] aria-pressed:bg-[#D5FF40] aria-pressed:text-black">
                {label}
              </button>
            ))}
          </div>
        </div>
        {!filtered.length && <p className="py-6 text-center text-xs text-white/60">{items.length ? 'No items in this filter.' : 'Generated images, clips, and finished films will appear here.'}</p>}
        {filtered.length > 0 && (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
            {filtered.slice(0, limit).map((asset) => (
              <button type="button" key={asset.id} aria-pressed={selected?.id === asset.id} onClick={() => open(asset)}
                className="min-w-0 rounded-lg border border-white/[0.08] bg-[#111217] p-1 text-left hover:border-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40] aria-pressed:border-[#D5FF40]/55">
                <span className="relative flex aspect-[16/10] items-center justify-center overflow-hidden rounded-md bg-black">
                  {asset.kind === 'images' || asset.poster
                    ? <img src={asset.poster || asset.url} alt="" loading="lazy" className="size-full object-cover" />
                    : <video src={asset.url} muted playsInline preload="metadata" className="size-full object-cover" />}
                  <span className="absolute bottom-1 left-1 rounded bg-black/85 p-1 text-white" aria-hidden="true">
                    {asset.kind === 'images' ? <Image className="size-3" /> : <Play className="size-3 fill-current" />}
                  </span>
                  {asset.duration && <span className="absolute bottom-1 right-1 rounded bg-black/85 px-1.5 py-0.5 text-[10px] tabular-nums text-white">{asset.duration}s</span>}
                </span>
                <span className="block truncate px-1 py-1.5 text-xs font-medium" title={asset.name}>{asset.name}</span>
              </button>
            ))}
          </div>
        )}
        {filtered.length > limit && <button type="button" onClick={() => setLimit((previous) => previous + PAGE_SIZE)} className={cn(actionStyle, 'mx-auto mt-3')}>Show More</button>}
      </section>

      {workflow?.segments?.length > 0 && (
        <details className="rounded-xl border border-white/[0.09] bg-[#0a0a0d]">
          <summary className="cursor-pointer rounded-xl px-3 py-3 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]">Shot List <span className="ml-1 text-xs font-normal text-white/55">{workflow.segments.length}</span></summary>
          <ol className="divide-y divide-white/[0.08] border-t border-white/[0.08]">
            {workflow.segments.map((shot, index) => {
              const name = shot.label || `Scene ${index + 1}`;
              const frame = workflow.keyframes?.[shot.first];
              const close = shot.last === shot.first ? null : workflow.keyframes?.[shot.last] || shot.endSource;
              return (
                <li key={index} className="flex min-h-12 flex-wrap items-center gap-2 px-3 py-2">
                  <span className="w-5 shrink-0 text-xs tabular-nums text-white/55">{index + 1}</span>
                  {frame && <img src={frame.url} alt="First frame" className="h-9 w-12 rounded bg-black object-cover" />}
                  {close && <img src={close.url} alt={shot.mode === 'references' ? 'Second room reference' : 'Last frame'} className="h-9 w-12 rounded bg-black object-cover" />}
                  <div className="min-w-24 flex-1">
                    <p className="text-xs font-medium">{name}</p>
                    <p className="text-[11px] tabular-nums text-white/60">{shot.duration}s · {shot.url ? (shot.still ? 'Aerial Hold' : 'Ready') : (shot.jobId || shot.started ? 'Submitted' : 'Pending')}</p>
                  </div>
                  {shot.url && (
                    <button type="button" aria-label={`Preview ${name}`} onClick={() => open({
                      id: `${workflow.id}-clip-${index}`, kind: shot.still ? 'images' : 'clips', name, url: shot.url, duration: shot.duration,
                    })} className={actionStyle}><Play className="size-4" aria-hidden="true" /></button>
                  )}
                  {workflow.status === 'completed' && shot.url && !shot.still && <button type="button" disabled={uploadsBusy} onClick={() => onRegenerateScene(index)} className={actionStyle} aria-label={`Regenerate ${name}`}><Film className="size-3.5" aria-hidden="true" />Regenerate</button>}
                </li>
              );
            })}
          </ol>
        </details>
      )}
    </div>
  );
}
