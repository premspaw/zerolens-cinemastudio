import React, { useState } from 'react';
import {
  Video, Music, Image as ImageIcon, Film, Hash
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import { useAppStore } from '../../../store';
import { FILM_INCLUDED_IMAGES } from '../../../config/vivixVideo';
import { ReferenceBundleDeck } from './ReferenceBundleDeck';
import { buildNamedRefEntries } from '../utils/projectRefTags';
import { HappyWanPriceCard } from './HappyWanPriceCard';
import { isHappyWanVideoModel } from '../../../config/cinemaVideoEngines';

export function Magi2Tab({
  filmSelected = false,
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
  refMetaByUrl = {},
  renderPromptStudio,
  referenceLimits = { images: 10, videos: 5, audios: 5 },
  videoRange = '',
  maxSeed = 4294967295,
  pricingEngine = '',
  happyWanQuote = null,
  happyWanQuoteLoading = false,
  happyWanQuoteError = null,
  availableCredits = 0,
}) {
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [bundleOpen, setBundleOpen] = useState(false);
  const isMobileKeyboardOpen = useAppStore((s) => s.isMobileKeyboardOpen);

  const imageEntries = buildNamedRefEntries(magi2Images, refMetaByUrl);
  const items = [
    ...imageEntries.map((entry, idx) => ({
      id: `magi_img_${idx}`,
      type: 'image',
      url: entry.url,
      tag: entry.tag,
      label: entry.isNamed ? `${entry.name} (${entry.roleLabel})` : `Image ${idx + 1}`,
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

  const { images: MAX_IMAGES, videos: MAX_VIDEOS, audios: MAX_AUDIOS } = referenceLimits;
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
          emptySubtitle={filmSelected
            ? `Text-to-video · First ${FILM_INCLUDED_IMAGES} images included`
            : `Text, image or reference-to-video · up to ${MAX_IMAGES} images · ${MAX_VIDEOS} videos · ${MAX_AUDIOS} audio`}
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
              {filmSelected && (
                <p className="px-2.5 py-2 text-[11px] leading-snug text-neutral-300">
                  First {FILM_INCLUDED_IMAGES} images included. Extra images are 1 Short each. Reference audio is 1 Short per started 5 seconds.
                </p>
              )}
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
                <span className="tabular-nums">Upload Video{videoRange ? ` ${videoRange}` : ''} ({magi2Videos.length}/{MAX_VIDEOS})</span>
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
        items.length
          ? 'Describe camera motion and dialogue. Type @ to tag your references.'
          : 'Describe the scene, camera motion, and dialogue. A prompt is enough to generate a video.'
      )}

      {/* HappyWan cost preview — priced by the backend, never computed in the browser */}
      {!filmSelected && isHappyWanVideoModel(pricingEngine) && (
        <HappyWanPriceCard
          quote={happyWanQuote}
          loading={happyWanQuoteLoading}
          error={happyWanQuoteError}
          availableCredits={availableCredits}
        />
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
            max={maxSeed}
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

