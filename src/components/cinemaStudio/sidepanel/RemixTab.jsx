import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Video, Trash2, Sparkles, Plus, ChevronDown, RefreshCw, X } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { useAppStore } from '../../../store';
import { VideoRemix3DIcon, PhotoStack3DIcon } from './Studio3DIcons';
import { buildNamedRefEntries } from '../utils/projectRefTags';

const SPRING = { type: 'spring', stiffness: 420, damping: 28, mass: 0.7 };

const EDIT_STYLE_CHIPS = [
  {
    label: 'Anime Style',
    prompt: 'Transform this video into modern Studio Ghibli cinematic animation style with hand-painted watercolors and lush vibrant scenery.',
    colorClass: 'bg-[#c8f135]/12 hover:bg-[#c8f135]/20 border-[#c8f135]/35 text-[#d9ff52]',
  },
  {
    label: 'Cyberpunk Neon',
    prompt: 'Retain the exact motions and subject, but transform the setting into a rain-slicked cyberpunk metropolis with glowing neon signs and volumetric fog.',
    colorClass: 'bg-cyan-500/12 hover:bg-cyan-500/20 border-cyan-500/35 text-cyan-300',
  },
  {
    label: 'Claymation 3D',
    prompt: 'Re-render this video in tactile stop-motion claymation plasticine texture with handcrafted fingerprints and physical bounce.',
    colorClass: 'bg-amber-500/12 hover:bg-amber-500/20 border-amber-500/35 text-amber-300',
  },
  {
    label: 'Retro 80s VHS',
    prompt: 'Apply authentic 1980s VHS tape texture with chromatic aberration, subtle scanlines, tape grain, and warm analog colors.',
    colorClass: 'bg-fuchsia-500/12 hover:bg-fuchsia-500/20 border-fuchsia-500/35 text-fuchsia-300',
  },
];

export function RemixTab({
  gallery = [],
  setGalleryPickerSlot,
  motionRefVideoPreview,
  motionRefVideo,
  handleClearMotionVideo,
  motionVideoInputRef,
  motionSubjectPreview,
  motionSubjectImage,
  seedanceImages = [],
  remixImageInputRef,
  handleClearMotionSubject,
  handleClearRemixImage,
  insertTagAtCursor,
  refMetaByUrl = {},
  renderPromptStudio,
  setLocalPrompt
}) {
  const [refsExpanded, setRefsExpanded] = useState(false);

  const sourceVideo = motionRefVideoPreview || motionRefVideo;
  const firstRefImg = motionSubjectPreview || motionSubjectImage;
  const loadedImgCount = (firstRefImg ? 1 : 0) + seedanceImages.slice(0, 3).filter(Boolean).length;
  const isRefsOpen = refsExpanded || loadedImgCount > 0;
  const hasGalleryVideos = gallery.some(i => i.type === 'video' || i.url?.includes('.mp4'));
  const hasGalleryImages = gallery.some(i => i.type === 'image' || (!i.type && !i.url?.includes('.mp4')));

  return (
    <div className="flex-1 flex flex-col gap-2.5 min-h-0">
      {/* Source Video Card — Clean full-height 3D holder without redundant label row when empty */}
      <div className="p-2 rounded-2xl bg-neutral-900/75 border border-white/[0.08] space-y-2 relative">
        {sourceVideo ? (
          <>
            <div className="flex items-center justify-between gap-2 px-0.5">
              <span className="text-[11px] font-mono font-bold text-[#c8f135]">@video1</span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => motionVideoInputRef.current?.click()}
                  aria-label="Replace Source Video"
                  className="p-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-neutral-300 hover:text-white cursor-pointer"
                >
                  <RefreshCw size={11} />
                </button>
                <button
                  type="button"
                  onClick={handleClearMotionVideo}
                  aria-label="Remove Source Video"
                  className="p-1 rounded-lg hover:bg-rose-500/20 text-rose-400 cursor-pointer"
                >
                  <Trash2 size={11} />
                </button>
              </div>
            </div>
            <div className="w-full max-h-48 rounded-xl overflow-hidden bg-neutral-950 border border-[#c8f135]/40 relative flex items-center justify-center">
              <video
                src={sourceVideo}
                className="w-full max-h-48 h-auto object-contain"
                muted
                loop
                autoPlay
                playsInline
                controls
              />
            </div>
          </>
        ) : (
          <div className="relative">
            <motion.button
              type="button"
              whileHover={{ scale: 1.012, y: -1 }}
              whileTap={{ scale: 0.985 }}
              transition={SPRING}
              onClick={() => motionVideoInputRef.current?.click()}
              className="group relative h-[132px] w-full rounded-2xl overflow-hidden border border-white/[0.12] hover:border-[#c8f135]/55 bg-gradient-to-b from-[#1A1D27] via-[#12141C] to-[#0B0D13] shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_12px_28px_rgba(0,0,0,0.48)] transition-colors flex flex-col items-center justify-center gap-2 px-4 text-center cursor-pointer"
            >
              <div className="pointer-events-none absolute -right-6 -top-8 size-32 rounded-full bg-[#c8f135]/[0.07] group-hover:bg-[#c8f135]/[0.16] blur-2xl transition-colors duration-300" />
              <div className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent" />
              <div className="relative z-10">
                <VideoRemix3DIcon className="size-12" />
              </div>
              <div className="relative z-10 min-w-0">
                <div className="text-[13px] font-bold tracking-tight text-white group-hover:text-[#e6ff70]">
                  Upload Video to Remix
                </div>
                <div className="text-[10px] font-medium text-neutral-400 mt-0.5">
                  4–30s · MP4 or MOV
                </div>
              </div>
            </motion.button>
            {hasGalleryVideos && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setGalleryPickerSlot({ type: 'motion_video' });
                }}
                className="absolute top-2.5 right-2.5 z-20 text-[10px] font-bold px-2.5 py-1 rounded-full text-[#c8f135] bg-black/60 hover:bg-[#c8f135]/20 border border-[#c8f135]/35 cursor-pointer backdrop-blur-sm"
              >
                + Gallery
              </button>
            )}
          </div>
        )}
      </div>

      {/* Expandable Optional Visual References (@image1 – @image4) */}
      <div className="rounded-2xl bg-neutral-900/75 border border-white/[0.08] overflow-hidden">
        <div className="flex items-center justify-between px-3 py-2.5 gap-2">
          <button
            type="button"
            onClick={() => setRefsExpanded(prev => !prev)}
            className="flex-1 flex items-center gap-2 text-left cursor-pointer"
          >
            <Sparkles className="size-3.5 text-cyan-400 shrink-0" />
            <span className="text-xs font-semibold text-neutral-200 truncate">Visual References</span>
            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-white/[0.05] text-neutral-400 shrink-0 tabular-nums">
              {loadedImgCount > 0 ? `${loadedImgCount}/4` : 'Optional'}
            </span>
            <ChevronDown
              className={cn(
                "size-3.5 text-neutral-400 ml-auto transition-transform duration-150 shrink-0",
                isRefsOpen && "rotate-180 text-neutral-200"
              )}
            />
          </button>
          {isRefsOpen && (
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => useAppStore.getState().openProjectVault('character')}
                className="text-[10px] font-semibold text-[#d9ff52] bg-[#c8f135]/12 hover:bg-[#c8f135]/22 border border-[#c8f135]/35 px-2 py-0.5 rounded-full cursor-pointer"
              >
                + Box
              </button>
              {hasGalleryImages && (
                <button
                  type="button"
                  onClick={() => {
                    if (!firstRefImg) {
                      setGalleryPickerSlot({ type: 'remix_image', slotIdx: 0 });
                    } else {
                      const emptyIdx = seedanceImages.slice(0, 3).findIndex(i => !i);
                      setGalleryPickerSlot({ type: 'remix_image', slotIdx: emptyIdx !== -1 ? emptyIdx + 1 : 1 });
                    }
                  }}
                  className="text-[10px] font-semibold text-cyan-300 bg-cyan-400/10 hover:bg-cyan-400/20 border border-cyan-400/30 px-2 py-0.5 rounded-full cursor-pointer"
                >
                  + Gal
                </button>
              )}
              <button
                type="button"
                onClick={() => remixImageInputRef.current?.click()}
                className="text-[10px] font-semibold text-cyan-300 bg-cyan-400/10 hover:bg-cyan-400/20 border border-cyan-400/30 px-2 py-0.5 rounded-full cursor-pointer"
              >
                + Upload
              </button>
            </div>
          )}
        </div>

        {isRefsOpen && (() => {
          const remixEntries = buildNamedRefEntries([firstRefImg, ...(seedanceImages || []).slice(0, 3)], refMetaByUrl, { preserveSlotIndex: true });
          const firstEntry = remixEntries.find((e) => e.rawSlotIdx === 0);
          const firstTag = firstEntry?.tag || '@image1';
          return (
          <div className="px-3 pb-3 pt-1 border-t border-white/[0.06]">
            <div className="grid grid-cols-4 gap-1.5">
              {firstRefImg ? (
                <div className="relative aspect-[4/5] rounded-xl overflow-hidden border border-cyan-400/50 bg-neutral-950">
                  <img src={firstRefImg} alt={firstEntry?.name || 'Image 1'} className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => insertTagAtCursor?.(firstTag)}
                    title={firstEntry?.isNamed ? `Insert ${firstTag} (${firstEntry.roleLabel})` : `Insert ${firstTag}`}
                    className="absolute bottom-1 inset-x-1 py-0.5 px-1 rounded-md bg-black/80 hover:bg-cyan-400 hover:text-black text-[8px] font-mono font-bold text-cyan-300 text-center truncate cursor-pointer transition-colors"
                  >
                    {firstTag}
                  </button>
                  <button
                    type="button"
                    onClick={handleClearMotionSubject}
                    aria-label={`Remove ${firstTag}`}
                    className="absolute top-1 right-1 size-4 rounded-full bg-black/80 hover:bg-rose-600 text-white flex items-center justify-center cursor-pointer"
                  >
                    <X size={9} />
                  </button>
                </div>
              ) : (
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.03, y: -1 }}
                  whileTap={{ scale: 0.96 }}
                  transition={SPRING}
                  onClick={() => setGalleryPickerSlot({ type: 'remix_image', slotIdx: 0 })}
                  className={cn(
                    "w-full rounded-xl border border-white/[0.12] hover:border-cyan-400/60 bg-gradient-to-b from-[#1B1F2A] to-[#0D0F16] shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_6px_14px_rgba(0,0,0,0.4)] flex flex-col items-center justify-center gap-0.5 text-neutral-300 hover:text-cyan-200 transition-colors cursor-pointer",
                    loadedImgCount > 0 ? "aspect-square" : "h-[62px]"
                  )}
                >
                  <PhotoStack3DIcon compact />
                  <span className="text-[8px] font-mono font-bold">@image1</span>
                </motion.button>
              )}

              {[0, 1, 2].map((slotIdx) => {
                const img = seedanceImages[slotIdx];
                const slotEntry = remixEntries.find((e) => e.rawSlotIdx === slotIdx + 1);
                const tag = slotEntry?.tag || `@image${slotIdx + 2}`;
                return img ? (
                  <div key={slotIdx} className="relative aspect-square rounded-xl overflow-hidden border border-cyan-400/45 bg-neutral-950">
                    <img src={img} alt={slotEntry?.name || `Image ${slotIdx + 2}`} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => insertTagAtCursor?.(tag)}
                      title={slotEntry?.isNamed ? `Insert ${tag} (${slotEntry.roleLabel})` : `Insert ${tag}`}
                      className="absolute bottom-1 inset-x-1 py-0.5 px-1 rounded-md bg-black/80 hover:bg-cyan-400 hover:text-black text-[8px] font-mono font-bold text-cyan-300 text-center truncate cursor-pointer transition-colors"
                    >
                      {tag}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleClearRemixImage(slotIdx)}
                      aria-label={`Remove ${tag}`}
                      className="absolute top-1 right-1 size-4 rounded-full bg-black/80 hover:bg-rose-600 text-white flex items-center justify-center cursor-pointer"
                    >
                      <X size={9} />
                    </button>
                  </div>
                ) : (
                  <motion.button
                    key={slotIdx}
                    type="button"
                    whileHover={{ scale: 1.03, y: -1 }}
                    whileTap={{ scale: 0.96 }}
                    transition={SPRING}
                    onClick={() => setGalleryPickerSlot({ type: 'remix_image', slotIdx: slotIdx + 1 })}
                    className={cn(
                      "w-full rounded-xl border border-white/[0.12] hover:border-cyan-400/60 bg-gradient-to-b from-[#1B1F2A] to-[#0D0F16] shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_6px_14px_rgba(0,0,0,0.4)] flex flex-col items-center justify-center gap-0.5 text-neutral-300 hover:text-cyan-200 transition-colors cursor-pointer",
                      loadedImgCount > 0 ? "aspect-square" : "h-[62px]"
                    )}
                  >
                    <PhotoStack3DIcon compact />
                    <span className="text-[8px] font-mono font-bold">{tag}</span>
                  </motion.button>
                );
              })}
            </div>
          </div>
          );
        })()}
      </div>

      {/* Single-Line Colorful Edit Presets Above Prompt */}
      <div className="flex items-center flex-nowrap gap-1.5 overflow-x-auto no-scrollbar">
        {EDIT_STYLE_CHIPS.map((chip) => (
          <button
            key={chip.label}
            type="button"
            onClick={() => setLocalPrompt?.(chip.prompt)}
            className={cn(
              "shrink-0 whitespace-nowrap px-2.5 py-1 rounded-full border text-[11px] font-semibold transition-colors cursor-pointer",
              chip.colorClass
            )}
          >
            {chip.label}
          </button>
        ))}
      </div>

      {renderPromptStudio?.("Describe what to change in the video, e.g. replace jacket or transform setting while keeping exact movements")}
    </div>
  );
}
