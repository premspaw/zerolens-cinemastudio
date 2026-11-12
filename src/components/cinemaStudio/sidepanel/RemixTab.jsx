import React from 'react';
import { Video, Trash2, Upload, Sparkles, Plus } from 'lucide-react';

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
  return (
    <div className="space-y-3">
      {/* Source Video Card */}
      <div className="space-y-1.5 p-2.5 rounded-2xl bg-black/40 border border-white/[0.08] backdrop-blur-xl">
        <div className="flex items-center justify-between pb-1 border-b border-white/5">
          <span className="text-[9.5px] font-black uppercase tracking-wider text-[#c8f135] flex items-center gap-1.5">
            <Video className="w-3 h-3 text-[#c8f135]" />
            <span>1. Source Video to Edit (@video1)</span>
          </span>
          <div className="flex items-center gap-1">
            {gallery.some(i => i.type === 'video' || i.url?.includes('.mp4')) && (
              <button
                type="button"
                onClick={() => setGalleryPickerSlot({ type: 'motion_video' })}
                className="text-[7.5px] font-bold px-1.5 py-0.5 rounded transition-all cursor-pointer border text-[#c8f135] bg-[#c8f135]/10 hover:bg-[#c8f135]/20 border-[#c8f135]/30"
                title="Pick Source Video from Studio Gallery"
              >
                + Gal
              </button>
            )}
            {(motionRefVideoPreview || motionRefVideo) && (
              <button
                type="button"
                onClick={handleClearMotionVideo}
                className="p-0.5 hover:bg-rose-500/20 text-rose-400 rounded transition-colors cursor-pointer"
                title="Clear Video"
              >
                <Trash2 size={10} />
              </button>
            )}
          </div>
        </div>

        {(motionRefVideoPreview || motionRefVideo) ? (
          <div className="aspect-video w-full rounded-xl overflow-hidden bg-black/70 border border-[#c8f135]/40 relative group shadow-md flex items-center justify-center">
            <video src={motionRefVideoPreview || motionRefVideo} className="w-full h-full object-cover" muted loop autoPlay playsInline />
            <div className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/70 border border-[#c8f135]/40 text-[9px] font-mono font-bold text-[#c8f135]">
              @video1
            </div>
            <div className="absolute inset-0 bg-black/70 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-all gap-1.5 backdrop-blur-[2px]">
              <button
                type="button"
                onClick={() => motionVideoInputRef.current?.click()}
                className="px-2 py-1 bg-white/20 hover:bg-white/30 text-white rounded-lg text-[9px] font-bold uppercase tracking-wider cursor-pointer"
              >
                Replace Video
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => motionVideoInputRef.current?.click()}
            className="aspect-video w-full rounded-xl border border-dashed border-white/15 bg-white/[0.01] hover:border-[#c8f135]/60 hover:bg-[#c8f135]/[0.04] hover:text-[#c8f135] transition-all flex flex-col items-center justify-center gap-1 text-zinc-400 cursor-pointer p-2 text-center"
          >
            <Upload size={16} className="text-[#c8f135]/80" />
            <span className="text-[9px] font-bold uppercase tracking-wider">
              Upload Video to Edit (4s-10s)
            </span>
            <span className="text-[7.5px] text-zinc-500 font-mono max-w-[90%] leading-relaxed">
              MP4, MOV • Transform, replace elements, characters, or styles in any video
            </span>
          </button>
        )}
      </div>

      {/* Reference Images Card (@image1 – @image4) */}
      <div className="space-y-1.5 p-2.5 rounded-2xl bg-black/40 border border-white/[0.08] backdrop-blur-xl">
        <div className="flex items-center justify-between pb-1 border-b border-white/5">
          <span className="text-[9.5px] font-black uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
            <Sparkles className="w-3 h-3 text-cyan-400" />
            <span>2. Visual References (@image1 – @image4)</span>
          </span>
          <div className="flex items-center gap-1">
            {gallery.some(i => i.type === 'image' || (!i.type && !i.url?.includes('.mp4'))) && (
              <button
                type="button"
                onClick={() => {
                  const hasSubject = Boolean(motionSubjectPreview || motionSubjectImage);
                  if (!hasSubject) {
                    setGalleryPickerSlot({ type: 'remix_image', slotIdx: 0 });
                  } else {
                    const emptyIdx = seedanceImages.slice(0, 3).findIndex(i => !i);
                    setGalleryPickerSlot({ type: 'remix_image', slotIdx: emptyIdx !== -1 ? emptyIdx + 1 : 1 });
                  }
                }}
                className="text-[7.5px] font-bold text-cyan-400 bg-cyan-400/10 hover:bg-cyan-400/20 border border-cyan-400/25 px-1.5 py-0.5 rounded transition-all cursor-pointer"
                title="Pick Reference Image from Studio Gallery"
              >
                + Gal
              </button>
            )}
            <button
              type="button"
              onClick={() => remixImageInputRef.current?.click()}
              className="text-[7.5px] font-bold text-cyan-400 bg-cyan-400/10 hover:bg-cyan-400/20 border border-cyan-400/25 px-1.5 py-0.5 rounded transition-all cursor-pointer"
            >
              + Upload
            </button>
          </div>
        </div>

        <div className="text-[8px] text-zinc-400 leading-tight">
          Attach reference images to guide replacements, character locking, or visual aesthetics.
        </div>

        {/* 4 Dedicated Slots */}
        <div className="grid grid-cols-4 gap-1.5 pt-1">
          {/* Slot 0: @image1 */}
          {(motionSubjectPreview || motionSubjectImage) ? (
            <div className="relative group aspect-square rounded-xl overflow-hidden border border-cyan-400/60 bg-black shadow-md">
              <img src={motionSubjectPreview || motionSubjectImage} alt="Image 1" className="w-full h-full object-cover" />
              <div className="absolute top-1 left-1 px-1.5 py-0.2 rounded bg-black/80 border border-cyan-400/40 text-[8px] font-mono font-bold text-cyan-300">
                @image1
              </div>
              <button
                type="button"
                onClick={handleClearMotionSubject}
                className="absolute top-0.5 right-0.5 p-0.5 bg-rose-600/80 rounded opacity-0 group-hover:opacity-100 text-white transition-opacity cursor-pointer"
              >
                <Trash2 size={8} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setGalleryPickerSlot({ type: 'remix_image', slotIdx: 0 });
              }}
              className="aspect-square rounded-xl border border-dashed border-white/15 hover:border-cyan-400/60 bg-white/[0.02] hover:bg-cyan-500/[0.04] flex flex-col items-center justify-center gap-0.5 text-zinc-500 hover:text-cyan-300 transition-all cursor-pointer"
            >
              <Plus size={12} />
              <span className="text-[7.5px] font-mono font-bold">@image1</span>
            </button>
          )}

          {/* Slots 1-3: @image2 - @image4 */}
          {[0, 1, 2].map((slotIdx) => {
            const img = seedanceImages[slotIdx];
            const tag = `@image${slotIdx + 2}`;
            return img ? (
              <div key={slotIdx} className="relative group aspect-square rounded-xl overflow-hidden border border-cyan-400/50 bg-black shadow-md">
                <img src={img} alt={`Image ${slotIdx + 2}`} className="w-full h-full object-cover" />
                <div className="absolute top-1 left-1 px-1.5 py-0.2 rounded bg-black/80 border border-cyan-400/30 text-[8px] font-mono font-bold text-cyan-300">
                  {tag}
                </div>
                <button
                  type="button"
                  onClick={() => handleClearRemixImage(slotIdx)}
                  className="absolute top-0.5 right-0.5 p-0.5 bg-rose-600/80 rounded opacity-0 group-hover:opacity-100 text-white transition-opacity cursor-pointer"
                >
                  <Trash2 size={8} />
                </button>
              </div>
            ) : (
              <button
                key={slotIdx}
                type="button"
                onClick={() => {
                  setGalleryPickerSlot({ type: 'remix_image', slotIdx: slotIdx + 1 });
                }}
                className="aspect-square rounded-xl border border-dashed border-white/15 hover:border-cyan-400/50 bg-white/[0.02] hover:bg-cyan-500/[0.04] flex flex-col items-center justify-center gap-0.5 text-zinc-500 hover:text-cyan-300 transition-all cursor-pointer"
              >
                <Plus size={12} />
                <span className="text-[7.5px] font-mono font-bold">{tag}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Prompt Studio & Edit Idea Chips */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label className="text-[9.5px] font-black uppercase tracking-wider text-zinc-300 flex items-center gap-1.5">
            <Sparkles className="w-3 h-3 text-[#c8f135]" />
            <span>3. Describe What to Change or Transform</span>
          </label>
        </div>

        {/* Quick Edit Idea Chips */}
        <div className="flex flex-wrap gap-1">
          {[
            { label: 'Anime Style', prompt: 'Transform this video into modern Studio Ghibli cinematic animation style with hand-painted watercolors and lush vibrant scenery.' },
            { label: 'Cyberpunk Neon', prompt: 'Retain the exact motions and subject, but transform the setting into a rain-slicked cyberpunk metropolis with glowing neon signs and volumetric fog.' },
            { label: 'Claymation 3D', prompt: 'Re-render this video in tactile stop-motion claymation plasticine texture with handcrafted fingerprints and physical bounce.' },
            { label: 'Retro 80s VHS', prompt: 'Apply authentic 1980s VHS tape texture with chromatic aberration, subtle scanlines, tape grain, and warm analog colors.' }
          ].map((chip) => (
            <button
              key={chip.label}
              type="button"
              onClick={() => {
                if (setLocalPrompt) setLocalPrompt(chip.prompt);
              }}
              className="px-2 py-0.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-zinc-300 hover:text-white text-[8px] font-medium transition-all cursor-pointer"
            >
              {chip.label}
            </button>
          ))}
        </div>

        {renderPromptStudio?.("Describe what to edit in the video. E.g.: 'Transform the jacket into neon red leather, replace background with futuristic Tokyo, keep exact movements.'")}
      </div>
    </div>
  );
}

