import React, { useEffect, useRef, useState } from 'react';
import { Camera, ChevronDown, Clock, X } from 'lucide-react';
import { cn } from '../../lib/utils';
import { WALKTHROUGH_CAMERAS } from './propertyFilmDirector';
import RealEstateDropUp from './RealEstateDropUp';

function CameraMoveDiagram({ move, active, compact = false }) {
  const stroke = active ? '#D5FF40' : '#94a3b8';
  const fill = active ? 'rgba(213,255,64,0.16)' : 'rgba(255,255,255,0.06)';
  return (
    <svg
      viewBox="0 0 56 36"
      fill="none"
      className={cn('shrink-0', compact ? 'h-5 w-7' : 'h-6 w-9')}
      aria-hidden="true"
    >
      <path d="M6 31L16 14H40L50 31H6Z" fill={fill} stroke="rgba(255,255,255,0.18)" strokeWidth="1.2" />
      <path d="M16 14V6H40V14" stroke="rgba(255,255,255,0.14)" strokeWidth="1.1" />
      {move === 'push' && (
        <>
          <path d="M28 29V15" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M23.5 19.5L28 14.5L32.5 19.5" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="28" cy="29.5" r="2.2" fill={stroke} />
        </>
      )}
      {move === 'pull' && (
        <>
          <path d="M28 15V29" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M23.5 24.5L28 29.5L32.5 24.5" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="28" cy="14.5" r="2.2" fill={stroke} />
        </>
      )}
      {move === 'slide' && (
        <>
          <path d="M15 23H41" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M36 18.5L41.5 23L36 27.5" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="15" cy="23" r="2.2" fill={stroke} />
        </>
      )}
      {move === 'slide-left' && (
        <>
          <path d="M41 23H15" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M20 18.5L14.5 23L20 27.5" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="41" cy="23" r="2.2" fill={stroke} />
        </>
      )}
      {move === 'locked' && (
        <>
          <rect x="21" y="16" width="14" height="10" rx="2.5" stroke={stroke} strokeWidth="2.1" />
          <circle cx="28" cy="21" r="2.2" fill={stroke} />
          <path d="M28 26V31M23 31H33" stroke={stroke} strokeWidth="1.7" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

const SHOT_TEMPLATES = [
  {
    value: 'camera',
    label: 'Camera Move',
    shortLabel: 'Camera Move',
    desc: 'Upload 1 room photo and generate a smooth 5s camera move',
    icon: <Camera className="size-3.5 text-[#D5FF40]" aria-hidden="true" />,
  },
  {
    value: 'timelapse',
    label: 'Work / Timelapse',
    shortLabel: 'Work / Timelapse',
    desc: 'Bare room (Before) to finished interior (After) construction timelapse',
    icon: <Clock className="size-3.5 text-[#D5FF40]" aria-hidden="true" />,
  },
];

const CAMERA_MOVES = [
  { value: 'push', short: 'Push-In', desc: 'Smooth dolly forward' },
  { value: 'pull', short: 'Pull-Out', desc: 'Slow reveal backward' },
  { value: 'slide', short: 'Slide Right', desc: 'Lateral track right' },
  { value: 'slide-left', short: 'Slide Left', desc: 'Lateral track left' },
  { value: 'locked', short: 'Locked', desc: 'Static ambient tripod' },
];

function ShotFrame3DIcon({ variant = 'first' }) {
  const accent = variant === 'last' ? '#38bdf8' : '#D5FF40';
  const accentSoft = variant === 'last' ? 'rgba(56,189,248,0.22)' : 'rgba(213,255,64,0.22)';
  return (
    <div className="relative flex size-10 items-center justify-center">
      <div
        className="pointer-events-none absolute inset-0 rounded-xl blur-md opacity-70 transition-opacity group-hover:opacity-100"
        style={{ background: accentSoft }}
      />
      <div className="relative flex size-9 items-center justify-center rounded-xl border border-white/15 bg-gradient-to-b from-white/[0.14] via-white/[0.05] to-black/50 shadow-[inset_0_1px_1px_rgba(255,255,255,0.28),0_6px_14px_rgba(0,0,0,0.55)] transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:scale-105">
        <svg viewBox="0 0 24 24" fill="none" className="size-4.5" aria-hidden="true">
          <rect x="3" y="5" width="18" height="14" rx="3" stroke="rgba(255,255,255,0.75)" strokeWidth="1.6" />
          <circle cx="8.5" cy="10" r="1.5" fill={accent} />
          <path d="M5.5 16.5L10.5 12L14 15L16.5 12.8L19.5 16.5" stroke={accent} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    </div>
  );
}

function ShotImagePicker({ label, automatic, images, imageId, uploaded, onSelect, onUpload, disabled, variant = 'first', wide = false }) {
  const input = useRef(null);
  const selected = uploaded || images.find(({ id }) => id === imageId);
  return (
    <div className="min-w-0 rounded-2xl border border-white/[0.09] bg-neutral-950/75 p-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
      <div className="mb-1.5 flex min-h-6 items-center justify-between gap-1 px-0.5">
        <span className="truncate text-[11px] font-semibold tracking-tight text-white/85">{label}</span>
        {selected && (
          <button
            type="button"
            onClick={() => onSelect('')}
            aria-label={`Clear ${label}`}
            className="grid size-6 shrink-0 place-items-center rounded-lg text-white/55 hover:bg-rose-500/20 hover:text-rose-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40] cursor-pointer"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" aria-label={`${label} File`} className="hidden" onChange={(event) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (file) void onUpload(file);
      }} />
      <button
        type="button"
        onClick={() => input.current?.click()}
        aria-label={`${selected ? 'Replace' : 'Upload'} ${label}`}
        title={selected?.name || `Upload ${label}`}
        className={cn(
          'group relative flex w-full flex-col items-center justify-center overflow-hidden rounded-xl transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40] cursor-pointer',
          wide ? 'h-32' : 'aspect-[4/3] min-h-24',
          selected
            ? 'border border-white/15 bg-black shadow-[0_8px_20px_rgba(0,0,0,0.45)] hover:border-[#D5FF40]/60'
            : 'border border-white/[0.12] bg-gradient-to-b from-[#1a1d27] via-[#12141c] to-[#0a0b10] shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_8px_18px_rgba(0,0,0,0.45)] hover:-translate-y-0.5 hover:border-[#D5FF40]/55',
        )}
      >
        {selected ? (
          <>
            <img src={selected.previewUrl || selected.url} alt="" className="absolute inset-0 size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
            <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-0 transition-opacity duration-200 group-hover:opacity-100" />
            <span className="pointer-events-none absolute bottom-1.5 right-1.5 rounded-full border border-white/20 bg-black/70 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-md opacity-0 transition-opacity duration-200 group-hover:opacity-100">
              Replace
            </span>
          </>
        ) : (
          <>
            <div className={cn(
              'pointer-events-none absolute -top-6 -right-6 size-16 rounded-full blur-xl transition-colors',
              variant === 'last' ? 'bg-sky-400/15 group-hover:bg-sky-400/25' : 'bg-[#D5FF40]/12 group-hover:bg-[#D5FF40]/22',
            )} />
            <ShotFrame3DIcon variant={variant} />
            <span className="mt-1 text-[10.5px] font-semibold tracking-tight text-white/80 group-hover:text-white">
              {automatic}
            </span>
          </>
        )}
      </button>
      {images.length > 0 && (
        <RealEstateDropUp
          className="mt-1.5"
          menuTitle={`Use a Property Photo for ${label}`}
          value={uploaded ? '' : selected?.id || ''}
          options={[{ value: '', label: uploaded ? 'Choose Photo' : 'Pick From Property' }, ...images.map(({ id, name }) => ({ value: id, label: name }))]}
          onChange={onSelect}
          disabled={disabled}
        />
      )}
    </div>
  );
}

function CameraMovePillPicker({ value, onChange, disabled }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const current = CAMERA_MOVES.find((item) => item.value === value) || CAMERA_MOVES[0];

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        disabled={disabled}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'inline-flex h-9 items-center gap-1.5 rounded-full border px-2.5 text-[11.5px] font-semibold transition-all cursor-pointer disabled:opacity-50',
          open
            ? 'border-[#D5FF40]/60 bg-[#D5FF40]/15 text-[#e6ff70] shadow-[0_0_16px_rgba(213,255,64,0.16)]'
            : 'border-white/14 bg-gradient-to-b from-[#1b1f2c] to-[#10131b] text-white/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_4px_12px_rgba(0,0,0,0.4)] hover:border-[#D5FF40]/45 hover:text-white',
        )}
      >
        <CameraMoveDiagram move={current.value} active compact />
        <span className="truncate">{current.short}</span>
        <ChevronDown className={cn('size-3.5 text-white/60 transition-transform duration-150', open && 'rotate-180 text-[#D5FF40]')} aria-hidden="true" />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Camera Movement"
          className="absolute bottom-full right-0 z-50 mb-2 w-60 rounded-2xl border border-white/18 bg-[#12151f] p-2 shadow-[0_20px_50px_rgba(0,0,0,0.85)]"
        >
          <div className="mb-1.5 flex items-center justify-between px-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-white/55">Camera Movement</span>
            <span className="text-[10px] text-[#D5FF40]/80">5s clip</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {CAMERA_MOVES.map(({ value: moveVal, short }) => {
              const active = value === moveVal;
              return (
                <button
                  key={moveVal}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => {
                    onChange(moveVal);
                    setOpen(false);
                  }}
                  className={cn(
                    'flex items-center gap-1.5 rounded-xl border px-2 py-1.5 text-left transition-all cursor-pointer',
                    active
                      ? 'border-[#D5FF40]/65 bg-[#D5FF40]/14 text-[#e6ff70]'
                      : 'border-white/10 bg-neutral-950/90 text-white/80 hover:border-white/25 hover:text-white',
                  )}
                >
                  <CameraMoveDiagram move={moveVal} active={active} compact />
                  <span className="truncate text-[11px] font-semibold">{short}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default function WalkthroughShotSettings({
  controls, images, disabled, onChange, onUploadImage, hasFilm,
}) {
  const slot = 'room-1';
  const settings = controls[slot] || {};
  const shotTemplate = settings.shotTemplate === 'timelapse' ? 'timelapse' : 'camera';
  const isTimelapse = shotTemplate === 'timelapse';
  const camera = Object.hasOwn(WALKTHROUGH_CAMERAS, settings.camera) ? settings.camera : 'push';
  const referenceOptions = images.filter((image) => image.type !== 'application/pdf');
  const changePhoto = (frame, id) => onChange(slot, { [`${frame}Image`]: null, [`${frame}ImageId`]: id });

  return (
    <section aria-label="Shot Studio" className="space-y-2.5">
      <div className="rounded-2xl border border-white/[0.1] bg-gradient-to-b from-[#171a24]/95 via-[#11131b]/95 to-[#0b0d13]/95 p-2.5 space-y-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.09),0_12px_28px_rgba(0,0,0,0.45)]">
        {/* Upload Area: 1 photo for Camera Move, 2 photos (Before / After) for Work Timelapse */}
        <fieldset disabled={disabled} className="space-y-2.5">
          <div className={cn('grid gap-2', isTimelapse ? 'grid-cols-2' : 'grid-cols-1')}>
            <ShotImagePicker
              variant="first"
              wide={!isTimelapse}
              label={isTimelapse ? 'Empty Room (Before)' : 'Room Photo'}
              automatic={isTimelapse ? 'Upload Before' : 'Upload Room Photo'}
              images={referenceOptions}
              imageId={settings.firstImageId}
              uploaded={settings.firstImage}
              onSelect={(id) => changePhoto('first', id)}
              onUpload={(file) => onUploadImage(slot, 'first', file)}
              disabled={disabled}
            />
            {isTimelapse && (
              <ShotImagePicker
                variant="last"
                label="Finished Interior (After)"
                automatic="Upload After"
                images={referenceOptions}
                imageId={settings.lastImageId}
                uploaded={settings.lastImage}
                onSelect={(id) => changePhoto('last', id)}
                onUpload={(file) => onUploadImage(slot, 'last', file)}
                disabled={disabled}
              />
            )}
          </div>

          {/* Compact Pill Controls Row below the photo placeholder */}
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <RealEstateDropUp
              compact
              menuTitle="Shot Template"
              ariaLabel="Shot Template"
              value={shotTemplate}
              options={SHOT_TEMPLATES}
              disabled={disabled}
              minMenuWidth={230}
              onChange={(next) => {
                if (next === 'timelapse') {
                  onChange(slot, { shotTemplate: 'timelapse', mode: 'keyframes', camera: 'locked' });
                } else {
                  onChange(slot, { shotTemplate: 'camera', mode: 'keyframes', camera: camera === 'locked' ? 'push' : camera });
                }
              }}
              triggerClassName="h-9 min-h-9 rounded-full border-white/14 bg-gradient-to-b from-[#1b1f2c] to-[#10131b] px-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_4px_12px_rgba(0,0,0,0.4)]"
            />

            {!isTimelapse && (
              <CameraMovePillPicker
                value={camera}
                disabled={disabled}
                onChange={(nextMove) => onChange(slot, { camera: nextMove })}
              />
            )}
          </div>

          <p className="text-pretty px-0.5 text-[11px] leading-relaxed text-white/55">
            {isTimelapse
              ? 'Upload an empty bare room (Before) and finished interior (After) to generate a 5s step-by-step work timelapse.'
              : 'Upload 1 room photo, pick your camera move pill below, and press Generate.'}
          </p>
        </fieldset>
      </div>
      {hasFilm && <p className="px-1 text-pretty text-[11px] text-white/50">Shots generate standalone 5s clips and auto-save to your account.</p>}
    </section>
  );
}
