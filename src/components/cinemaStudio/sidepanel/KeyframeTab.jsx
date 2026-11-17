import React from 'react';
import { ImageIcon, Trash2, Upload, Video } from 'lucide-react';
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
  videoInputRef,
  isVideoUploading
}) {
  return (
    <div className="space-y-3">
      {/* Sub-tab switcher for Transition */}
      {panelTab === 'transition' && (
        <div className="p-1 bg-black/60 rounded-2xl border border-white/[0.08] flex items-center gap-1 shadow-inner">
          <button
            type="button"
            onClick={() => {
              setTransitionSubTab('sequence');
              setActiveEngine?.('seedance-2.5');
              if (resolution === '4k') setResolution?.('1080p');
            }}
            className={cn(
              "flex-1 py-1 px-2.5 rounded-xl text-[10px] font-bold transition-all text-center cursor-pointer",
              transitionSubTab === 'sequence'
                ? "bg-gradient-to-r from-amber-400/25 via-[#c8f135]/20 to-transparent text-[#c8f135] border border-[#c8f135]/40 shadow-[0_0_12px_rgba(200,241,53,0.2)] font-black"
                : "text-zinc-400 hover:text-zinc-200"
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
              "flex-1 py-1 px-2.5 rounded-xl text-[10px] font-bold transition-all text-center cursor-pointer",
              transitionSubTab === 'omni-keyframe'
                ? "bg-gradient-to-r from-cyan-400/25 via-blue-500/20 to-transparent text-cyan-300 border border-cyan-400/40 shadow-[0_0_12px_rgba(34,211,238,0.2)] font-black"
                : "text-zinc-400 hover:text-zinc-200"
            )}
          >
            Omni 1.2 Keyframe
          </button>
        </div>
      )}

      {/* Start / End Keyframe Conditioning */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label className="text-[9.5px] font-black uppercase tracking-wider text-neutral-300 flex items-center gap-1.5">
            <ImageIcon className="size-3 text-[#c8f135]" />
            <span>
              {panelTab === 'transition' && transitionSubTab === 'omni-keyframe'
                ? 'Omni Flash 1.2 Keyframe Conditioning'
                : panelTab === 'transition'
                ? 'Seedance 2.5 Transition Keyframes'
                : 'Keyframe Conditioning'}
            </span>
          </label>
          <span className="text-[8.5px] font-mono tabular-nums text-[#c8f135]/90 bg-[#c8f135]/10 px-1.5 py-0.2 rounded border border-[#c8f135]/20 font-bold">
            Start (0s) → End ({duration}s)
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {/* First Frame (Start Frame) */}
          <div className="p-2 rounded-xl bg-white/[0.02] border border-white/[0.08] hover:border-violet-500/40 transition-all flex flex-col gap-1.5 relative shadow-md">
            <div className="flex items-center justify-between">
              <span className="text-[9px] font-bold text-violet-300 flex items-center gap-1 truncate">
                <ImageIcon size={10} className="text-violet-400 shrink-0" /> Start (0s)
              </span>
              <div className="flex items-center gap-1">
                {gallery.some(i => i.type === 'image' || (!i.type && !i.url?.includes('.mp4'))) && (
                  <button
                    type="button"
                    onClick={() => setGalleryPickerSlot({ type: 'first' })}
                    className="text-[7.5px] font-bold text-[#c8f135] bg-[#c8f135]/10 hover:bg-[#c8f135]/20 border border-[#c8f135]/25 px-1 py-0.2 rounded transition-all cursor-pointer"
                    title="Select Start Frame from Studio Gallery"
                  >
                    + Gal
                  </button>
                )}
                {(omniFirstFramePreview || firstFramePreview || seedanceFirstFrame) && (
                  <button
                    type="button"
                    onClick={handleClearStartFrame}
                    aria-label="Remove Start Frame"
                    className="p-0.5 hover:bg-rose-500/20 text-rose-400 rounded transition-colors cursor-pointer"
                    title="Remove Start Frame"
                  >
                    <Trash2 size={10} />
                  </button>
                )}
              </div>
            </div>

            {(omniFirstFramePreview || firstFramePreview || seedanceFirstFrame) ? (
              <div className="aspect-video w-full rounded-lg overflow-hidden bg-black/60 border border-violet-500/30 relative group shadow-inner">
                <img
                  src={omniFirstFramePreview || firstFramePreview || seedanceFirstFrame}
                  alt="Start Frame"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-black/60 opacity-100 md:opacity-0 md:group-hover:opacity-100 flex items-center justify-center transition-opacity gap-1 backdrop-blur-[1px]">
                  <button
                    type="button"
                    onClick={() => startFrameInputRef.current?.click()}
                    className="px-1.5 py-0.5 bg-white/20 hover:bg-white/30 text-white rounded text-[8.5px] font-bold uppercase tracking-wider cursor-pointer"
                  >
                    Replace
                  </button>
                  <button
                    type="button"
                    onClick={() => insertTagAtCursor((panelTab === 'transition' && transitionSubTab === 'sequence') ? '@Image1' : '<START_FRAME>')}
                    className="px-1.5 py-0.5 bg-[#c8f135]/20 hover:bg-[#c8f135]/30 text-[#c8f135] rounded text-[8.5px] font-mono font-bold cursor-pointer"
                    title={(panelTab === 'transition' && transitionSubTab === 'sequence') ? "Insert @Image1 into prompt" : "Insert <START_FRAME> into prompt"}
                  >
                    {(panelTab === 'transition' && transitionSubTab === 'sequence') ? '@Image1' : '<START_FRAME>'}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => startFrameInputRef.current?.click()}
                className="aspect-video w-full rounded-lg border border-dashed border-white/15 hover:border-violet-400/50 bg-white/[0.01] hover:bg-violet-500/[0.04] transition-all flex flex-col items-center justify-center gap-0.5 text-zinc-500 hover:text-violet-300 cursor-pointer select-none p-1"
              >
                <Upload size={12} className="text-violet-400/70" />
                <span className="text-[8px] font-bold uppercase tracking-wider">Start Frame</span>
              </button>
            )}
          </div>

          {/* Last Frame (End Frame) */}
          <div className="p-2 rounded-xl bg-white/[0.02] border border-white/[0.08] hover:border-cyan-500/40 transition-all flex flex-col gap-1.5 relative shadow-md">
            <div className="flex items-center justify-between">
              <span className="text-[9px] font-bold text-cyan-300 flex items-center gap-1 truncate">
                <ImageIcon size={10} className="text-cyan-400 shrink-0" /> End ({duration}s)
              </span>
              <div className="flex items-center gap-1">
                {gallery.some(i => i.type === 'image' || (!i.type && !i.url?.includes('.mp4'))) && (
                  <button
                    type="button"
                    onClick={() => setGalleryPickerSlot({ type: 'last' })}
                    className="text-[7.5px] font-bold text-[#c8f135] bg-[#c8f135]/10 hover:bg-[#c8f135]/20 border border-[#c8f135]/25 px-1 py-0.2 rounded transition-all cursor-pointer"
                    title="Select End Frame from Studio Gallery"
                  >
                    + Gal
                  </button>
                )}
                {(omniLastFramePreview || lastFramePreview || seedanceLastFrame) && (
                  <button
                    type="button"
                    onClick={handleClearEndFrame}
                    aria-label="Remove End Frame"
                    className="p-0.5 hover:bg-rose-500/20 text-rose-400 rounded transition-colors cursor-pointer"
                    title="Remove End Frame"
                  >
                    <Trash2 size={10} />
                  </button>
                )}
              </div>
            </div>

            {(omniLastFramePreview || lastFramePreview || seedanceLastFrame) ? (
              <div className="aspect-video w-full rounded-lg overflow-hidden bg-black/60 border border-cyan-500/30 relative group shadow-inner">
                <img
                  src={omniLastFramePreview || lastFramePreview || seedanceLastFrame}
                  alt="End Frame"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-black/60 opacity-100 md:opacity-0 md:group-hover:opacity-100 flex items-center justify-center transition-opacity gap-1 backdrop-blur-[1px]">
                  <button
                    type="button"
                    onClick={() => endFrameInputRef.current?.click()}
                    className="px-1.5 py-0.5 bg-white/20 hover:bg-white/30 text-white rounded text-[8.5px] font-bold uppercase tracking-wider cursor-pointer"
                  >
                    Replace
                  </button>
                  <button
                    type="button"
                    onClick={() => insertTagAtCursor((panelTab === 'transition' && transitionSubTab === 'sequence') ? '@Image2' : '<END_FRAME>')}
                    className="px-1.5 py-0.5 bg-[#c8f135]/20 hover:bg-[#c8f135]/30 text-[#c8f135] rounded text-[8.5px] font-mono font-bold cursor-pointer"
                    title={(panelTab === 'transition' && transitionSubTab === 'sequence') ? "Insert @Image2 into prompt" : "Insert <END_FRAME> into prompt"}
                  >
                    {(panelTab === 'transition' && transitionSubTab === 'sequence') ? '@Image2' : '<END_FRAME>'}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => endFrameInputRef.current?.click()}
                className="aspect-video w-full rounded-lg border border-dashed border-white/15 hover:border-cyan-400/50 bg-white/[0.01] hover:bg-cyan-500/[0.04] transition-all flex flex-col items-center justify-center gap-0.5 text-zinc-500 hover:text-cyan-300 cursor-pointer select-none p-1"
              >
                <Upload size={12} className="text-cyan-400/70" />
                <span className="text-[8px] font-bold uppercase tracking-wider">End Frame</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Driving Reference Video (Omni 1.2 + Omni Keyframe sub-tab) */}
      {(panelTab === 'omni' || (panelTab === 'transition' && transitionSubTab === 'omni-keyframe')) && (
        <div className="p-2 rounded-xl bg-white/[0.02] border border-white/[0.08] hover:border-cyan-500/40 transition-all flex flex-col gap-1.5 relative shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-[9px] font-bold text-cyan-300 flex items-center gap-1 truncate">
              <Video size={10} className="text-cyan-400 shrink-0" /> Driving Video
            </span>
            <div className="flex items-center gap-1">
              {gallery.some(i => i.type === 'video' || i.url?.includes('.mp4')) && (
                <button
                  type="button"
                  onClick={() => setGalleryPickerSlot({ type: 'video', slotIdx: 0 })}
                  className="text-[7.5px] font-bold text-[#c8f135] bg-[#c8f135]/10 hover:bg-[#c8f135]/20 border border-[#c8f135]/25 px-1 py-0.2 rounded transition-all cursor-pointer"
                  title="Pick video from Studio Gallery"
                >
                  + Gal
                </button>
              )}
              {omniRefVideoPreview && (
                <button
                  type="button"
                  onClick={handleClearRefVideo}
                  aria-label="Remove Driving Video"
                  className="p-0.5 hover:bg-rose-500/20 text-rose-400 rounded transition-colors cursor-pointer"
                  title="Remove Driving Video"
                >
                  <Trash2 size={10} />
                </button>
              )}
            </div>
          </div>

          {omniRefVideoPreview ? (
            <div className="aspect-video w-full rounded-lg overflow-hidden bg-black/60 border border-cyan-500/30 relative group shadow-inner">
              <video src={resolveUrl(omniRefVideoPreview)} className="w-full h-full object-cover" muted autoPlay loop playsInline />
              <div className="absolute top-1 right-1 bg-black/80 px-1 py-0.2 rounded text-[7.5px] font-mono text-[#c8f135] font-bold">
                {omniRefVideoDuration ? `${omniRefVideoDuration}s` : 'Loaded'}
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => videoInputRef.current?.click()}
              className="aspect-video w-full rounded-lg border border-dashed border-white/15 hover:border-cyan-400/50 bg-white/[0.01] hover:bg-cyan-500/[0.04] transition-all flex flex-col items-center justify-center gap-0.5 text-zinc-500 hover:text-cyan-300 cursor-pointer select-none p-1"
            >
              <Upload size={12} className="text-cyan-400/70" />
              <span className="text-[8px] font-bold uppercase tracking-wider">Driving Video (Max 15s)</span>
            </button>
          )}
        </div>
      )}

      {/* Prompt Box */}
      {renderPromptStudio?.(
        panelTab === 'transition' && transitionSubTab === 'sequence'
          ? "Describe how the scene transforms from @Image1 to @Image2 smoothly"
          : (panelTab === 'transition' && transitionSubTab === 'omni-keyframe')
          ? "Describe keyframe transition with Omni 1.2 Flash using <START_FRAME> and <END_FRAME>"
          : "Describe keyframe transition"
      )}
    </div>
  );
}

