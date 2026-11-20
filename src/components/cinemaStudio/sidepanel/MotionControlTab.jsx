import React from 'react';
import { Zap, Sparkles, Image as ImageIcon, Film, Trash2, Upload, Loader2, RefreshCw } from 'lucide-react';
import { cn } from '../../../lib/utils';

const MOTION_DIRECTIVE_CHIPS = [
  {
    label: 'Dance Floor',
    prompt: 'Perform the exact choreography smoothly under dynamic strobe lights on a sleek futuristic dance club floor.',
    colorClass: 'bg-[#c8f135]/12 hover:bg-[#c8f135]/20 border-[#c8f135]/35 text-[#d9ff52]',
  },
  {
    label: 'Fashion Runway',
    prompt: 'Strut along a high-fashion luxury runway with volumetric spotlights and glamorous front-row audience.',
    colorClass: 'bg-rose-500/12 hover:bg-rose-500/20 border-rose-500/35 text-rose-300',
  },
  {
    label: 'Cyber City',
    prompt: 'Execute the exact motion with precision inside a rainy cyberpunk downtown street surrounded by holographic billboards.',
    colorClass: 'bg-cyan-500/12 hover:bg-cyan-500/20 border-cyan-500/35 text-cyan-300',
  },
  {
    label: 'Sunset Studio',
    prompt: 'Perform the movement bathed in golden hour studio rim lighting with subtle lens flares and film grain.',
    colorClass: 'bg-amber-500/12 hover:bg-amber-500/20 border-amber-500/35 text-amber-300',
  },
];

export function MotionControlTab({
  motionEngine,
  setMotionEngine,
  setActiveEngine,
  setDuration,
  gallery = [],
  setGalleryPickerSlot,
  motionSubjectPreview,
  motionSubjectImage,
  handleClearMotionSubject,
  motionImageInputRef,
  isUploadingMotionImage,
  motionRefVideoPreview,
  motionRefVideo,
  motionRefVideoDuration,
  handleClearMotionVideo,
  motionVideoInputRef,
  isUploadingMotionVideo,
  setLocalPrompt,
  renderPromptStudio,
}) {
  const subjectImg = motionSubjectPreview || motionSubjectImage;
  const driverVid = motionRefVideoPreview || motionRefVideo;
  const hasAnyUpload = Boolean(subjectImg || driverVid);
  const hasGalleryImages = gallery.some(i => i.type === 'image' || (!i.type && !i.url?.includes('.mp4')));
  const hasGalleryVideos = gallery.some(i => i.type === 'video' || i.url?.includes('.mp4'));

  return (
    <div className="flex-1 flex flex-col gap-2.5 min-h-0">
      {/* Dual Engine Switcher */}
      <div className="p-1 bg-neutral-900/90 rounded-xl border border-white/[0.08] grid grid-cols-2 gap-1">
        <button
          type="button"
          onClick={() => {
            setMotionEngine('easy');
            setActiveEngine('omni-motion');
            setDuration(10);
          }}
          className={cn(
            "py-1.5 px-2.5 rounded-lg text-[11px] font-semibold transition-colors text-center flex items-center justify-center gap-1.5 cursor-pointer",
            motionEngine === 'easy'
              ? "bg-[#c8f135]/15 text-[#c8f135] border border-[#c8f135]/40"
              : "text-neutral-400 hover:text-neutral-100 border border-transparent"
          )}
        >
          <Zap size={11} className={motionEngine === 'easy' ? "text-[#c8f135] fill-current" : "text-neutral-500"} />
          <span>Motion Easy (10s)</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setMotionEngine('kling');
            setActiveEngine('kling-motion');
          }}
          className={cn(
            "py-1.5 px-2.5 rounded-lg text-[11px] font-semibold transition-colors text-center flex items-center justify-center gap-1.5 cursor-pointer",
            motionEngine === 'kling'
              ? "bg-cyan-500/15 text-cyan-300 border border-cyan-400/40"
              : "text-neutral-400 hover:text-neutral-100 border border-transparent"
          )}
        >
          <Sparkles size={11} className={motionEngine === 'kling' ? "text-cyan-400 fill-current" : "text-neutral-500"} />
          <span>Kling Motion</span>
        </button>
      </div>

      {/* Subject Image & Driver Video Card */}
      <div className="p-2.5 rounded-2xl bg-neutral-900/75 border border-white/[0.08] grid grid-cols-2 gap-2">
        {/* Left: Subject Image */}
        <div className="space-y-1.5 flex flex-col min-w-0">
          <div className="flex items-center justify-between gap-1">
            <label className="text-[11px] font-semibold text-neutral-200 flex items-center gap-1 truncate">
              <ImageIcon className="size-3 text-[#c8f135] shrink-0" />
              <span className="truncate">Subject</span>
            </label>
            <div className="flex items-center gap-1 shrink-0">
              {hasGalleryImages && (
                <button
                  type="button"
                  onClick={() => setGalleryPickerSlot({ type: 'motion_subject' })}
                  className="text-[9px] font-semibold text-[#c8f135] bg-[#c8f135]/10 hover:bg-[#c8f135]/20 border border-[#c8f135]/25 px-1.5 py-0.5 rounded-full cursor-pointer"
                >
                  + Gal
                </button>
              )}
              {subjectImg && (
                <>
                  <button
                    type="button"
                    onClick={() => motionImageInputRef.current?.click()}
                    aria-label="Replace Subject Image"
                    className="p-0.5 hover:bg-white/10 text-neutral-300 rounded cursor-pointer"
                  >
                    <RefreshCw size={10} />
                  </button>
                  <button
                    type="button"
                    onClick={handleClearMotionSubject}
                    aria-label="Remove Subject Image"
                    className="p-0.5 hover:bg-rose-500/20 text-rose-400 rounded cursor-pointer"
                  >
                    <Trash2 size={10} />
                  </button>
                </>
              )}
            </div>
          </div>

          {subjectImg ? (
            <div className="aspect-[4/3] w-full rounded-xl overflow-hidden bg-black border border-[#c8f135]/40">
              <img src={subjectImg} alt="Subject Reference" className="w-full h-full object-cover" />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => motionImageInputRef.current?.click()}
              className={cn(
                "w-full rounded-xl border border-dashed border-white/15 hover:border-[#c8f135]/60 bg-neutral-950/60 hover:bg-neutral-900 transition-colors flex flex-col items-center justify-center gap-1 text-neutral-400 hover:text-neutral-100 p-2 cursor-pointer",
                hasAnyUpload ? "aspect-[4/3]" : "h-28"
              )}
            >
              {isUploadingMotionImage ? (
                <Loader2 size={14} className="text-[#c8f135] animate-spin" />
              ) : (
                <Upload size={14} className="text-[#c8f135]/80" />
              )}
              <span className="text-[10px] font-semibold text-neutral-200">Subject Photo</span>
            </button>
          )}
        </div>

        {/* Right: Motion Driver Video */}
        <div className="space-y-1.5 flex flex-col min-w-0">
          <div className="flex items-center justify-between gap-1">
            <label className="text-[11px] font-semibold text-neutral-200 flex items-center gap-1 truncate">
              <Film className="size-3 text-cyan-400 shrink-0" />
              <span className="truncate">Driver Video</span>
            </label>
            <div className="flex items-center gap-1 shrink-0">
              {hasGalleryVideos && (
                <button
                  type="button"
                  onClick={() => setGalleryPickerSlot({ type: 'motion_video' })}
                  className="text-[9px] font-semibold text-[#c8f135] bg-[#c8f135]/10 hover:bg-[#c8f135]/20 border border-[#c8f135]/25 px-1.5 py-0.5 rounded-full cursor-pointer"
                >
                  + Gal
                </button>
              )}
              {driverVid && (
                <>
                  <button
                    type="button"
                    onClick={() => motionVideoInputRef.current?.click()}
                    aria-label="Replace Driver Video"
                    className="p-0.5 hover:bg-white/10 text-neutral-300 rounded cursor-pointer"
                  >
                    <RefreshCw size={10} />
                  </button>
                  <button
                    type="button"
                    onClick={handleClearMotionVideo}
                    aria-label="Remove Driver Video"
                    className="p-0.5 hover:bg-rose-500/20 text-rose-400 rounded cursor-pointer"
                  >
                    <Trash2 size={10} />
                  </button>
                </>
              )}
            </div>
          </div>

          {driverVid ? (
            <div className="aspect-[4/3] w-full rounded-xl overflow-hidden bg-black border border-cyan-400/40 relative">
              <video src={driverVid} className="w-full h-full object-cover" controls playsInline />
              {motionRefVideoDuration > 0 && (
                <span className="absolute top-1 right-1 bg-black/80 px-1.5 py-0.5 rounded-md text-[8px] font-mono text-[#c8f135] font-bold pointer-events-none">
                  {motionRefVideoDuration}s
                </span>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => motionVideoInputRef.current?.click()}
              className={cn(
                "w-full rounded-xl border border-dashed border-white/15 hover:border-cyan-400/55 bg-neutral-950/60 hover:bg-neutral-900 transition-colors flex flex-col items-center justify-center gap-1 text-neutral-400 hover:text-neutral-100 p-2 cursor-pointer",
                hasAnyUpload ? "aspect-[4/3]" : "h-28"
              )}
            >
              {isUploadingMotionVideo ? (
                <Loader2 size={14} className="text-cyan-400 animate-spin" />
              ) : (
                <Upload size={14} className="text-cyan-400/80" />
              )}
              <span className="text-[10px] font-semibold text-neutral-200">
                {motionEngine === 'easy' ? '10s Video' : '3–30s Video'}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Duration Notice if Driver Video exceeds 10s in Motion Easy */}
      {motionEngine === 'easy' && motionRefVideoDuration > 10 && (
        <div className="px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[10px] text-amber-300 flex items-center justify-between">
          <span>Video is {motionRefVideoDuration}s. First 10s will be transferred.</span>
          <span className="font-mono font-bold">10s Max</span>
        </div>
      )}

      {/* Single-Line Colorful Scene Directive Chips */}
      <div className="flex items-center flex-nowrap gap-1.5 overflow-x-auto no-scrollbar">
        {MOTION_DIRECTIVE_CHIPS.map((chip) => (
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

      {renderPromptStudio?.("Optional scene notes. Subject face, identity, and driving motion are preserved automatically.")}
    </div>
  );
}
