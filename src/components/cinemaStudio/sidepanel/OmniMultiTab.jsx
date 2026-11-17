import React from 'react';
import { ImageIcon, Upload, Trash2, Video, X } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { resolveUrl } from '../../../config/apiConfig';
import { getOmniFlashRatePerSec } from '../../../config/shortsConfig';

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
  return (
    <div className="space-y-3">
      {/* 4 Image Reference Slots */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label className="text-[9.5px] font-black uppercase tracking-wider text-neutral-300 flex items-center gap-1.5">
            <ImageIcon className="size-3 text-[#c8f135]" />
            <span>Image References (4 Slots)</span>
          </label>
          <div className="flex items-center gap-1.5">
            {gallery.some(i => i.type === 'image' || (!i.type && !i.url?.includes('.mp4'))) && (
              <button
                type="button"
                onClick={() => {
                  const emptySlot = omniMultiImages.findIndex(img => !img);
                  setGalleryPickerSlot({ type: 'image', slotIdx: emptySlot !== -1 ? emptySlot : 0 });
                }}
                className="text-[8px] font-bold text-[#c8f135] bg-[#c8f135]/10 hover:bg-[#c8f135]/20 border border-[#c8f135]/25 px-1.5 py-0.2 rounded transition-all cursor-pointer"
              >
                + Gallery
              </button>
            )}
            <span className="text-[8.5px] font-mono text-zinc-500">Auto-tagged</span>
          </div>
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {[0, 1, 2, 3].map((slotIdx) => {
            const imgUrl = omniMultiImages[slotIdx];
            const tag = `@image${slotIdx + 1}`;
            return (
              <div key={slotIdx} className="space-y-0.5">
                {imgUrl ? (
                  <div className="relative group rounded-xl overflow-hidden border border-[#c8f135]/50 aspect-square bg-black/60 shadow-inner flex items-center justify-center">
                    <img src={imgUrl} className="w-full h-full object-cover" alt={`Ref ${slotIdx + 1}`} />
                    <button
                      type="button"
                      onClick={() => handleClearMultiImage(slotIdx)}
                      aria-label={`Remove ${tag}`}
                      className="absolute top-0.5 right-0.5 p-0.5 rounded-md bg-black/80 text-neutral-300 hover:text-white hover:bg-rose-600 transition-opacity cursor-pointer opacity-100 md:opacity-0 md:group-hover:opacity-100 z-10 shadow-sm"
                      title={`Remove ${tag}`}
                    >
                      <Trash2 size={9} />
                    </button>
                    <button
                      type="button"
                      onClick={() => insertTagAtCursor(tag)}
                      className="absolute bottom-0.5 inset-x-0.5 py-0.2 px-0.5 rounded bg-black/85 text-[#c8f135] hover:bg-[#c8f135] hover:text-black transition-colors border border-[#c8f135]/30 text-[7.5px] font-mono font-black text-center truncate cursor-pointer shadow-sm"
                      title={`Click to insert ${tag} into prompt`}
                    >
                      {tag}
                    </button>
                  </div>
                ) : (
                  <div className="w-full aspect-square rounded-xl border border-dashed border-white/15 hover:border-[#c8f135]/60 bg-white/[0.02] hover:bg-[#c8f135]/[0.04] transition-colors flex flex-col items-center justify-center gap-0.5 text-neutral-500 hover:text-white p-0.5 relative group">
                    <button
                      type="button"
                      onClick={() => multiImageRefs[slotIdx]?.current?.click()}
                      className="flex flex-col items-center justify-center gap-0.5 w-full h-full cursor-pointer"
                    >
                      <div className="size-4 rounded-md bg-white/[0.04] group-hover:bg-[#c8f135]/15 border border-white/10 group-hover:border-[#c8f135]/30 flex items-center justify-center transition-colors">
                        <Upload size={9} className="text-neutral-400 group-hover:text-[#c8f135]" />
                      </div>
                      <span className="text-[7.5px] font-mono font-bold text-neutral-400 group-hover:text-[#c8f135] truncate">
                        {tag}
                      </span>
                    </button>
                    {gallery.some(i => i.type === 'image' || (!i.type && !i.url?.includes('.mp4'))) && (
                      <button
                        type="button"
                        onClick={() => setGalleryPickerSlot({ type: 'image', slotIdx })}
                        aria-label={`Pick ${tag} from Gallery`}
                        className="absolute top-0.5 right-0.5 px-0.5 py-0.2 rounded bg-black/80 hover:bg-[#c8f135] text-neutral-300 hover:text-black border border-white/10 text-[6.5px] font-bold opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity cursor-pointer shadow-sm"
                        title="Pick from Studio Gallery"
                      >
                        Gal
                      </button>
                    )}
                  </div>
                )}
                <input
                  type="file"
                  ref={multiImageRefs[slotIdx]}
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleMultiImageSelect(e, slotIdx)}
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* Driving Video Section */}
      {extensionSourceVideo ? (
        <div className="space-y-2 p-2.5 rounded-2xl bg-black/40 border border-[#c8f135]/25 backdrop-blur-xl">
          <div className="flex items-center justify-between">
            <label className="text-[9.5px] font-black uppercase tracking-wider text-[#c8f135] flex items-center gap-1.5">
              <Video className="size-3 text-[#c8f135]" />
              <span>Source Video to Extend</span>
            </label>
            <div className="flex items-center gap-1.5">
              <span className="text-[8px] font-mono font-bold text-amber-300 bg-amber-500/10 border border-amber-500/20 px-1.5 py-0.5 rounded">
                Final Frame Locked
              </span>
              <button
                type="button"
                onClick={() => {
                  if (setExtensionSourceVideo) setExtensionSourceVideo(null);
                }}
                className="text-[8px] font-bold text-zinc-400 hover:text-white bg-white/5 hover:bg-rose-500/20 hover:border-rose-500/30 border border-white/10 px-2 py-0.5 rounded transition-all cursor-pointer flex items-center gap-1"
                title="Exit extension mode and restore 3 video slots"
              >
                <X size={10} />
                <span>Cancel</span>
              </button>
            </div>
          </div>

          {/* Compact Video Preview */}
          <div className="relative rounded-xl overflow-hidden border border-[#c8f135]/40 aspect-video max-h-32 bg-black mx-auto w-full group flex items-center justify-center">
            {(() => {
              const rawVid = typeof extensionSourceVideo === 'string'
                ? extensionSourceVideo
                : (extensionSourceVideo?.url || extensionSourceVideo?.videoUrl || extensionSourceVideo?.data);
              const resolvedSrc = resolveUrl(rawVid);
              return (
                <video
                  src={resolvedSrc}
                  className="w-full h-full object-contain"
                  muted
                  autoPlay
                  loop
                  playsInline
                />
              );
            })()}
            <div className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/85 border border-[#c8f135]/50 text-[7.5px] font-mono font-black text-[#c8f135] shadow-sm">
              @source_clip
            </div>
            <div className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/80 text-[7.5px] font-mono text-zinc-300">
              Scene Continuation
            </div>
          </div>

          {/* Extension Duration Options */}
          <div className="space-y-1 pt-1 border-t border-white/5">
            <div className="flex items-center justify-between text-[9px] font-semibold text-neutral-300">
              <span>Extension Length</span>
              <span className="font-mono tabular-nums text-[#c8f135] font-black">
                {(Number(extensionDuration) || 4) * extRatePerSec} Shorts
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {[4, 6, 8, 10].map((dur) => {
                const isSelected = (Number(extensionDuration) || 4) === dur;
                return (
                  <button
                    key={dur}
                    type="button"
                    onClick={() => {
                      if (setExtensionDuration) setExtensionDuration(dur);
                    }}
                    className={cn(
                      "py-1.5 px-1 rounded-lg text-center font-mono tabular-nums text-[9px] font-black border transition-colors cursor-pointer",
                      isSelected
                        ? "bg-[#c8f135] text-black border-[#c8f135]"
                        : "bg-white/[0.03] text-neutral-400 hover:text-white border-white/10 hover:border-white/20"
                    )}
                  >
                    <div>+{dur}s</div>
                    <div className={cn("text-[7.5px] tabular-nums", isSelected ? "text-black/80 font-bold" : "text-neutral-500")}>
                      {dur * extRatePerSec} Cr
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-[9.5px] font-black uppercase tracking-wider text-neutral-300 flex items-center gap-1.5">
              <Video className="size-3 text-[#c8f135]" />
              <span>Video References (3 Slots)</span>
            </label>
            <div className="flex items-center gap-1.5">
              {gallery.some(i => i.type === 'video' || i.url?.includes('.mp4')) && (
                <button
                  type="button"
                  onClick={() => {
                    const emptySlot = omniMultiVideos.findIndex(v => !v);
                    setGalleryPickerSlot({ type: 'video', slotIdx: emptySlot !== -1 ? emptySlot : 0 });
                  }}
                  className="text-[8px] font-bold text-[#c8f135] bg-[#c8f135]/10 hover:bg-[#c8f135]/20 border border-[#c8f135]/25 px-1.5 py-0.2 rounded transition-all cursor-pointer"
                >
                  + Gallery
                </button>
              )}
              <span className="text-[8.5px] font-mono text-zinc-500">Auto-tagged</span>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {[0, 1, 2].map((slotIdx) => {
              const vidUrl = omniMultiVideos[slotIdx];
              const tag = `@video${slotIdx + 1}`;
              return (
                <div key={slotIdx} className="space-y-0.5">
                  {vidUrl ? (
                    <div className="relative group rounded-xl overflow-hidden border border-[#c8f135]/50 aspect-[4/3] bg-black/60 shadow-inner flex items-center justify-center">
                      <video src={vidUrl} className="w-full h-full object-cover" muted loop playsInline />
                      <button
                        type="button"
                        onClick={() => handleClearMultiVideo(slotIdx)}
                        aria-label={`Remove ${tag}`}
                        className="absolute top-0.5 right-0.5 p-0.5 rounded-md bg-black/80 text-white hover:bg-rose-600 transition-opacity cursor-pointer opacity-100 md:opacity-0 md:group-hover:opacity-100 z-10 shadow-sm"
                        title={`Remove ${tag}`}
                      >
                        <Trash2 size={9} />
                      </button>
                      <button
                        type="button"
                        onClick={() => insertTagAtCursor(tag)}
                        className="absolute bottom-0.5 inset-x-0.5 py-0.2 px-0.5 rounded bg-black/85 text-[#c8f135] hover:bg-[#c8f135] hover:text-black transition-colors border border-[#c8f135]/30 text-[7.5px] font-mono font-black text-center truncate cursor-pointer shadow-sm"
                        title={`Click to insert ${tag} into prompt`}
                      >
                        {tag}
                      </button>
                    </div>
                  ) : (
                    <div className="w-full aspect-[4/3] rounded-xl border border-dashed border-white/15 hover:border-[#c8f135]/60 bg-white/[0.02] hover:bg-[#c8f135]/[0.04] transition-colors flex flex-col items-center justify-center gap-0.5 text-neutral-500 hover:text-white p-0.5 relative group">
                      <button
                        type="button"
                        onClick={() => multiVideoRefs[slotIdx]?.current?.click()}
                        className="flex flex-col items-center justify-center gap-0.5 w-full h-full cursor-pointer"
                      >
                        <div className="size-4 rounded-md bg-white/[0.04] group-hover:bg-[#c8f135]/15 border border-white/10 group-hover:border-[#c8f135]/30 flex items-center justify-center transition-colors">
                          <Video size={9} className="text-neutral-400 group-hover:text-[#c8f135]" />
                        </div>
                        <span className="text-[7.5px] font-mono font-bold text-neutral-400 group-hover:text-[#c8f135] truncate">
                          {tag}
                        </span>
                      </button>
                      {gallery.some(i => i.type === 'video' || i.url?.includes('.mp4')) && (
                        <button
                          type="button"
                          onClick={() => setGalleryPickerSlot({ type: 'video', slotIdx })}
                          aria-label={`Pick ${tag} from Gallery`}
                          className="absolute top-0.5 right-0.5 px-0.5 py-0.2 rounded bg-black/80 hover:bg-[#c8f135] text-neutral-300 hover:text-black border border-white/10 text-[6.5px] font-bold opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity cursor-pointer shadow-sm"
                          title="Pick from Studio Gallery"
                        >
                          Gal
                        </button>
                      )}
                    </div>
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

      {/* Multi-Ref Prompt Studio */}
      {renderPromptStudio?.("Describe your scene using @image1, @image2, or @video1 references")}
    </div>
  );
}

