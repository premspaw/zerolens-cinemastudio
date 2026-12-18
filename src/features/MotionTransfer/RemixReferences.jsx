import React from 'react';
import { Check, FolderOpen, ImagePlus, Plus, X } from 'lucide-react';
import RemixArt from './RemixArt';

export const replacements = [
  {
    id: 'person',
    label: 'Person',
    color: '#c8afff',
    hint: 'Change who’s on camera',
    example: 'Replace the person on the left with @Person. Keep the original gestures.',
  },
  {
    id: 'location',
    label: 'Background',
    color: '#7be6d8',
    hint: 'Move the scene to a new place',
    example: 'Move the scene to a quiet beach at sunset. Keep the people in place.',
  },
  {
    id: 'object',
    label: 'Object',
    color: '#ffb580',
    hint: 'Swap a product or prop',
    example: 'Replace the bottle in the left hand with @Object. Keep the label facing forward.',
  },
];

export function ReplacementPicker({ active, select, added }) {
  return (
    <nav aria-label="What to replace" className="rm-choices">
      {replacements.map(({ id, label, color, hint }) => (
        <button
          type="button"
          key={id}
          style={{ '--tone': color }}
          aria-pressed={active === id}
          onClick={() => select(id)}
        >
          <RemixArt kind={id} />
          <strong>{label}</strong>
          <small>{hint}</small>
          {added[id] && (
            <span className="rm-added">
              <Check size={14} aria-label="Reference added" />
            </span>
          )}
        </button>
      ))}
    </nav>
  );
}

export function References({ title, photos, setPhotos, input, limit, onVault, children }) {
  const pick = () => input.current?.click();
  return (
    <section className="rm-stack">
      <div className="rm-line rm-between">
        <h2>{title}</h2>
        {photos.length < limit && (
          <button type="button" className="rm-link" onClick={onVault}>
            <FolderOpen size={17} />
            Project Box
          </button>
        )}
      </div>
      {photos.length === 0 ? (
        <button type="button" onClick={pick} className="rm-upload">
          <ImagePlus size={32} strokeWidth={1.6} />
          <strong>Add {title}</strong>
          <small>Up to {limit} images · 10 MB each</small>
        </button>
      ) : (
        <div className="rm-photos">
          {photos.map((photo, i) => (
            <div key={photo.id}>
              <img src={photo.previewUrl} alt={title + ' ' + (i + 1)} />
              <button
                type="button"
                aria-label={'Remove ' + title + ' ' + (i + 1)}
                onClick={() => setPhotos((prev) => prev.filter((p) => p.id !== photo.id))}
              >
                <X size={16} />
              </button>
            </div>
          ))}
          {photos.length < limit && (
            <button type="button" aria-label={'Add another ' + title} onClick={pick}>
              <Plus />
            </button>
          )}
        </div>
      )}
      {children}
    </section>
  );
}
