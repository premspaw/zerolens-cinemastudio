import React, { useState } from 'react';
import { ImageIcon, Trash2, Upload, Video, ChevronDown, RefreshCw } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { resolveUrl } from '../../../config/apiConfig';

export function KeyframeTab({
  panelTab,
  transitionSubTab,
  setTransitionSubTab,
  setActiveEngine,
  resolution,
  setResolution,
  duration,
  gallery = [],
  setGalleryPickerSlot,
  omniFirstFramePreview,
  firstFramePreview,
  seedanceFirstFrame,
  handleClearStartFrame,
  startFrameInputRef,
  insertTagAtCursor,
  omniLastFramePreview,
  lastFramePreview,
  seedanceLastFrame,
  handleClearEndFrame,
  endFrameInputRef,
  renderPromptStudio,
  omniRefVideoPreview,
  omniRefVideoDuration,
  handleClearRefVideo,
  videoInputRef
}) {
  const [drivingVideoOpen, setDrivingVideoOpen] = useState(false);

  const startImg = omniFirstFramePreview || firstFramePreview || seedanceFirstFrame;
  const endImg = omniLastFramePreview || lastFramePreview || seedanceLastFrame;
  const hasAnyFrame = Boolean(startImg || endImg);
  const hasGalleryImages = gallery.some(i => i.type === 'image' || (!i.type && !i.url?.includes('.mp4')));
  const hasGalleryVideos = gallery.some(i => i.type === 'video' || i.url?.includes('.mp4'));
  const showDrivingSection = panelTab === 'omni' || (panelTab === 'transition' && transitionSubTab === 'omni-keyframe');
  const isDrivingExpanded = drivingVideoOpen || Boolean(omniRefVideoPreview);

  return (
    <div className="flex-1 flex flex-col gap-2.5 min-h-0">
      {/* Sub-tab switcher for Transition */}
      {panelTab === 'transition' && (
        <div className="p-1 bg-neutral-900/90 rounded-xl border border-white/[0.08] grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={() => {
              setTransitionSubTab('sequence');
              setActiveEngine?.('seedance-2.5');
              if (resolution === '4k') setResolution?.('1080p');
            }}
            className={cn(
              "py-1.5 px-2.5 rounded-lg text-[11px] font-semibold transition-colors text-center cursor-pointer",
              transitionSubTab === 'sequence'
                ? "bg-[#c8f135]/15 text-[#c8f135] border border-[#c8f135]/40"
                : "text-neutral-400 hover:text-neutral-100 border border-transparent"
            )}
          >
            Sequence Transition
          </button>
          <button
            type="button"
            onClick={() => {
              setTransitionSubTab('omni-keyframe');
              setActiveEngine?.('gemini-omni-1.2-flash');
            }}
            className={cn(
              "py-1.5 px-2.5 rounded-lg text-[11px] font-semibold transition-colors text-center cursor-pointer",
              transitionSubTab === 'omni-keyframe'
                ? "bg-cyan-500/15 text-cyan-300 border border-cyan-400/40"
                : "text-neutral-400 hover:text-neutral-100 border border-transparent"
            )}
          >
            Omni 1.2 Keyframe
          </button>
        </div>
      )}

      {/* Start / End Keyframes Card */}
      <div className="p-2.5 rounded-2xl bg-neutral-900/75 border border-white/[0.08] space-y-2">
        <div className="flex items-center justify-between gap-2">
          <label className="text-xs font-semibold text-neutral-200 flex items-center gap-1.5">
            <ImageIcon className="size-3.5 text-[#c8f135]" />
            <span>Keyframes</span>
          </label>
          <span className="text-[10px] font-mono tabular-nums text-[#c8f135] bg-[#c8f135]/10 px-2 py-0.5 rounded-full border border-[#c8f135]/25">
            0s → {duration}s
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {/* Start Frame */}
          <div className="rounded-xl bg-neutral-950/70 border border-white/[0.08] p-2 space-y-1.5 flex flex-col">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-semibold text-violet-300 truncate">Start (0s)</span>
              <div className="flex items-center gap-1 shrink-0">
                {hasGalleryImages && (
                  <button
                    type="button"
                    onClick={() => setGalleryPickerSlot({ type: 'first' })}
                    className="text-[9px] font-semibold text-[#c8f135] bg-[#c8f135]/10 hover:bg-[#c8f135]/20 border border-[#c8f135]/25 px-1.5 py-0.5 rounded-full cursor-pointer"
                  >
                    + Gal
                  </button>
                )}
                {startImg && (
                  <button
                    type="button"
                    onClick={handleClearStartFrame}
                    aria-label="Remove Start Frame"
                    className="p-0.5 hover:bg-rose-500/20 text-rose-400 rounded cursor-pointer"
                  >
                    <Trash2 size={11} />
                  </button>
                )}
              </div>
            </div>

            {startImg ? (
              <div className="space-y-1.5">
                <div className="aspect-video w-full rounded-lg overflow-hidden bg-black border border-violet-500/35">
                  <img src={startImg} alt="Start Frame" className="w-full h-full object-cover" />
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => startFrameInputRef.current?.click()}
                    className="flex-1 py-1 px-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-neutral-200 text-[9px] font-semibold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <RefreshCw size={9} />
                    <span>Replace</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => insertTagAtCursor((panelTab === 'transition' && transitionSubTab === 'sequence') ? '@Image1' : '<START_FRAME>')}
                    className="py-1 px-1.5 rounded-lg bg-[#c8f135]/12 hover:bg-[#c8f135]/25 text-[#c8f135] text-[9px] font-mono font-bold cursor-pointer truncate"
                  >
                    {(panelTab === 'transition' && transitionSubTab === 'sequence') ? '@Image1' : '@Start'}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => startFrameInputRef.current?.click()}
                className={cn(
                  "w-full rounded-lg border border-dashed border-white/15 hover:border-violet-400/55 bg-white/[0.01] hover:bg-violet-500/[0.05] transition-colors flex flex-col items-center justify-center gap-1.5 text-neutral-400 hover:text-violet-300 cursor-pointer",
                  hasAnyFrame ? "aspect-video" : "h-24"
                )}
              >
                <Upload size={13} className="text-violet-400/80" />
                <span className="text-[10px] font-semibold">Start Frame</span>
              </button>
            )}
          </div>

          {/* End Frame */}
          <div className="rounded-xl bg-neutral-950/70 border border-white/[0.08] p-2 space-y-1.5 flex flex-col">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-semibold text-cyan-300 truncate">End ({duration}s)</span>
              <div className="flex items-center gap-1 shrink-0">
                {hasGalleryImages && (
                  <button
                    type="button"
                    onClick={() => setGalleryPickerSlot({ type: 'last' })}
                    className="text-[9px] font-semibold text-[#c8f135] bg-[#c8f135]/10 hover:bg-[#c8f135]/20 border border-[#c8f135]/25 px-1.5 py-0.5 rounded-full cursor-pointer"
                  >
                    + Gal
                  </button>
                )}
                {endImg && (
                  <button
                    type="button"
                    onClick={handleClearEndFrame}
                    aria-label="Remove End Frame"
                    className="p-0.5 hover:bg-rose-500/20 text-rose-400 rounded cursor-pointer"
                  >
                    <Trash2 size={11} />
                  </button>
                )}
              </div>
            </div>

            {endImg ? (
              <div className="space-y-1.5">
                <div className="aspect-video w-full rounded-lg overflow-hidden bg-black border border-cyan-500/35">
                  <img src={endImg} alt="End Frame" className="w-full h-full object-cover" />
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => endFrameInputRef.current?.click()}
                    className="flex-1 py-1 px-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-neutral-200 text-[9px] font-semibold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <RefreshCw size={9} />
                    <span>Replace</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => insertTagAtCursor((panelTab === 'transition' && transitionSubTab === 'sequence') ? '@Image2' : '<END_FRAME>')}
                    className="py-1 px-1.5 rounded-lg bg-[#c8f135]/12 hover:bg-[#c8f135]/25 text-[#c8f135] text-[9px] font-mono font-bold cursor-pointer truncate"
                  >
                    {(panelTab === 'transition' && transitionSubTab === 'sequence') ? '@Image2' : '@End'}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => endFrameInputRef.current?.click()}
                className={cn(
                  "w-full rounded-lg border border-dashed border-white/15 hover:border-cyan-400/55 bg-white/[0.01] hover:bg-cyan-500/[0.05] transition-colors flex flex-col items-center justify-center gap-1.5 text-neutral-400 hover:text-cyan-300 cursor-pointer",
                  hasAnyFrame ? "aspect-video" : "h-24"
                )}
              >
                <Upload size={13} className="text-cyan-400/80" />
                <span className="text-[10px] font-semibold">End Frame</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Expandable Optional Driving Video (Omni Keyframe) */}
      {showDrivingSection && (
        <div className="rounded-2xl bg-neutral-900/75 border border-white/[0.08] overflow-hidden">
          <div className="flex items-center justify-between px-3 py-2.5 gap-2">
            <button
              type="button"
              onClick={() => setDrivingVideoOpen(prev => !prev)}
              className="flex-1 flex items-center gap-2 text-left cursor-pointer"
            >
              <Video className="size-3.5 text-cyan-400 shrink-0" />
              <span className="text-xs font-semibold text-neutral-200 truncate">Driving Video</span>
              <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-white/[0.05] text-neutral-400 shrink-0">
                {omniRefVideoPreview ? (omniRefVideoDuration ? `${omniRefVideoDuration}s` : 'Loaded') : 'Optional'}
              </span>
              <ChevronDown
                className={cn(
                  "size-3.5 text-neutral-400 ml-auto transition-transform duration-150 shrink-0",
                  isDrivingExpanded && "rotate-180 text-neutral-200"
                )}
              />
            </button>
            {isDrivingExpanded && hasGalleryVideos && (
              <button
                type="button"
                onClick={() => setGalleryPickerSlot({ type: 'video', slotIdx: 0 })}
                className="text-[10px] font-semibold text-[#c8f135] bg-[#c8f135]/10 hover:bg-[#c8f135]/20 border border-[#c8f135]/30 px-2 py-0.5 rounded-full cursor-pointer shrink-0"
              >
                + Gallery
              </button>
            )}
            {omniRefVideoPreview && (
              <button
                type="button"
                onClick={handleClearRefVideo}
                aria-label="Remove Driving Video"
                className="p-1 hover:bg-rose-500/20 text-rose-400 rounded-lg cursor-pointer shrink-0"
              >
                <Trash2 size={11} />
              </button>
            )}
          </div>

          {isDrivingExpanded && (
            <div className="px-3 pb-3 pt-1 border-t border-white/[0.06]">
              {omniRefVideoPreview ? (
                <div className="aspect-video w-full rounded-xl overflow-hidden bg-black border border-cyan-500/35 relative">
                  <video src={resolveUrl(omniRefVideoPreview)} className="w-full h-full object-cover" muted autoPlay loop playsInline />
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => videoInputRef.current?.click()}
                  className="h-14 w-full rounded-xl border border-dashed border-white/15 hover:border-cyan-400/55 bg-neutral-950/60 hover:bg-neutral-900 transition-colors flex items-center justify-center gap-2 text-neutral-400 hover:text-cyan-300 cursor-pointer"
                >
                  <Upload size={13} className="text-cyan-400/80" />
                  <span className="text-xs font-semibold">Upload Driving Video (Max 15s)</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Prompt Box */}
      {renderPromptStudio?.(
        panelTab === 'transition' && transitionSubTab === 'sequence'
          ? "Describe how the scene transforms from @Image1 to @Image2 smoothly"
          : (panelTab === 'transition' && transitionSubTab === 'omni-keyframe')
          ? "Describe keyframe transition using <START_FRAME> and <END_FRAME>"
          : "Describe keyframe transition"
      )}
    </div>
  );
}
