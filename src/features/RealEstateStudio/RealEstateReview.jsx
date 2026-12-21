import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  ChevronDown,
  Compass,
  ExternalLink,
  Plus,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { planPropertyKeyframes } from './propertyFilmDirector';

const panel = 'rounded-3xl border border-white/[0.1] bg-gradient-to-b from-[#141720] via-[#0e1017] to-[#0a0b10] p-5 sm:p-6 shadow-[0_20px_50px_rgba(0,0,0,0.55)]';
const primaryBtn = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-[#e6ff8a]/65 bg-gradient-to-r from-[#d9ff4d] via-[#c8f135] to-[#b4e61e] px-5 text-sm font-bold text-black shadow-[inset_0_1px_0_rgba(255,255,255,0.55),0_8px_24px_rgba(200,241,53,0.22)] hover:brightness-105 active:scale-[0.985] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white';
const secondaryBtn = 'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-2xl border border-white/15 bg-white/[0.04] px-4 text-xs font-semibold text-white/80 hover:border-white/30 hover:text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]';

const toList = (value) => (
  Array.isArray(value)
    ? [...new Set(value.map((item) => String(item || '').trim()).filter(Boolean))]
    : [...new Set(String(value || '').split('\n').map((line) => line.trim()).filter(Boolean))]
);

function StepPills({ step }) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2 text-[11px] font-semibold">
      <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 ${
        step === 1
          ? 'border-[#D5FF40]/50 bg-[#D5FF40]/15 text-[#e6ff70]'
          : 'border-emerald-400/35 bg-emerald-500/12 text-emerald-300'
      }`}>
        {step > 1 ? <Check className="size-3" aria-hidden="true" /> : <span>1</span>}
        <span>Confirm Tour</span>
      </span>
      <span className="text-white/25">→</span>
      <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 ${
        step === 2
          ? 'border-[#D5FF40]/50 bg-[#D5FF40]/15 text-[#e6ff70]'
          : 'border-white/10 bg-white/[0.03] text-white/45'
      }`}>
        <span>2</span>
        <span>Approve Scenes</span>
      </span>
    </div>
  );
}

export function PropertyAnalysisReview({ analysis, onConfirm }) {
  const [rooms, setRooms] = useState(() => toList(analysis?.rooms));
  const [newRoom, setNewRoom] = useState('');
  const [entrance, setEntrance] = useState(() => toList(analysis?.entrancePositions).join(', '));
  const [unknowns, setUnknowns] = useState(() => toList(analysis?.missingInformation).join('\n'));
  const [notesOpen, setNotesOpen] = useState(false);

  const moveRoom = (index, delta) => {
    const target = index + delta;
    if (target < 0 || target >= rooms.length) return;
    setRooms((prev) => {
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const removeRoom = (index) => {
    setRooms((prev) => prev.filter((_, i) => i !== index));
  };

  const addRoom = () => {
    const clean = newRoom.trim();
    if (!clean) return;
    if (!rooms.some((r) => r.toLowerCase() === clean.toLowerCase())) {
      setRooms((prev) => [...prev, clean]);
    }
    setNewRoom('');
  };

  function submit(event) {
    event.preventDefault();
    onConfirm({
      rooms,
      entrancePositions: entrance.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean),
      missingInformation: toList(unknowns),
    });
  }

  return (
    <form aria-labelledby="estate-analysis-title" onSubmit={submit} className={panel}>
      <StepPills step={1} />

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="estate-analysis-title" className="text-lg font-bold tracking-tight text-white">
            Confirm Your Property Tour
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-white/60">
            Check the room order and entrance before we generate your photorealistic scene images.
          </p>
        </div>
        {analysis?.propertyType && (
          <span className="rounded-full border border-white/12 bg-white/[0.05] px-3 py-1 text-[11px] font-medium text-white/80">
            {analysis.propertyType}
          </span>
        )}
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1.3fr_1fr]">
        {/* Left: Numbered Room Tour Order */}
        <div className="rounded-2xl border border-white/[0.08] bg-black/35 p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-white">
              Room Tour Order ({rooms.length})
            </span>
            <span className="text-[10.5px] text-white/45">Top rooms appear first</span>
          </div>

          {rooms.length > 0 ? (
            <ol className="space-y-1.5">
              {rooms.map((room, idx) => (
                <li
                  key={`${room}-${idx}`}
                  className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-[#12151e] px-2.5 py-2"
                >
                  <span className="grid size-6 shrink-0 place-items-center rounded-lg bg-[#D5FF40]/15 font-mono text-[11px] font-bold text-[#e6ff70]">
                    {idx + 1}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-xs font-medium text-white">
                    {room}
                  </span>
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveRoom(idx, -1)}
                      aria-label={`Move ${room} up`}
                      className="grid size-7 place-items-center rounded-lg text-white/55 hover:bg-white/10 hover:text-white disabled:opacity-25 cursor-pointer"
                    >
                      <ArrowUp className="size-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === rooms.length - 1}
                      onClick={() => moveRoom(idx, 1)}
                      aria-label={`Move ${room} down`}
                      className="grid size-7 place-items-center rounded-lg text-white/55 hover:bg-white/10 hover:text-white disabled:opacity-25 cursor-pointer"
                    >
                      <ArrowDown className="size-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeRoom(idx)}
                      aria-label={`Remove ${room}`}
                      className="grid size-7 place-items-center rounded-lg text-white/45 hover:bg-rose-500/15 hover:text-rose-300 cursor-pointer"
                    >
                      <X className="size-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <p className="rounded-xl border border-dashed border-white/12 px-3 py-4 text-center text-xs text-white/50">
              Add at least one room below to include in your film.
            </p>
          )}

          <div className="flex items-center gap-1.5 pt-1">
            <input
              type="text"
              value={newRoom}
              onChange={(e) => setNewRoom(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addRoom();
                }
              }}
              placeholder="Add a room (e.g. Balcony, Pooja Room)"
              className="min-w-0 flex-1 rounded-xl border border-white/12 bg-neutral-950/90 px-3 py-2 text-xs text-white placeholder:text-white/40 focus:border-[#D5FF40]/60 focus:outline-none"
            />
            <button
              type="button"
              disabled={!newRoom.trim()}
              onClick={addRoom}
              className="inline-flex h-9 shrink-0 items-center gap-1 rounded-xl border border-white/15 bg-white/[0.06] px-3 text-xs font-semibold text-white hover:border-[#D5FF40]/60 hover:text-[#D5FF40] disabled:opacity-40 cursor-pointer"
            >
              <Plus className="size-3.5" aria-hidden="true" />
              Add
            </button>
          </div>
        </div>

        {/* Right: Entrance + Optional Notes */}
        <div className="space-y-3">
          <div className="rounded-2xl border border-white/[0.08] bg-black/35 p-3.5">
            <label htmlFor="estate-review-entrance" className="flex items-center gap-1.5 text-xs font-semibold text-white">
              <Compass className="size-3.5 text-[#D5FF40]" aria-hidden="true" />
              <span>Main Entrance</span>
            </label>
            <p className="mt-0.5 text-[11px] text-white/50">
              Where the tour enters the home.
            </p>
            <input
              id="estate-review-entrance"
              type="text"
              value={entrance}
              maxLength={300}
              onChange={(e) => setEntrance(e.target.value)}
              placeholder="e.g. South-East entry porch into Living Room"
              className="mt-2 w-full rounded-xl border border-white/12 bg-neutral-950/90 px-3 py-2 text-xs text-white placeholder:text-white/40 focus:border-[#D5FF40]/60 focus:outline-none"
            />
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-black/35 p-3.5">
            <button
              type="button"
              onClick={() => setNotesOpen((v) => !v)}
              className="flex w-full items-center justify-between text-left text-xs font-semibold text-white/80 hover:text-white cursor-pointer"
            >
              <span>Additional Notes (Optional)</span>
              <ChevronDown className={`size-4 transition-transform ${notesOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
            </button>
            {notesOpen && (
              <textarea
                id="estate-review-unknowns"
                rows={3}
                maxLength={900}
                value={unknowns}
                onChange={(e) => setUnknowns(e.target.value)}
                placeholder="Any extra architectural notes or details not visible on the plan..."
                className="mt-2 w-full resize-y rounded-xl border border-white/12 bg-neutral-950/90 px-3 py-2 text-xs text-white placeholder:text-white/40 focus:border-[#D5FF40]/60 focus:outline-none"
              />
            )}
          </div>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-white/[0.08] pt-4">
        <button type="submit" className={primaryBtn}>
          <Sparkles className="size-4 fill-current" aria-hidden="true" />
          <span>Confirm &amp; Create Scene Images</span>
          <ArrowRight className="size-4" aria-hidden="true" />
        </button>
      </div>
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
      <StepPills step={2} />

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="estate-keyframe-title" className="text-lg font-bold tracking-tight text-white">
            Approve Your Scene Images ({frames.length})
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-white/60">
            Check each furnished room image below. Regenerate any angle you want to improve before generating the video.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={onEditDetails} className={secondaryBtn}>
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            <span>Edit Rooms</span>
          </button>
          <button data-zl-action="generate" type="button" onClick={onApprove} className={primaryBtn}>
            <Sparkles className="size-4 fill-current" aria-hidden="true" />
            <span>Approve &amp; Generate Video</span>
          </button>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        {frames.map(([key, frame], idx) => {
          const isMaster = key === 'master';
          return (
            <figure
              key={key}
              className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#10121a] transition-colors hover:border-white/20"
            >
              <div className="relative aspect-[4/3] overflow-hidden bg-black">
                <a
                  href={frame.url}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`Open full size ${frame.name}`}
                  className="block size-full"
                >
                  <img
                    src={frame.url}
                    alt={frame.name}
                    loading="lazy"
                    className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </a>
                <span className="pointer-events-none absolute left-2.5 top-2.5 rounded-full border border-white/15 bg-black/75 px-2.5 py-0.5 text-[10px] font-bold text-white backdrop-blur-sm">
                  {isMaster ? 'Master View' : `Scene ${idx}`}
                </span>
                <a
                  href={frame.url}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`View ${frame.name} full size`}
                  className="absolute right-2.5 top-2.5 grid size-7 place-items-center rounded-full bg-black/70 text-white/75 opacity-0 transition-opacity hover:text-white group-hover:opacity-100"
                >
                  <ExternalLink className="size-3.5" aria-hidden="true" />
                </a>
              </div>

              <figcaption className="flex items-center justify-between gap-2 p-3">
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-white">{frame.name}</p>
                  <p className="mt-0.5 text-[10.5px] text-white/50">
                    {frame.role === 'generated' ? 'AI Furnished View' : 'Uploaded Photo'}
                  </p>
                </div>
                {frame.role === 'generated' && (
                  <button
                    data-zl-action="generate"
                    type="button"
                    onClick={() => onRegenerate(key)}
                    aria-label={`Regenerate ${frame.name}`}
                    className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[#D5FF40]/35 bg-[#D5FF40]/10 px-2.5 py-1.5 text-[11px] font-semibold text-[#e6ff70] hover:bg-[#D5FF40] hover:text-black transition-colors cursor-pointer"
                  >
                    <RotateCcw className="size-3" aria-hidden="true" />
                    <span>Redo</span>
                  </button>
                )}
              </figcaption>
            </figure>
          );
        })}
      </div>
    </section>
  );
}
