import React, { useState } from 'react';
import {
  Video, Music, Image as ImageIcon, Film, Hash
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import { useAppStore } from '../../../store';
import { ReferenceBundleDeck } from './ReferenceBundleDeck';

const MAX_IMAGES = 10;
const MAX_VIDEOS = 5;
const MAX_AUDIOS = 5;

export function Magi2Tab({
  magi2Images = [],
  magi2Videos = [],
  magi2Audios = [],
  magi2Seed = '',
  setMagi2Seed,
  magi2ImageInputRef,
  magi2VideoInputRef,
  magi2AudioInputRef,
  handleRemoveMagi2Image,
  handleRemoveMagi2Video,
  handleRemoveMagi2Audio,
  setGalleryPickerSlot,
  insertTagAtCursor,
  renderPromptStudio,
}) {
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [bundleOpen, setBundleOpen] = useState(false);
  const isMobileKeyboardOpen = useAppStore((s) => s.isMobileKeyboardOpen);

  const items = [
    ...magi2Images.map((url, idx) => ({
      id: `magi_img_${idx}`,
      type: 'image',
      url,
      tag: `@image${idx + 1}`,
      onRemove: () => handleRemoveMagi2Image(idx),
    })),
    ...magi2Videos.map((v, idx) => ({
      id: `magi_vid_${idx}`,
      type: 'video',
      url: typeof v === 'string' ? v : v.url,
      duration: typeof v === 'object' ? v.duration : 0,
      tag: `@video${idx + 1}`,
      onRemove: () => handleRemoveMagi2Video(idx),
    })),
    ...magi2Audios.map((a, idx) => ({
      id: `magi_aud_${idx}`,
      type: 'audio',
      url: typeof a === 'string' ? a : a.url,
      name: typeof a === 'object' ? a.name : `Audio ${idx + 1}`,
      duration: typeof a === 'object' ? a.duration : 0,
      tag: `@audio${idx + 1}`,
      onRemove: () => handleRemoveMagi2Audio(idx),
    })),
  ];

  const maxTotal = MAX_IMAGES + MAX_VIDEOS + MAX_AUDIOS;

  return (
    <div className="flex-1 flex flex-col gap-2.5 min-h-0">
      {/* Reference Assets Card — Zero redundant header text, full height dedicated to 3D Deck */}
      <div
        className={cn(
          'p-2 rounded-2xl bg-neutral-900/75 border border-white/[0.08] relative transition-all shrink-0',
          addMenuOpen || bundleOpen ? 'z-30' : 'z-10'
        )}
      >
        {/* Strict 4-Column Framer Stacked Deck */}
        <ReferenceBundleDeck
          items={items}
          maxTotal={maxTotal}
          emptyLabel="Add Reference (Optional)"
          emptySubtitle={`Text-to-video or up to ${MAX_IMAGES} images · ${MAX_VIDEOS} videos · ${MAX_AUDIOS} audio`}
          countsSummary={`Img ${magi2Images.length}/${MAX_IMAGES} · Vid ${magi2Videos.length}/${MAX_VIDEOS} · Aud ${magi2Audios.length}/${MAX_AUDIOS}`}
          bundleOpen={bundleOpen}
          setBundleOpen={setBundleOpen}
          onInsertTag={(tag) => insertTagAtCursor?.(tag)}
          onAddClick={() => {
            setBundleOpen(false);
            setAddMenuOpen((prev) => !prev);
          }}
        />

        {/* Add Reference Dropdown Menu — anchored flush to card edges so it never overflows */}
        {addMenuOpen && (
          <>
            <div
              className="fixed inset-0 z-[240] bg-black/40"
              onClick={() => setAddMenuOpen(false)}
            />
            <div className="absolute left-0 right-0 top-full mt-2 z-[250] bg-neutral-900 border border-white/[0.12] rounded-2xl p-1.5 shadow-2xl space-y-1">
              <button
                type="button"
                disabled={magi2Images.length >= MAX_IMAGES}
                onClick={() => {
                  setAddMenuOpen(false);
                  magi2ImageInputRef?.current?.click();
                }}
                className="w-full px-2.5 py-2 rounded-xl text-left text-xs font-semibold text-neutral-200 hover:text-white hover:bg-white/[0.07] disabled:opacity-40 flex items-center gap-2 transition-colors cursor-pointer"
              >
                <ImageIcon size={13} className="text-amber-400" />
                <span className="tabular-nums">Upload Image ({magi2Images.length}/{MAX_IMAGES})</span>
              </button>
              <button
                type="button"
                disabled={magi2Images.length >= MAX_IMAGES}
                onClick={() => {
                  setAddMenuOpen(false);
                  useAppStore.getState().openProjectVault('character');
                }}
                className="w-full px-2.5 py-2 rounded-xl text-left text-xs font-semibold text-[#d9ff52] hover:text-white hover:bg-[#c8f135]/15 disabled:opacity-40 flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Film size={13} className="text-[#c8f135]" />
                <span>Pick from Project Box</span>
              </button>
              <button
                type="button"
                disabled={magi2Videos.length >= MAX_VIDEOS}
                onClick={() => {
                  setAddMenuOpen(false);
                  magi2VideoInputRef?.current?.click();
                }}
                className="w-full px-2.5 py-2 rounded-xl text-left text-xs font-semibold text-neutral-200 hover:text-white hover:bg-white/[0.07] disabled:opacity-40 flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Video size={13} className="text-cyan-400" />
                <span className="tabular-nums">Upload Video 2–30s ({magi2Videos.length}/{MAX_VIDEOS})</span>
              </button>
              <button
                type="button"
                disabled={magi2Videos.length >= MAX_VIDEOS}
                onClick={() => {
                  setAddMenuOpen(false);
                  setGalleryPickerSlot({ type: 'magi2_video', slotIdx: magi2Videos.length });
                }}
                className="w-full px-2.5 py-2 rounded-xl text-left text-xs font-semibold text-neutral-200 hover:text-white hover:bg-white/[0.07] disabled:opacity-40 flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Film size={13} className="text-cyan-400" />
                <span>Video from Gallery</span>
              </button>
              <button
                type="button"
                disabled={magi2Audios.length >= MAX_AUDIOS}
                onClick={() => {
                  setAddMenuOpen(false);
                  magi2AudioInputRef?.current?.click();
                }}
                className="w-full px-2.5 py-2 rounded-xl text-left text-xs font-semibold text-neutral-200 hover:text-white hover:bg-white/[0.07] disabled:opacity-40 flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Music size={13} className="text-emerald-400" />
                <span className="tabular-nums">Upload Audio MP3/WAV ({magi2Audios.length}/{MAX_AUDIOS})</span>
              </button>
            </div>
          </>
        )}
      </div>

      {/* Scene Prompt Box with Live @ Mention Autocomplete */}
      {renderPromptStudio?.(
        'Describe camera motion, dialogue in quotes, and type @ to tag @image1, @video1, @audio1...'
      )}

      {/* Optional Seed Control (hidden while mobile soft keyboard is open) */}
      {!isMobileKeyboardOpen && (
        <div className="px-2.5 py-2 rounded-xl bg-neutral-900/60 border border-white/[0.07] flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-neutral-400">
            <Hash className="size-3 text-neutral-500" />
            <span>Seed (Optional)</span>
          </div>
          <input
            type="number"
            min={0}
            max={4294967295}
            value={magi2Seed}
            onChange={(e) => setMagi2Seed?.(e.target.value)}
            placeholder="Random"
            className="w-32 bg-neutral-950/80 border border-white/[0.08] focus:border-[#c8f135]/50 rounded-lg px-2 py-1 text-[11px] font-mono tabular-nums text-neutral-200 placeholder:text-neutral-600 outline-none text-right"
          />
        </div>
      )}
    </div>
  );
}

