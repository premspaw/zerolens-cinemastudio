import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ImageIcon, Plus, Trash2, Video, X, ChevronDown } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { useAppStore } from '../../../store';
import { resolveUrl } from '../../../config/apiConfig';
import { getOmniFlashRatePerSec } from '../../../config/shortsConfig';
import { PhotoStack3DIcon, VideoReel3DIcon } from './Studio3DIcons';

const SPRING = { type: 'spring', stiffness: 420, damping: 28, mass: 0.7 };

export function OmniMultiTab({
  omniMultiImages = [],
  gallery = [],
  setGalleryPickerSlot,
  handleClearMultiImage,
  insertTagAtCursor,
  multiImageRefs = [],
  handleMultiImageSelect,
  extensionSourceVideo,
  setExtensionSourceVideo,
  extensionDuration,
  setExtensionDuration,
  resolution = '720p',
  handleClearMultiVideo,
  multiVideoRefs = [],
  handleMultiVideoSelect,
  renderPromptStudio,
  omniMultiVideos = []
}) {
  const extRatePerSec = getOmniFlashRatePerSec(resolution);
  const [videoRefsExpanded, setVideoRefsExpanded] = useState(false);

  const hasAnyImage = omniMultiImages.some(Boolean);
  const loadedImageCount = omniMultiImages.filter(Boolean).length;
  const hasAnyVideo = omniMultiVideos.some(Boolean);
  const loadedVideoCount = omniMultiVideos.filter(Boolean).length;
  const isVideoSectionOpen = videoRefsExpanded || hasAnyVideo;
  const hasGalleryImages = gallery.some(i => i.type === 'image' || (!i.type && !i.url?.includes('.mp4')));
  const hasGalleryVideos = gallery.some(i => i.type === 'video' || i.url?.includes('.mp4'));

  return (
    <div className="flex-1 flex flex-col gap-2.5 min-h-0">
      {/* Image References Card */}
      <div className="p-2.5 rounded-2xl bg-neutral-900/75 border border-white/[0.08] space-y-2">
        <div className="flex items-center justify-between gap-2">
          <label className="text-xs font-semibold text-neutral-200 flex items-center gap-1.5 tabular-nums">
            <ImageIcon className="size-3.5 text-[#c8f135]" />
            <span>Image References</span>
            <span className="text-[10px] font-mono text-neutral-500">({loadedImageCount}/4)</span>
          </label>
          <button
            type="button"
            onClick={() => useAppStore.getState().openProjectVault('character')}
            className="text-[10px] font-bold text-[#c8f135] bg-[#c8f135]/12 hover:bg-[#c8f135]/22 border border-[#c8f135]/35 px-2.5 py-0.5 rounded-full transition-colors cursor-pointer"
          >
            + Project Box
          </button>
        </div>

        {/* Hidden file inputs for all 4 slots */}
        {[0, 1, 2, 3].map((slotIdx) => (
          <input
            key={`multi_img_input_${slotIdx}`}
            type="file"
            ref={multiImageRefs[slotIdx]}
            accept="image/*"
            className="hidden"
            onChange={(e) => handleMultiImageSelect(e, slotIdx)}
          />
        ))}

        {!hasAnyImage ? (
          <motion.button
            type="button"
            whileHover={{ scale: 1.012, y: -1 }}
            whileTap={{ scale: 0.985 }}
            transition={SPRING}
            onClick={() => multiImageRefs[0]?.current?.click()}
            aria-label="Add Multi-Ref Images"
            className="group relative w-full h-[68px] rounded-2xl overflow-hidden border border-white/[0.12] hover:border-[#c8f135]/55 bg-gradient-to-b from-[#1A1D27] via-[#12141C] to-[#0B0D13] shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_10px_24px_rgba(0,0,0,0.45)] flex items-center justify-between px-3.5 text-left transition-all cursor-pointer"
          >
            <div className="pointer-events-none absolute -right-6 -top-8 size-28 rounded-full bg-[#c8f135]/[0.07] group-hover:bg-[#c8f135]/[0.16] blur-2xl transition-colors duration-300" />
            <div className="pointer-events-none absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent" />
            <div className="relative z-10 flex items-center gap-3 min-w-0">
              <PhotoStack3DIcon />
              <div className="min-w-0">
                <div className="text-[12.5px] font-bold tracking-tight text-white group-hover:text-[#e6ff70] transition-colors truncate">
                  Add Reference Images
                </div>
                <div className="text-[10px] font-medium text-neutral-400 truncate mt-0.5">
                  Up to 4 images · @image1 – @image4
                </div>
              </div>
            </div>
            <div className="relative z-10 size-7 rounded-xl bg-white/[0.06] group-hover:bg-[#c8f135] border border-white/[0.1] group-hover:border-[#c8f135] flex items-center justify-center text-neutral-300 group-hover:text-black transition-all shrink-0">
              <Plus size={14} strokeWidth={2.5} />
            </div>
          </motion.button>
        ) : (
          <div className="grid grid-cols-4 gap-1.5">
            {[0, 1, 2, 3].map((slotIdx) => {
              const imgUrl = omniMultiImages[slotIdx];
              const tag = `@image${slotIdx + 1}`;
              return (
                <div key={slotIdx} className="min-w-0">
                  {imgUrl ? (
                    <div className="relative group rounded-xl overflow-hidden border border-[#c8f135]/45 aspect-square bg-neutral-950 flex items-center justify-center">
                      <img src={imgUrl} className="w-full h-full object-cover" alt={`Ref ${slotIdx + 1}`} />
                      <button
                        type="button"
                        onClick={() => handleClearMultiImage(slotIdx)}
                        aria-label={`Remove ${tag}`}
                        className="absolute top-1 right-1 size-4 rounded-full bg-black/85 text-white hover:bg-rose-600 flex items-center justify-center transition-colors cursor-pointer z-10"
                        title={`Remove ${tag}`}
                      >
                        <X size={9} />
                      </button>
                      <button
                        type="button"
                        onClick={() => insertTagAtCursor(tag)}
                        className="absolute bottom-1 inset-x-1 py-0.5 px-1 rounded-md bg-black/80 text-[#c8f135] hover:bg-[#c8f135] hover:text-black transition-colors text-[7.5px] font-mono font-bold text-center truncate cursor-pointer"
                        title={`Insert ${tag}`}
                      >
                        {tag}
                      </button>
                    </div>
                  ) : (
                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.04, y: -1 }}
                      whileTap={{ scale: 0.95 }}
                      transition={SPRING}
                      onClick={() => multiImageRefs[slotIdx]?.current?.click()}
                      aria-label={`Upload ${tag}`}
                      className="group w-full aspect-square rounded-xl border border-white/[0.13] hover:border-[#c8f135]/60 bg-gradient-to-b from-[#1B1F2A] to-[#0D0F16] shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_6px_14px_rgba(0,0,0,0.4)] transition-colors flex flex-col items-center justify-center gap-0.5 text-neutral-400 hover:text-[#e6ff70] cursor-pointer"
                    >
                      <PhotoStack3DIcon compact />
                      <span className="text-[8px] font-mono font-bold truncate">{tag}</span>
                    </motion.button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Driving / Reference Video Section — Expandable Optional Accordion */}
      {extensionSourceVideo ? (
        <div className="space-y-2.5 p-3 rounded-2xl bg-neutral-900/75 border border-[#c8f135]/35">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-semibold text-[#c8f135] flex items-center gap-1.5">
              <Video className="size-3.5 text-[#c8f135]" />
              <span>Extend Source Video</span>
            </label>
            <button
              type="button"
              onClick={() => setExtensionSourceVideo?.(null)}
              className="text-[10px] font-semibold text-neutral-300 hover:text-white bg-white/[0.06] hover:bg-rose-500/20 border border-white/10 px-2 py-0.5 rounded-full transition-colors cursor-pointer flex items-center gap-1"
            >
              <X size={10} />
              <span>Cancel</span>
            </button>
          </div>

          <div className="relative rounded-xl overflow-hidden border border-[#c8f135]/35 aspect-video max-h-36 bg-black w-full flex items-center justify-center">
            {(() => {
              const rawVid = typeof extensionSourceVideo === 'string'
                ? extensionSourceVideo
                : (extensionSourceVideo?.url || extensionSourceVideo?.videoUrl || extensionSourceVideo?.data);
              return (
                <video
                  src={resolveUrl(rawVid)}
                  className="w-full h-full object-contain"
                  muted
                  autoPlay
                  loop
                  playsInline
                />
              );
            })()}
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {[4, 6, 8, 10].map((dur) => {
              const isSelected = (Number(extensionDuration) || 4) === dur;
              return (
                <button
                  key={dur}
                  type="button"
                  onClick={() => setExtensionDuration?.(dur)}
                  className={cn(
                    "py-1.5 px-1 rounded-xl text-center font-mono tabular-nums text-[10px] font-bold border transition-colors cursor-pointer",
                    isSelected
                      ? "bg-[#c8f135] text-black border-[#c8f135]"
                      : "bg-neutral-950/70 text-neutral-400 hover:text-white border-white/[0.09]"
                  )}
                >
                  <div>+{dur}s</div>
                  <div className={cn("text-[8px]", isSelected ? "text-black/75" : "text-neutral-500")}>
                    {dur * extRatePerSec}⚡
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="rounded-2xl bg-neutral-900/75 border border-white/[0.08] overflow-hidden">
          <div className="flex items-center justify-between px-3 py-2.5 gap-2">
            <button
              type="button"
              onClick={() => setVideoRefsExpanded(prev => !prev)}
              className="flex-1 flex items-center gap-2 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135] rounded"
            >
              <Video className="size-3.5 text-cyan-400 shrink-0" />
              <span className="text-xs font-semibold text-neutral-200 truncate">
                Video References
              </span>
              <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-white/[0.05] text-neutral-400 shrink-0 tabular-nums">
                {loadedVideoCount > 0 ? `${loadedVideoCount}/3` : 'Optional'}
              </span>
              <ChevronDown
                className={cn(
                  "size-3.5 text-neutral-400 ml-auto transition-transform duration-150 shrink-0",
                  isVideoSectionOpen && "rotate-180 text-neutral-200"
                )}
              />
            </button>
            {isVideoSectionOpen && hasGalleryVideos && (
              <button
                type="button"
                onClick={() => {
                  const emptySlot = omniMultiVideos.findIndex(v => !v);
                  setGalleryPickerSlot({ type: 'video', slotIdx: emptySlot !== -1 ? emptySlot : 0 });
                }}
                className="text-[10px] font-semibold text-[#c8f135] bg-[#c8f135]/10 hover:bg-[#c8f135]/20 border border-[#c8f135]/30 px-2 py-0.5 rounded-full transition-colors cursor-pointer shrink-0"
              >
                + Gallery
              </button>
            )}
          </div>

          {isVideoSectionOpen && (
            <div className="px-3 pb-3 pt-1 border-t border-white/[0.06]">
              <div className="grid grid-cols-3 gap-1.5">
                {[0, 1, 2].map((slotIdx) => {
                  const vidUrl = omniMultiVideos[slotIdx];
                  const tag = `@video${slotIdx + 1}`;
                  return (
                    <div key={slotIdx} className="min-w-0">
                      {vidUrl ? (
                        <div className="relative group rounded-xl overflow-hidden border border-cyan-400/45 aspect-[4/3] bg-neutral-950 flex items-center justify-center">
                          <video src={vidUrl} className="w-full h-full object-cover" muted loop playsInline />
                          <button
                            type="button"
                            onClick={() => handleClearMultiVideo(slotIdx)}
                            aria-label={`Remove ${tag}`}
                            className="absolute top-1 right-1 size-5 rounded-full bg-black/80 text-white hover:bg-rose-600 flex items-center justify-center transition-colors cursor-pointer z-10"
                          >
                            <Trash2 size={9} />
                          </button>
                          <button
                            type="button"
                            onClick={() => insertTagAtCursor(tag)}
                            className="absolute bottom-1 inset-x-1 py-0.5 px-1 rounded-md bg-black/80 text-[#c8f135] hover:bg-[#c8f135] hover:text-black transition-colors text-[8px] font-mono font-bold text-center truncate cursor-pointer"
                          >
                            {tag}
                          </button>
                        </div>
                      ) : (
                        <motion.button
                          type="button"
                          whileHover={{ scale: 1.03, y: -1 }}
                          whileTap={{ scale: 0.96 }}
                          transition={SPRING}
                          onClick={() => multiVideoRefs[slotIdx]?.current?.click()}
                          aria-label={`Upload ${tag}`}
                          className={cn(
                            "w-full rounded-xl border border-white/[0.12] hover:border-cyan-400/60 bg-gradient-to-b from-[#17212E] to-[#0B0F17] shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_6px_14px_rgba(0,0,0,0.4)] transition-colors flex flex-col items-center justify-center gap-0.5 text-neutral-300 hover:text-cyan-200 cursor-pointer",
                            hasAnyVideo ? "aspect-[4/3]" : "h-16"
                          )}
                        >
                          <VideoReel3DIcon compact />
                          <span className="text-[8.5px] font-mono font-bold truncate">{tag}</span>
                        </motion.button>
                      )}
                      <input
                        type="file"
                        ref={multiVideoRefs[slotIdx]}
                        accept="video/mp4,video/webm,video/quicktime"
                        className="hidden"
                        onChange={(e) => handleMultiVideoSelect(e, slotIdx)}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Multi-Ref Prompt Studio */}
      {renderPromptStudio?.("Describe your scene using @image1, @image2, or @video1 references")}
    </div>
  );
}
