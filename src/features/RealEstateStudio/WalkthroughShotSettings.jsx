import React, { useRef, useState } from 'react';
import { Camera, Plus, Upload, X } from 'lucide-react';
import { vivixReferenceCredits } from '../../config/vivixVideo';
import { cn } from '../../lib/utils';
import { WALKTHROUGH_CAMERAS } from './propertyFilmDirector';

function ShotImagePicker({ label, automatic, images, imageId, uploaded, onSelect, onUpload }) {
  const input = useRef(null);
  const selected = uploaded || images.find(({ id }) => id === imageId);
  return (
    <div className="min-w-0 rounded-xl border border-white/[0.08] bg-neutral-900/75 p-2">
      <div className="mb-1 flex min-h-8 items-center justify-between gap-1">
        <span className="text-xs font-semibold text-white/85">{label}</span>
        {selected && (
          <button type="button" onClick={() => onSelect('')} aria-label={`Clear ${label}`} className="grid size-8 place-items-center rounded-md text-white/65 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]">
            <X className="size-4" aria-hidden="true" />
          </button>
        )}
      </div>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" aria-label={`${label} File`} className="hidden" onChange={(event) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (file) void onUpload(file);
      }} />
      <button type="button" onClick={() => input.current?.click()} aria-label={`${selected ? 'Replace' : 'Upload'} ${label}`}
        className="relative flex aspect-[4/3] min-h-20 w-full items-center justify-center overflow-hidden rounded-lg border border-dashed border-white/20 bg-neutral-950 text-white/70 hover:border-[#D5FF40]/60 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]">
        {selected ? (
          <>
            <img src={selected.previewUrl || selected.url} alt="" className="absolute inset-0 size-full object-cover" />
            <span className="absolute inset-x-0 bottom-0 bg-black/80 p-1.5 text-[11px] font-medium text-white">Replace Image</span>
          </>
        ) : (
          <span className="flex flex-col items-center gap-1 text-[11px] font-medium"><Plus className="size-4 text-[#D5FF40]" aria-hidden="true" /> Upload Image</span>
        )}
      </button>
      {images.length > 0 && (
        <select aria-label={`Use a property photo for ${label}`} className="real-estate-select mt-2 min-h-9" value={uploaded ? '' : selected?.id || ''} onChange={(event) => onSelect(event.target.value)}>
          <option value="">{uploaded ? 'Choose Photo' : automatic}</option>
          {images.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </select>
      )}
      {(selected || images.length === 0) && <p className="mt-2 truncate text-[11px] text-white/60" title={selected?.name}>{selected?.name || automatic}</p>}
    </div>
  );
}

export default function WalkthroughShotSettings({
  controls, duration, images, isVivixEngine, quality, disabled, onChange, onUploadImage, onUploadMotion, hasFilm,
}) {
  const [slot, setSlot] = useState('room-1');
  const motionInput = useRef(null);
  const settings = controls[slot] || {};
  const useReferences = isVivixEngine && settings.mode === 'references';
  const camera = settings.camera || 'push';
  const motion = settings.motionReference;
  const roomCount = Math.max(1, Math.floor((duration - 25) / 5));
  const extraCredits = useReferences ? vivixReferenceCredits(quality, 1, motion?.duration) : 0;
  const referenceOptions = images.filter((image) => image.type !== 'application/pdf');
  const showLast = useReferences || camera !== 'locked';
  const changePhoto = (frame, id) => onChange(slot, { [`${frame}Image`]: null, [`${frame}ImageId`]: id });

  return (
    <section aria-label="Interior Shot Settings">
      <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
        <Camera className="size-4 text-[#D5FF40]" aria-hidden="true" />
        Interior Shots
      </h2>
      <fieldset disabled={disabled} className="mt-2 grid min-w-0 grid-cols-2 gap-3">
        <label className="min-w-0">
          <span className="mb-1.5 block text-xs text-white/75">Shot</span>
          <select className="real-estate-select" value={slot} aria-describedby="estate-interior-shot-help" onChange={(event) => setSlot(event.target.value)}>
            <option value="entry">Entrance</option>
            {Array.from({ length: roomCount }, (_, index) => (
              <option key={index} value={`room-${index + 1}`}>{index === 0 ? 'First Interior' : `Interior ${index + 1}`}</option>
            ))}
            {slot.startsWith('room-') && Number(slot.slice(5)) > roomCount && <option value={slot}>Interior {slot.slice(5)}</option>}
          </select>
        </label>
        <label className="min-w-0">
          <span className="mb-1.5 block text-xs text-white/75">Input Mode</span>
          <select className="real-estate-select" value={useReferences ? 'references' : 'keyframes'} onChange={(event) => onChange(slot, { mode: event.target.value })}>
            <option value="keyframes">Keyframes</option>
            {isVivixEngine && <option value="references">Motion References</option>}
          </select>
        </label>
        <p id="estate-interior-shot-help" className="col-span-2 text-pretty text-xs leading-relaxed text-white/60">
          {slot === 'entry'
            ? 'Entrance is the doorway shot in floor-plan films of 30 seconds or longer.'
            : slot === 'room-1'
              ? 'First Interior is the first room shown. It’s available from 25 seconds in floor-plan films.'
              : 'Later room shots depend on the floor plan and the film duration.'}
        </p>
        <label className="col-span-2 min-w-0">
          <span className="mb-1.5 block text-xs text-white/75">Camera Movement</span>
          <select className="real-estate-select" value={camera} disabled={useReferences && Boolean(motion)} onChange={(event) => onChange(slot, { camera: event.target.value })}>
            {useReferences && motion && <option value={camera}>Follow Uploaded Motion</option>}
            {!(useReferences && motion) && Object.entries(WALKTHROUGH_CAMERAS).map(([value, option]) => <option key={value} value={value}>{option.label}</option>)}
          </select>
        </label>
        <div className="col-span-2 space-y-2">
          <p className="text-pretty text-xs leading-relaxed text-white/60">
            {useReferences
              ? 'Room images guide the look. An uploaded clip guides the camera move.'
              : showLast
                ? 'Use two views of the same space. The video starts at the first frame and moves toward the last. Leave either frame on Auto and ZeroLens will prepare it.'
                : 'Locked Shot holds the first composition. Leave it on Auto to match a property photo or generate an image.'}
          </p>
          <div className={cn('grid gap-2', showLast && 'grid-cols-2')}>
            <ShotImagePicker
              label={useReferences ? 'Room Image' : 'First Frame'} automatic="Auto From Property"
              images={referenceOptions} imageId={settings.firstImageId} uploaded={settings.firstImage}
              onSelect={(id) => changePhoto('first', id)} onUpload={(file) => onUploadImage(slot, 'first', file)}
            />
            {showLast && <ShotImagePicker
              label={useReferences ? 'Second Room Image' : 'Last Frame'} automatic={useReferences ? 'Optional' : 'Auto From First'}
              images={referenceOptions} imageId={settings.lastImageId} uploaded={settings.lastImage}
              onSelect={(id) => changePhoto('last', id)} onUpload={(file) => onUploadImage(slot, 'last', file)}
            />}
          </div>
        </div>
        {useReferences && (
          <div className="col-span-2 min-w-0">
            <input ref={motionInput} type="file" accept=".mp4,.mov,.webm,video/mp4,video/quicktime,video/webm" className="hidden" onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              void onUploadMotion(slot, file);
            }} />
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => motionInput.current?.click()} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-white/10 px-3 text-xs text-white/80 hover:border-white/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40] disabled:opacity-50">
                <Upload className="size-3.5" aria-hidden="true" />{motion ? 'Replace Motion Clip' : 'Upload Motion Clip'}
              </button>
              {motion && (
                <>
                  <span className="min-w-0 max-w-40 truncate text-xs text-white/65" title={motion.name}>{motion.name}</span>
                  <button type="button" onClick={() => onChange(slot, { motionReference: null })} aria-label="Remove motion clip" className="grid size-10 place-items-center rounded-lg text-white/65 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]">
                    <X className="size-4" aria-hidden="true" />
                  </button>
                </>
              )}
            </div>
            <p className="mt-1 text-pretty text-xs text-white/55">MP4, MOV, or WebM up to 15 seconds and 20 MB. Keep the clip short to reduce reference fees.</p>
            <p className="mt-1 text-xs tabular-nums text-white/65">+{extraCredits} reference credits for this shot</p>
          </div>
        )}
      </fieldset>
      {hasFilm && <p className="mt-1 text-pretty text-xs text-white/55">Regenerate an interior shot to apply its new settings to this film.</p>}
    </section>
  );
}
