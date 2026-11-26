import React, { useState } from 'react';
import {
  Sparkles, Video, Music, Image as ImageIcon, Film,
  Plus, X, Loader2, Wand2, Hash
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
  handleAiWritePrompt,
  isAiWriting,
  localPrompt,
  handlePromptChange,
  handlePromptBlur,
  updateCursorState,
  textareaRef,
}) {
  const [addMenuOpen, setAddMenuOpen] = useState(false);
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
      {/* Reference Assets Card — Images (10), Videos (5), Audio (5) */}
      <div
        className={cn(
          'p-2.5 rounded-2xl bg-neutral-900/75 border border-white/[0.08] space-y-2 relative transition-all',
          addMenuOpen ? 'z-30' : 'z-10'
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

        {/* Uploaded Reference Thumbnails + Add Button */}
        <div className="flex flex-wrap items-center gap-2">
          {items.map((item) => {
            const isCompact = totalLoaded > 6;
            const sizeClass = isCompact ? 'size-14 rounded-xl' : 'size-[72px] sm:size-[76px] rounded-xl';
            return (
              <div
                key={item.id}
                onClick={() => insertTagAtCursor?.(item.tag)}
                title={`Click to insert ${item.tag} in prompt`}
                className={cn(
                  'relative group overflow-hidden border border-white/15 bg-neutral-950 flex items-center justify-center shrink-0 cursor-pointer transition-all hover:border-[#c8f135]/60',
                  sizeClass
                )}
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
            );
          })}

          {totalLoaded < maxTotal && (
            <div className="relative z-40">
              <button
                type="button"
                onClick={() => setAddMenuOpen((prev) => !prev)}
                aria-label="Add MAGI-2 Reference"
                className={cn(
                  'border border-dashed border-white/20 hover:border-[#c8f135]/70 bg-neutral-950/60 hover:bg-neutral-900 flex flex-col items-center justify-center gap-1.5 text-neutral-300 hover:text-white transition-colors cursor-pointer shrink-0 px-2',
                  totalLoaded === 0
                    ? 'w-24 h-24 sm:w-28 sm:h-24 rounded-xl'
                    : totalLoaded > 6
                    ? 'size-14 rounded-xl gap-0.5'
                    : 'size-[72px] sm:size-[76px] rounded-xl gap-1'
                )}
              >
                <div className="size-6 rounded-full bg-[#c8f135]/15 border border-[#c8f135]/35 flex items-center justify-center shrink-0">
                  <Plus size={13} className="text-[#c8f135]" />
                </div>
                <span className="text-[10px] font-semibold text-neutral-300 leading-tight text-center">
                  {totalLoaded > 0 ? 'Add More' : 'Add Reference'}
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
                        setGalleryPickerSlot({ type: 'magi2_image', slotIdx: magi2Images.length });
                      }}
                      className="w-full px-2.5 py-2 rounded-xl text-left text-xs font-semibold text-neutral-200 hover:text-white hover:bg-white/[0.07] disabled:opacity-40 flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      <Film size={13} className="text-amber-400" />
                      <span>Image from Gallery</span>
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
      </div>

      {/* Prompt Input Card */}
      <div className="flex-1 flex flex-col p-2.5 rounded-2xl bg-neutral-900/75 border border-white/[0.08] space-y-2 min-h-[130px]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-neutral-200">Prompt (Optional)</span>
          {handleAiWritePrompt && (
            <button
              type="button"
              onClick={handleAiWritePrompt}
              disabled={isAiWriting}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#c8f135]/12 hover:bg-[#c8f135]/20 border border-[#c8f135]/35 text-[10px] font-semibold text-[#d9ff52] transition-colors cursor-pointer disabled:opacity-50"
            >
              {isAiWriting ? <Loader2 className="size-3 animate-spin" /> : <Wand2 className="size-3" />}
              <span>AI Write</span>
            </button>
          )}
        </div>
        <textarea
          ref={textareaRef}
          value={localPrompt}
          onChange={handlePromptChange}
          onBlur={handlePromptBlur}
          onSelect={updateCursorState}
          onKeyUp={updateCursorState}
          maxLength={15000}
          placeholder="Describe camera motion, dialogue in quotes, lighting, and how references should blend..."
          className="flex-1 w-full min-h-[84px] bg-neutral-950/70 border border-white/[0.08] focus:border-[#c8f135]/50 rounded-xl p-2.5 text-xs text-neutral-100 placeholder:text-neutral-500 outline-none resize-none custom-scrollbar leading-relaxed"
        />
      </div>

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

