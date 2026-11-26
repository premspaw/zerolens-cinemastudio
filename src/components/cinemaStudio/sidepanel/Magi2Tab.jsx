import React, { useState } from 'react';
import {
  Sparkles, Video, Music, Image as ImageIcon, Film,
  Plus, X, Hash
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import { useAppStore } from '../../../store';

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
  const visibleItems = items.slice(0, 3);
  const bundledItems = items.slice(3);

  return (
    <div className="flex-1 flex flex-col gap-2.5 min-h-0">
      {/* Reference Assets Card — Fixed-height single row + 3D Stacked Bundle (never expands vertically) */}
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

        {/* Fixed Single-Row Thumbnails + Stacked Bundle Deck + Add Button */}
        <div className="flex items-center gap-2 flex-nowrap">
          {visibleItems.map((item) => (
            <div
              key={item.id}
              onClick={() => insertTagAtCursor?.(item.tag)}
              title={`Click to insert ${item.tag} in prompt`}
              className="relative group overflow-hidden border border-white/15 bg-neutral-950 flex items-center justify-center shrink-0 cursor-pointer transition-all hover:border-[#c8f135]/60 size-16 rounded-xl"
            >
              {item.type === 'video' ? (
                <div className="relative w-full h-full">
                  <video src={item.url} className="w-full h-full object-cover" muted playsInline />
                  <div className="absolute top-1 left-1 p-0.5 rounded bg-black/75 text-cyan-400">
                    <Video size={8} />
                  </div>
                </div>
              ) : item.type === 'audio' ? (
                <div className="flex flex-col items-center justify-center w-full h-full bg-emerald-950/40 p-1 text-center">
                  <Music size={14} className="text-emerald-400 shrink-0" />
                  <span className="mt-1 text-[8px] font-mono text-emerald-200 truncate w-full px-0.5">
                    {item.name || 'Audio'}
                  </span>
                </div>
              ) : (
                <img src={item.url} alt={item.tag} className="w-full h-full object-cover" />
              )}

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  item.onRemove();
                }}
                aria-label={`Remove ${item.tag}`}
                className="absolute top-0.5 right-0.5 size-4 rounded-full bg-black/85 text-white hover:bg-rose-600 flex items-center justify-center transition-colors z-10 cursor-pointer"
              >
                <X size={9} />
              </button>

              <div className="absolute inset-x-0.5 bottom-0.5 py-0.5 px-1 rounded bg-black/80 font-mono font-bold text-center text-[#c8f135] truncate text-[7.5px]">
                {item.tag}
              </div>
            </div>
          ))}

          {/* Stacked Bundle Deck for overflow items (>3) */}
          {bundledItems.length > 0 && (
            <button
              type="button"
              onClick={() => setBundleOpen((v) => !v)}
              title={`View all ${totalLoaded} bundled references`}
              className="relative size-16 shrink-0 cursor-pointer group focus-visible:outline-none"
            >
              {/* Back stacked card layer 2 */}
              <div className="absolute inset-0 rounded-xl bg-neutral-800 border border-white/15 translate-x-1 -translate-y-1 rotate-3 transition-transform group-hover:translate-x-1.5 group-hover:rotate-6" />
              {/* Back stacked card layer 1 */}
              <div className="absolute inset-0 rounded-xl bg-neutral-900 border border-[#c8f135]/30 -translate-x-0.5 -translate-y-0.5 -rotate-2 transition-transform group-hover:-rotate-3" />
              {/* Front bundle card */}
              <div className="relative size-full rounded-xl overflow-hidden border border-[#c8f135]/55 bg-neutral-950 flex flex-col items-center justify-center">
                {bundledItems[0]?.type === 'image' && (
                  <img
                    src={bundledItems[0].url}
                    alt="Bundled"
                    className="absolute inset-0 w-full h-full object-cover opacity-35"
                  />
                )}
                <span className="relative z-10 text-sm font-black text-[#d9ff52] font-mono tabular-nums leading-none">
                  +{bundledItems.length}
                </span>
                <span className="relative z-10 mt-0.5 text-[8.5px] font-bold uppercase tracking-wider text-neutral-200">
                  Bundle
                </span>
              </div>
            </button>
          )}

          {totalLoaded < maxTotal && (
            <div className="relative z-40 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setBundleOpen(false);
                  setAddMenuOpen((prev) => !prev);
                }}
                aria-label="Add MAGI-2 Reference"
                className={cn(
                  'border border-dashed border-white/20 hover:border-[#c8f135]/70 bg-neutral-950/60 hover:bg-neutral-900 flex flex-col items-center justify-center gap-1 text-neutral-300 hover:text-white transition-colors cursor-pointer shrink-0 px-2 rounded-xl',
                  totalLoaded === 0 ? 'w-28 h-16' : 'size-16'
                )}
              >
                <div className="size-5 rounded-full bg-[#c8f135]/15 border border-[#c8f135]/35 flex items-center justify-center shrink-0">
                  <Plus size={12} className="text-[#c8f135]" />
                </div>
                <span className="text-[9.5px] font-semibold text-neutral-300 leading-tight text-center">
                  {totalLoaded > 0 ? 'Add' : 'Add Ref'}
                </span>
              </button>

              {addMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-[240] bg-black/40"
                    onClick={() => setAddMenuOpen(false)}
                  />
                  <div className="absolute left-0 top-full mt-2 z-[250] w-64 max-w-[calc(100vw-32px)] bg-neutral-900 border border-white/[0.12] rounded-2xl p-1.5 shadow-2xl space-y-1">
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
          )}
        </div>

        <p className="text-[10px] text-neutral-500 leading-snug">
          1080p with native audio. Up to 10 images, 5 videos (max 30s total), and 5 audio clips (max 30s total).
        </p>

        {/* Floating Bundle Popover — shows all references without expanding SidePanel height */}
        {bundleOpen && items.length > 0 && (
          <>
            <div className="fixed inset-0 z-[230] bg-black/40" onClick={() => setBundleOpen(false)} />
            <div className="absolute left-0 right-0 top-full mt-2 z-[240] rounded-2xl bg-[#0E111A] border border-white/[0.14] shadow-2xl p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white">
                  All References ({totalLoaded})
                </span>
                <button
                  type="button"
                  onClick={() => setBundleOpen(false)}
                  className="p-1 rounded-lg hover:bg-white/10 text-neutral-400 hover:text-white cursor-pointer"
                >
                  <X size={13} />
                </button>
              </div>
              <div className="grid grid-cols-4 gap-2 max-h-52 overflow-y-auto custom-scrollbar pr-0.5">
                {items.map((item) => (
                  <div
                    key={`bundle_${item.id}`}
                    onClick={() => {
                      insertTagAtCursor?.(item.tag);
                      setBundleOpen(false);
                    }}
                    className="relative aspect-square rounded-xl overflow-hidden border border-white/15 bg-neutral-950 cursor-pointer hover:border-[#c8f135]/60"
                  >
                    {item.type === 'video' ? (
                      <video src={item.url} className="w-full h-full object-cover" muted playsInline />
                    ) : item.type === 'audio' ? (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-emerald-950/40">
                        <Music size={14} className="text-emerald-400" />
                      </div>
                    ) : (
                      <img src={item.url} alt={item.tag} className="w-full h-full object-cover" />
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        item.onRemove();
                      }}
                      aria-label={`Remove ${item.tag}`}
                      className="absolute top-0.5 right-0.5 size-4 rounded-full bg-black/85 text-white hover:bg-rose-600 flex items-center justify-center cursor-pointer"
                    >
                      <X size={9} />
                    </button>
                    <div className="absolute inset-x-0.5 bottom-0.5 py-0.5 px-1 rounded bg-black/80 font-mono font-bold text-center text-[#c8f135] truncate text-[7.5px]">
                      {item.tag}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Quick-Insert Reference Tag Pills (click any loaded tag to insert into prompt) */}
      {items.length > 0 && (
        <div className="flex items-center flex-nowrap gap-1 overflow-x-auto no-scrollbar px-0.5">
          {items.map((item) => (
            <button
              key={`pill_${item.id}`}
              type="button"
              onClick={() => insertTagAtCursor?.(item.tag)}
              className="shrink-0 whitespace-nowrap px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-[#c8f135]/15 text-[#d9ff52] border border-[#c8f135]/40 hover:bg-[#c8f135]/25 transition-colors cursor-pointer flex items-center gap-1"
            >
              <span className="size-1.5 rounded-full bg-[#c8f135]" />
              <span>{item.tag}</span>
            </button>
          ))}
        </div>
      )}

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

