import React, { useEffect, useRef, useState } from 'react';
import { ArrowDownToLine, Check, Download, Film, Frame, Image, Layers3, ListVideo, Loader2, Play, ScanLine } from 'lucide-react';
import { cn } from '../../lib/utils';
import BrandPlayButton from '../../components/common/BrandPlayButton';
import { useGalleryShareFile } from '../ZeroEdits/utils/mobileGallerySave';
import { listEstateGallery } from './realEstateGallery';

const STAGES = [
  ['analysis', 'Reading Property', ScanLine],
  ['storyboard', 'Setting the Scene', ListVideo],
  ['reference', 'Building Views', Frame],
  ['video', 'Making Clips', Film],
  ['assembly', 'Final Export', ArrowDownToLine],
];
const FILTERS = [['all', 'All'], ['films', 'Films'], ['clips', 'Clips'], ['images', 'Images']];
const PAGE_SIZE = 12;
const actionStyle = 'flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-white/10 px-2.5 text-xs font-medium text-white/75 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40] disabled:opacity-50';

function FilmProgress({ workflow, isPausing, onNewFilm, onContinueInteriorTour }) {
  const status = workflow?.status;
  const isProcessing = status === 'processing';
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    if (!isProcessing) {
      setElapsedSec(0);
      return undefined;
    }
    const startedAt = Date.now();
    setElapsedSec(0);
    const timer = window.setInterval(() => {
      setElapsedSec(Math.max(0, Math.floor((Date.now() - startedAt) / 1000)));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isProcessing, workflow?.id, workflow?.phase]);

  if (!workflow) return null;

  const hasStopped = status === 'paused' || status === 'failed';
  const isCompleted = status === 'completed';
  const stage = ({
    'analysis-complete': 'storyboard',
    'analysis-review': 'analysis',
    'keyframe-review': 'reference',
  })[workflow?.phase] || workflow?.phase;
  const step = isCompleted ? STAGES.length : Math.max(0, STAGES.findIndex(([id]) => id === stage));
  const done = workflow?.segments?.filter((shot) => shot.url).length || 0;
  const totalSegments = workflow?.segments?.length || 0;
  const stagePercent = isCompleted
    ? 100
    : Math.min(96, Math.max(8, Math.round(((step + (stage === 'video' && totalSegments ? done / totalSegments : 0.45)) / STAGES.length) * 100)));
  const mins = Math.floor(elapsedSec / 60);
  const secs = String(elapsedSec % 60).padStart(2, '0');
  const message = isPausing ? 'Pausing creation'
    : status === 'paused' ? 'Creation paused'
    : status === 'failed' ? 'Creation stopped'
    : workflow?.phase === 'keyframe-review' ? 'Property views ready for approval'
    : workflow?.statusLabel || 'Ready to create';

  // Compact single-row bar once the film is finished so the preview & gallery own the screen
  if (isCompleted && !workflow?.error) {
    return (
      <section aria-label="Film Progress" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#0a0a0d] px-3 py-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="grid size-5 shrink-0 place-items-center rounded-full bg-[#D5FF40]/15 text-[#D5FF40]">
            <Check className="size-3" aria-hidden="true" />
          </span>
          <p role="status" className="truncate text-xs font-semibold text-white">{message}</p>
          {totalSegments > 0 && (
            <span className="text-[11px] tabular-nums text-white/50">· {totalSegments} clips</span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {onContinueInteriorTour && (
            <button
              type="button"
              onClick={onContinueInteriorTour}
              className="inline-flex min-h-7 items-center justify-center gap-1 rounded-lg bg-[#D5FF40] px-2.5 text-[11px] font-bold text-black hover:bg-[#e5ff80] transition-colors cursor-pointer"
            >
              Continue into Room Tour →
            </button>
          )}
          {onNewFilm && <button type="button" onClick={onNewFilm} className={cn(actionStyle, 'min-h-7 px-2.5 text-[11px]')}>Start New Film</button>}
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Film Progress"
      aria-busy={isProcessing}
      className={cn(
        'rounded-xl border bg-[#0a0a0d] px-3 py-2.5 transition-colors',
        isProcessing ? 'border-[#D5FF40]/35 shadow-[0_0_24px_rgba(213,255,64,0.08)]' : 'border-white/[0.09]',
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          {isProcessing ? (
            <Loader2 className="size-4 shrink-0 animate-spin text-[#D5FF40]" aria-hidden="true" />
          ) : (
            <span className={cn('size-2 shrink-0 rounded-full', hasStopped ? 'bg-amber-400' : 'bg-[#D5FF40]')} aria-hidden="true" />
          )}
          <p role="status" className="truncate text-xs font-semibold text-white">
            {message}
          </p>
          {isProcessing && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#D5FF40]/12 px-2 py-0.5 text-[10px] font-semibold tabular-nums text-[#D5FF40]">
              <span className="size-1.5 rounded-full bg-[#D5FF40] animate-ping" aria-hidden="true" />
              Working · {mins}:{secs}
            </span>
          )}
        </div>
        {onNewFilm && <button type="button" onClick={onNewFilm} className={cn(actionStyle, 'min-h-7 px-2.5 text-[11px]')}>Start New Film</button>}
      </div>

      {isProcessing && (
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
          <div
            style={{ width: `${stagePercent}%` }}
            className="h-full rounded-full bg-gradient-to-r from-[#a8d818] via-[#D5FF40] to-[#eeff8a] transition-all duration-700 animate-pulse"
          />
        </div>
      )}

      <ol className="mt-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        {STAGES.map(([id, name, Icon], index) => {
          const complete = index < step;
          const active = index === step;
          return (
            <li
              key={id}
              aria-current={active ? 'step' : undefined}
              className={cn(
                'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-1 text-[10.5px] font-medium whitespace-nowrap',
                complete
                  ? 'border-[#D5FF40]/30 bg-[#1a2210] text-[#D5FF40]'
                  : active && hasStopped
                    ? 'border-amber-300/45 bg-[#302417] text-amber-200'
                    : active
                      ? 'border-[#D5FF40] bg-[#D5FF40] text-black font-semibold'
                      : 'border-white/10 bg-[#111217] text-white/50',
              )}
            >
              {complete ? (
                <Check className="size-3 shrink-0" aria-hidden="true" />
              ) : active && isProcessing ? (
                <Loader2 className="size-3 shrink-0 animate-spin" aria-hidden="true" />
              ) : (
                <Icon className="size-3 shrink-0" aria-hidden="true" />
              )}
              <span>{name}{complete && <span className="sr-only"> complete</span>}</span>
              {id === 'video' && totalSegments > 0 && (
                <span className="tabular-nums opacity-80">{done}/{totalSegments}</span>
              )}
            </li>
          );
        })}
      </ol>
      {workflow?.error && <p role="alert" className="mt-2 text-pretty text-xs text-rose-300">{workflow.error}</p>}
    </section>
  );
}

function EstateDownloadButton({ asset }) {
  const isImage = asset?.kind === 'images';
  const ext = isImage ? 'jpg' : 'mp4';
  const safeBase = String(asset?.name || 'zerolens-property').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'zerolens-property';
  const filename = `${safeBase}.${ext}`;
  const { isMobile, isPreparing, isSharing, feedback, saveToGallery } = useGalleryShareFile(
    asset?.url || '',
    filename,
    true,
    asset?.name || 'ZeroLens Property Film',
    null,
    isImage ? 'image' : 'video',
    true,
  );
  const busy = isPreparing || isSharing;
  const label = isMobile
    ? 'Save to Gallery'
    : (isImage ? 'Download Image' : 'Download Video');

  return (
    <div className="min-w-0">
      <button
        type="button"
        disabled={busy || !asset?.url}
        onClick={() => void saveToGallery()}
        aria-label={isMobile ? `Save ${asset?.name || 'media'} to gallery` : `Download ${asset?.name || 'media'}`}
        className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl bg-[#D5FF40] px-3.5 text-xs font-bold text-black shadow-[0_4px_16px_rgba(213,255,64,0.22)] transition-colors hover:bg-[#e5ff80] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:cursor-wait disabled:opacity-70 cursor-pointer"
      >
        {busy ? <Loader2 className="size-3.5 shrink-0 animate-spin" aria-hidden="true" /> : <Download className="size-3.5 shrink-0 stroke-[2.4]" aria-hidden="true" />}
        <span>{isPreparing ? 'Preparing…' : isSharing ? 'Opening…' : label}</span>
      </button>
      {feedback && (
        <p role="status" className="mt-1 max-w-[20rem] text-[11px] leading-snug text-white/75">{feedback}</p>
      )}
    </div>
  );
}

export default function RealEstateResults({
  workflow, history, isPausing, onNewFilm, onContinueInteriorTour, onRegenerateScene, onReviewKeyframes, uploadsBusy, review, aspectRatio = '9:16',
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
  const activeRatio = workflow?.aspectRatio || aspectRatio || '9:16';
  const isPortrait = activeRatio === '9:16';

  const open = (asset) => {
    setSelection(asset);
    viewer.current?.scrollIntoView({ block: 'nearest' });
  };

  const progress = <FilmProgress workflow={workflow} isPausing={isPausing} onNewFilm={onNewFilm} onContinueInteriorTour={onContinueInteriorTour} />;
  if (review) return <div className="mx-auto max-w-[1440px] space-y-4">{progress}{review}</div>;

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      {progress}

      {!selected && workflow?.status === 'processing' && (
        <section aria-label="Preparing Preview" className="flex min-h-[220px] flex-col items-center justify-center gap-3 rounded-xl border border-[#D5FF40]/20 bg-[#0a0a0d] p-6 text-center">
          <span className="grid size-12 place-items-center rounded-2xl border border-[#D5FF40]/30 bg-[#D5FF40]/10 text-[#D5FF40]">
            <Loader2 className="size-6 animate-spin" aria-hidden="true" />
          </span>
          <div>
            <p className="text-sm font-semibold text-white">{workflow.statusLabel || 'Working on your property film…'}</p>
            <p className="mt-1 text-xs text-white/55">Generated views and clips will appear here live as each step completes.</p>
          </div>
        </section>
      )}

      <div className={cn(
        'gap-4',
        selected && isPortrait ? 'grid grid-cols-1 items-start lg:grid-cols-[minmax(0,1fr)_330px] xl:grid-cols-[minmax(0,1fr)_360px]' : 'space-y-4',
      )}>
        {selected && (
          <section
            ref={viewer}
            aria-label="Film Preview"
            className={cn(
              'overflow-hidden rounded-2xl border border-white/[0.1] bg-[#0a0a0d] shadow-[0_16px_44px_rgba(0,0,0,0.55)]',
              isPortrait && 'mx-auto w-full max-w-[380px] lg:order-2 lg:sticky lg:top-0 lg:mx-0 lg:max-w-none',
            )}
          >
            <div className="flex min-h-11 items-center justify-between gap-2 border-b border-white/[0.08] px-3 py-2">
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-xs font-semibold text-white">{selected.name}</h2>
                {selected.duration && (
                  <p className="text-[11px] tabular-nums text-white/55">
                    {selected.duration}s{isFeaturedFilm ? ` · ${resolution} · ${activeRatio}` : ''}
                  </p>
                )}
              </div>
              {!isPortrait && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {onReviewKeyframes && <button type="button" onClick={onReviewKeyframes} className={actionStyle}>Review Photos</button>}
                  <EstateDownloadButton key={selected.id || selected.url} asset={selected} />
                </div>
              )}
            </div>

            <div className={cn(
              'relative w-full bg-black flex items-center justify-center',
              isPortrait ? 'aspect-[9/16] max-h-[70dvh]' : 'max-h-[54dvh]',
            )}>
              {selected.kind === 'images' ? (
                <img
                  src={selected.url}
                  alt={selected.name}
                  className={cn(
                    'block bg-black',
                    isPortrait ? 'size-full object-contain' : 'h-[clamp(220px,46dvh,480px)] w-full object-contain',
                  )}
                />
              ) : (
                <video
                  key={selected.url}
                  src={selected.url}
                  poster={selected.poster}
                  controls
                  playsInline
                  preload="metadata"
                  className={cn(
                    'block bg-black',
                    isPortrait ? 'size-full object-contain' : 'h-[clamp(220px,46dvh,480px)] w-full object-contain',
                  )}
                />
              )}
            </div>

            {isPortrait && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] bg-neutral-950/90 px-3 py-2.5">
                {onReviewKeyframes ? (
                  <button type="button" onClick={onReviewKeyframes} className={cn(actionStyle, 'flex-1')}>Review Photos</button>
                ) : (
                  <span className="text-[11px] font-medium text-white/50">9:16 Preview</span>
                )}
                <EstateDownloadButton key={selected.id || selected.url} asset={selected} />
              </div>
            )}
          </section>
        )}

        <div className={cn('min-w-0 space-y-4', selected && isPortrait && 'lg:order-1')}>
          <section aria-label="Creation Gallery" className="rounded-2xl border border-white/[0.09] bg-[#0a0a0d] p-3.5">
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
              <div className={cn(
                'grid gap-2',
                selected && isPortrait
                  ? 'grid-cols-2 sm:grid-cols-3 xl:grid-cols-4'
                  : 'grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5',
              )}>
                {filtered.slice(0, limit).map((asset) => (
                  <button type="button" key={asset.id} aria-pressed={selected?.id === asset.id} onClick={() => open(asset)}
                    className="min-w-0 rounded-xl border border-white/[0.08] bg-[#111217] p-1 text-left hover:border-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40] aria-pressed:border-[#D5FF40]/65">
                    <span className={cn(
                      'relative flex items-center justify-center overflow-hidden rounded-lg bg-black',
                      isPortrait ? 'aspect-[4/5]' : 'aspect-[16/10]',
                    )}>
                      {asset.kind === 'images' || asset.poster
                        ? <img src={asset.poster || asset.url} alt="" loading="lazy" className="size-full object-cover" />
                        : <video src={asset.url} muted playsInline preload="metadata" className="size-full object-cover" />}
                      {asset.kind !== 'images' && (
                        <span className="absolute inset-0 flex items-center justify-center bg-black/15 pointer-events-none">
                          <BrandPlayButton size="xs" as="span" />
                        </span>
                      )}
                      {asset.kind === 'images' && (
                        <span className="absolute bottom-1 left-1 rounded bg-black/85 p-1 text-white" aria-hidden="true">
                          <Image className="size-3" />
                        </span>
                      )}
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
            <details className="rounded-2xl border border-white/[0.09] bg-[#0a0a0d]">
              <summary className="cursor-pointer rounded-2xl px-3.5 py-3 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]">Shot List <span className="ml-1 text-xs font-normal text-white/55">{workflow.segments.length}</span></summary>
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
                        <BrandPlayButton
                          size="xs"
                          ariaLabel={`Preview ${name}`}
                          title={`Preview ${name}`}
                          onClick={() => open({
                            id: `${workflow.id}-clip-${index}`, kind: shot.still ? 'images' : 'clips', name, url: shot.url, duration: shot.duration,
                          })}
                        />
                      )}
                      {workflow.status === 'completed' && shot.url && !shot.still && <button data-zl-action="generate" type="button" disabled={uploadsBusy} onClick={() => onRegenerateScene(index)} className={actionStyle} aria-label={`Regenerate ${name}`}><Film className="size-3.5" aria-hidden="true" />Regenerate</button>}
                    </li>
                  );
                })}
              </ol>
            </details>
          )}
        </div>
      </div>
    </div>
  );
}
