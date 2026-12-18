import React from 'react';
import { RotateCcw } from 'lucide-react';
import { planPropertyKeyframes } from './propertyFilmDirector';

const panel = 'rounded-xl border border-white/[0.09] bg-[#0a0a0d] p-4 sm:p-5';
const primary = 'min-h-11 rounded-xl bg-[#D5FF40] px-4 text-sm font-bold text-black hover:bg-[#e2ff75] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white';
const input = 'mt-1.5 w-full resize-y rounded-lg border border-white/15 bg-[#101115] px-3 py-2 text-sm font-normal text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]';
const lines = (value) => [...new Set(String(value).split('\n').map((line) => line.trim()).filter(Boolean))];
const displayLines = (value) => Array.isArray(value) ? value.join('\n') : String(value ?? '');

export function PropertyAnalysisReview({ analysis, onConfirm }) {
  function submit(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    onConfirm({
      rooms: lines(data.get('rooms')),
      entrancePositions: lines(data.get('entrances')),
      missingInformation: lines(data.get('unknowns')),
    });
  }

  return (
    <form aria-labelledby="estate-analysis-title" onSubmit={submit} className={panel}>
      <h2 id="estate-analysis-title" className="text-lg font-semibold">Confirm Property Details</h2>
      <p className="mt-1 text-sm text-white/65">Check the rooms and entrance before the studio prepares the keyframes.</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="text-sm font-medium text-white/85">
          <label htmlFor="estate-review-rooms">Rooms in Featured Order</label>
          <textarea id="estate-review-rooms" name="rooms" rows={5} maxLength={1200} defaultValue={displayLines(analysis.rooms)} aria-describedby="estate-review-rooms-hint" className={input} />
          <p id="estate-review-rooms-hint" className="text-xs font-normal text-white/55">One room per line. Put the most important rooms first.</p>
        </div>
        <div className="space-y-4">
          <div className="text-sm font-medium text-white/85">
            <label htmlFor="estate-review-entrance">Entrance</label>
            <textarea id="estate-review-entrance" name="entrances" rows={2} maxLength={650} defaultValue={displayLines(analysis.entrancePositions)} className={input} />
          </div>
          <div className="text-sm font-medium text-white/85">
            <label htmlFor="estate-review-unknowns">Missing Information</label>
            <textarea id="estate-review-unknowns" name="unknowns" rows={2} maxLength={900} defaultValue={displayLines(analysis.missingInformation)} className={input} />
          </div>
        </div>
      </div>
      <button type="submit" className={`mt-4 ${primary}`}>Confirm and Prepare Keyframes</button>
    </form>
  );
}

export function PropertyKeyframeReview({ workflow, onEditDetails, onRegenerate, onApprove }) {
  const frames = [
    ...(workflow.masterReference ? [['master', workflow.masterReference]] : []),
    ...Array.from(planPropertyKeyframes(workflow, workflow.segments)).flatMap(([key, spec]) => {
      const frame = workflow.keyframes?.[key];
      return frame ? [[key, { ...frame, name: spec.name }]] : [];
    }),
  ];

  return (
    <section aria-labelledby="estate-keyframe-title" className={panel}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="estate-keyframe-title" className="text-lg font-semibold">Review Keyframes</h2>
          <p className="mt-1 text-sm text-white/65">Approve the look before spending video credits.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={onEditDetails} className="min-h-11 rounded-lg px-2 text-sm text-white/70 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]">
            Edit Property Details
          </button>
          <button data-zl-action="generate" type="button" onClick={onApprove} className={primary}>Approve and Generate Video</button>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
        {frames.map(([key, frame]) => (
          <figure key={key} className="min-w-0 overflow-hidden rounded-lg border border-white/10 bg-[#101115]">
            <a href={frame.url} target="_blank" rel="noreferrer" aria-label={`Open ${frame.name}`} className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#D5FF40]">
              <img src={frame.url} alt={frame.name} loading="lazy" className="aspect-[4/3] w-full bg-black object-contain" />
            </a>
            <figcaption className="p-2.5">
              <p className="break-words text-sm font-medium">{frame.name}</p>
              <p className="mt-0.5 text-xs text-white/60">{frame.role === 'generated' ? 'AI-generated visualization' : 'Uploaded reference'}</p>
              {frame.role === 'generated' && (
                <button data-zl-action="generate" type="button" onClick={() => onRegenerate(key)} aria-label={`Regenerate ${frame.name}`}
                  className="mt-1 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-1 text-xs font-medium text-[#D5FF40] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]">
                  <RotateCcw className="size-3.5" aria-hidden="true" /> Regenerate
                </button>
              )}
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
