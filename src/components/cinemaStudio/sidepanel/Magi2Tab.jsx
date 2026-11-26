import React, { useState } from 'react';
import {
  Sparkles, Video, Music, Image as ImageIcon, Film, Hash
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

  const totalLoaded = items.length;
  const maxTotal = MAX_IMAGES + MAX_VIDEOS + MAX_AUDIOS;

  return (
    <div className="flex-1 flex flex-col gap-2.5 min-h-0">
      {/* Reference Assets Card — Strict 4-Col Framer Stack Deck (never overflows horizontally or vertically) */}
      <div
        className={cn(
          'p-2.5 rounded-2xl bg-neutral-900/75 border border-white/[0.08] space-y-2 relative transition-all shrink-0',
          addMenuOpen || bundleOpen ? 'z-30' : 'z-10'
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-neutral-200 flex items-center gap-1.5 truncate">
            <Sparkles className="size-3.5 text-[#c8f135] shrink-0" />
            <span className="truncate">MAGI-2 References</span>
          </span>
          <span className="text-[10px] font-mono tabular-nums text-neutral-400 shrink-0">
            {totalLoaded > 0 ? `${totalLoaded} loaded` : 'Min 1 required'}
          </span>
        </div>

        {/* Limits summary strip */}
        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono text-neutral-400 tabular-nums">
          <span className={cn('px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/[0.07]', magi2Images.length > 0 && 'text-amber-300 border-amber-400/30')}>
            Img {magi2Images.length}/{MAX_IMAGES}
          </span>
          <span className={cn('px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/[0.07]', magi2Videos.length > 0 && 'text-cyan-300 border-cyan-400/30')}>
            Vid {magi2Videos.length}/{MAX_VIDEOS}
          </span>
          <span className={cn('px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/[0.07]', magi2Audios.length > 0 && 'text-emerald-300 border-emerald-400/30')}>
            Aud {magi2Audios.length}/{MAX_AUDIOS}
          </span>
        </div>

        {/* Strict 4-Column Framer Stacked Deck */}
        <ReferenceBundleDeck
          items={items}
          maxTotal={maxTotal}
          emptyLabel="Add Reference"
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

        <p className="text-[10px] text-neutral-500 leading-snug">
          1080p with native audio. Up to 10 images, 5 videos (max 30s total), and 5 audio clips (max 30s total).
        </p>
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

