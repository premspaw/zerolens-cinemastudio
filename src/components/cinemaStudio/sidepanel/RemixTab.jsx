import React, { useState } from 'react';
import { Video, Trash2, Upload, Sparkles, Plus, ChevronDown, RefreshCw, X } from 'lucide-react';
import { cn } from '../../../lib/utils';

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
      {/* Source Video Card */}
      <div className="p-2.5 rounded-2xl bg-neutral-900/75 border border-white/[0.08] space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-neutral-200 flex items-center gap-1.5 truncate">
            <Video className="size-3.5 text-[#c8f135] shrink-0" />
            <span className="truncate">Source Video</span>
            <span className="text-[10px] font-mono text-[#c8f135]/80">@video1</span>
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            {hasGalleryVideos && (
              <button
                type="button"
                onClick={() => setGalleryPickerSlot({ type: 'motion_video' })}
                className="text-[10px] font-semibold px-2 py-0.5 rounded-full text-[#c8f135] bg-[#c8f135]/10 hover:bg-[#c8f135]/20 border border-[#c8f135]/30 cursor-pointer"
              >
                + Gallery
              </button>
            )}
            {sourceVideo && (
              <>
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
              </>
            )}
          </div>
        </div>

        {sourceVideo ? (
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
        ) : (
          <button
            type="button"
            onClick={() => motionVideoInputRef.current?.click()}
            className="h-28 w-full rounded-xl border border-dashed border-white/15 bg-neutral-950/60 hover:border-[#c8f135]/60 hover:bg-neutral-900 transition-colors flex flex-col items-center justify-center gap-1 text-neutral-400 hover:text-neutral-100 cursor-pointer px-3 text-center"
          >
            <Upload size={15} className="text-[#c8f135]/85" />
            <span className="text-xs font-semibold text-neutral-200">Upload Video to Edit (4–30s)</span>
            <span className="text-[10px] text-neutral-500">MP4 or MOV</span>
          </button>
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

        {isRefsOpen && (
          <div className="px-3 pb-3 pt-1 border-t border-white/[0.06]">
            <div className="grid grid-cols-4 gap-1.5">
              {firstRefImg ? (
                <div className="relative aspect-[4/5] rounded-xl overflow-hidden border border-cyan-400/50 bg-neutral-950">
                  <img src={firstRefImg} alt="Image 1" className="w-full h-full object-cover" />
                  <span className="absolute bottom-1 inset-x-1 py-0.5 rounded-md bg-black/80 text-[8px] font-mono font-bold text-cyan-300 text-center">
                    @image1
                  </span>
                  <button
                    type="button"
                    onClick={handleClearMotionSubject}
                    aria-label="Remove @image1"
                    className="absolute top-1 right-1 size-4 rounded-full bg-black/80 hover:bg-rose-600 text-white flex items-center justify-center cursor-pointer"
                  >
                    <X size={9} />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setGalleryPickerSlot({ type: 'remix_image', slotIdx: 0 })}
                  className={cn(
                    "w-full rounded-xl border border-dashed border-white/15 hover:border-cyan-400/55 bg-neutral-950/60 hover:bg-neutral-900 flex flex-col items-center justify-center gap-0.5 text-neutral-400 hover:text-cyan-300 transition-colors cursor-pointer",
                    loadedImgCount > 0 ? "aspect-[4/5]" : "h-20"
                  )}
                >
                  <Plus size={12} />
                  <span className="text-[8.5px] font-mono font-semibold">@image1</span>
                </button>
              )}

              {[0, 1, 2].map((slotIdx) => {
                const img = seedanceImages[slotIdx];
                const tag = `@image${slotIdx + 2}`;
                return img ? (
                  <div key={slotIdx} className="relative aspect-[4/5] rounded-xl overflow-hidden border border-cyan-400/45 bg-neutral-950">
                    <img src={img} alt={`Image ${slotIdx + 2}`} className="w-full h-full object-cover" />
                    <span className="absolute bottom-1 inset-x-1 py-0.5 rounded-md bg-black/80 text-[8px] font-mono font-bold text-cyan-300 text-center">
                      {tag}
                    </span>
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
                  <button
                    key={slotIdx}
                    type="button"
                    onClick={() => setGalleryPickerSlot({ type: 'remix_image', slotIdx: slotIdx + 1 })}
                    className={cn(
                      "w-full rounded-xl border border-dashed border-white/15 hover:border-cyan-400/55 bg-neutral-950/60 hover:bg-neutral-900 flex flex-col items-center justify-center gap-0.5 text-neutral-400 hover:text-cyan-300 transition-colors cursor-pointer",
                      loadedImgCount > 0 ? "aspect-[4/5]" : "h-20"
                    )}
                  >
                    <Plus size={12} />
                    <span className="text-[8.5px] font-mono font-semibold">{tag}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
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
