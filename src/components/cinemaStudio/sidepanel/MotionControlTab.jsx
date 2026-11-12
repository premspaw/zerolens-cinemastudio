import React from 'react';
import { Zap, Sparkles, Image as ImageIcon, Film, Trash2, Upload, Loader2 } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { GlassSelect } from './SidePanelControls';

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
  resolution,
  setResolution,
  motionMode,
  setMotionMode,
  aspectRatio,
  setAspectRatio,
  generateAudio,
  setGenerateAudio,
  characterOrientation,
  setCharacterOrientation,
  backgroundSource,
  setBackgroundSource
}) {
  return (
    <div className="space-y-3">
      {/* 0. Top Dual Engine Switcher */}
      <div className="p-1 bg-black/60 rounded-2xl border border-white/[0.08] flex items-center gap-1 shadow-inner">
        <button
          type="button"
          onClick={() => {
            setMotionEngine('easy');
            setActiveEngine('omni-motion');
            setDuration(10);
          }}
          className={cn(
            "flex-1 py-1.5 px-2.5 rounded-xl text-[10.5px] sm:text-[11px] font-bold transition-all text-center flex items-center justify-center gap-1.5 cursor-pointer",
            motionEngine === 'easy'
              ? "bg-gradient-to-r from-[#c8f135]/25 via-[#c8f135]/15 to-transparent text-[#c8f135] border border-[#c8f135]/50 shadow-[0_0_12px_rgba(200,241,53,0.25)] font-black"
              : "text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]"
          )}
        >
          <Zap size={11} className={motionEngine === 'easy' ? "text-[#c8f135] fill-current" : "text-zinc-500"} />
          <span>Motion Easy (10s)</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setMotionEngine('kling');
            setActiveEngine('kling-motion');
          }}
          className={cn(
            "flex-1 py-1.5 px-2.5 rounded-xl text-[10.5px] sm:text-[11px] font-bold transition-all text-center flex items-center justify-center gap-1.5 cursor-pointer",
            motionEngine === 'kling'
              ? "bg-gradient-to-r from-cyan-400/25 via-blue-500/20 to-transparent text-cyan-300 border border-cyan-400/50 shadow-[0_0_12px_rgba(34,211,238,0.25)] font-black"
              : "text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]"
          )}
        >
          <Sparkles size={11} className={motionEngine === 'kling' ? "text-cyan-400 fill-current" : "text-zinc-500"} />
          <span>Kling Motion</span>
        </button>
      </div>

      {/* Side-by-side Subject Image & Motion Driver Video */}
      <div className="grid grid-cols-2 gap-2">
        {/* Left: Subject Reference Image */}
        <div className="space-y-1 flex flex-col min-w-0">
          <div className="flex items-center justify-between h-4">
            <label className="text-[9px] font-black uppercase tracking-wider text-zinc-300 flex items-center gap-1 truncate">
              <ImageIcon className="w-2.5 h-2.5 text-[#c8f135] shrink-0" />
              <span className="truncate">Subject Img</span>
            </label>
            <div className="flex items-center gap-1 shrink-0">
              {gallery.some(i => i.type === 'image' || (!i.type && !i.url?.includes('.mp4'))) && (
                <button
                  type="button"
                  onClick={() => setGalleryPickerSlot({ type: 'motion_subject' })}
                  className="text-[7.5px] font-bold text-[#c8f135] bg-[#c8f135]/10 hover:bg-[#c8f135]/20 border border-[#c8f135]/25 px-1 py-0.2 rounded transition-all cursor-pointer"
                  title="Pick from Gallery"
                >
                  Gal
                </button>
              )}
              {(motionSubjectPreview || motionSubjectImage) && (
                <button
                  type="button"
                  onClick={handleClearMotionSubject}
                  className="p-0.5 hover:bg-rose-500/20 text-rose-400 rounded transition-colors cursor-pointer"
                  title="Remove Subject Image"
                >
                  <Trash2 size={10} />
                </button>
              )}
            </div>
          </div>

          {(motionSubjectPreview || motionSubjectImage) ? (
            <div className="aspect-[4/3] w-full rounded-xl overflow-hidden bg-black/70 border border-[#c8f135]/40 relative group shadow-inner flex items-center justify-center">
              <img
                src={motionSubjectPreview || motionSubjectImage}
                alt="Subject Reference"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-black/75 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-all gap-1 backdrop-blur-[2px]">
                <button
                  type="button"
                  onClick={() => motionImageInputRef.current?.click()}
                  className="px-1.5 py-0.5 bg-white/20 hover:bg-white/30 text-white rounded text-[8.5px] font-bold uppercase tracking-wider cursor-pointer"
                >
                  Replace
                </button>
                <button
                  type="button"
                  onClick={handleClearMotionSubject}
                  className="px-1.5 py-0.5 bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 rounded text-[8.5px] font-bold uppercase tracking-wider cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => motionImageInputRef.current?.click()}
              className="aspect-[4/3] w-full rounded-xl border border-dashed border-white/15 hover:border-[#c8f135]/60 bg-white/[0.01] hover:bg-[#c8f135]/[0.04] transition-all flex flex-col items-center justify-center gap-0.5 text-zinc-500 hover:text-[#c8f135] p-1.5 cursor-pointer select-none group"
            >
              {isUploadingMotionImage ? (
                <Loader2 size={14} className="text-[#c8f135] animate-spin" />
              ) : (
                <Upload size={14} className="text-zinc-400 group-hover:text-[#c8f135] transition-colors" />
              )}
              <span className="text-[9px] font-black uppercase tracking-wider text-zinc-300 group-hover:text-white">Subject Img</span>
              <span className="text-[7px] text-zinc-500 font-mono">Max 10MB</span>
            </button>
          )}
        </div>

        {/* Right: Motion Driver Video */}
        <div className="space-y-1 flex flex-col min-w-0">
          <div className="flex items-center justify-between h-4">
            <label className="text-[9px] font-black uppercase tracking-wider text-zinc-300 flex items-center gap-1 truncate">
              <Film className="w-2.5 h-2.5 text-[#c8f135] shrink-0" />
              <span className="truncate">{motionEngine === 'easy' ? 'Driver Vid (10s)' : 'Driver Vid (3-30s)'}</span>
            </label>
            <div className="flex items-center gap-1 shrink-0">
              {gallery.some(i => i.type === 'video' || i.url?.includes('.mp4')) && (
                <button
                  type="button"
                  onClick={() => setGalleryPickerSlot({ type: 'motion_video' })}
                  className="text-[7.5px] font-bold text-[#c8f135] bg-[#c8f135]/10 hover:bg-[#c8f135]/20 border border-[#c8f135]/25 px-1 py-0.2 rounded transition-all cursor-pointer"
                  title="Pick from Gallery"
                >
                  Gal
                </button>
              )}
              {(motionRefVideoPreview || motionRefVideo) && (
                <button
                  type="button"
                  onClick={handleClearMotionVideo}
                  className="p-0.5 hover:bg-rose-500/20 text-rose-400 rounded transition-colors cursor-pointer"
                  title="Remove Motion Video"
                >
                  <Trash2 size={10} />
                </button>
              )}
            </div>
          </div>

          {(motionRefVideoPreview || motionRefVideo) ? (
            <div className="aspect-[4/3] w-full rounded-xl overflow-hidden bg-black/70 border border-[#c8f135]/40 relative group shadow-inner flex items-center justify-center">
              <video
                src={motionRefVideoPreview || motionRefVideo}
                className="w-full h-full object-cover"
                controls
                playsInline
              />
              <div className="absolute top-1 right-1 bg-black/85 backdrop-blur-md border border-[#c8f135]/30 px-1 py-0.2 rounded text-[7.5px] font-mono text-[#c8f135] font-bold z-10 pointer-events-none shadow-md">
                {motionRefVideoDuration ? `${motionRefVideoDuration}s` : 'Loaded'}
              </div>
              <div className="absolute inset-0 bg-black/75 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-all gap-1 backdrop-blur-[2px] pointer-events-none">
                <button
                  type="button"
                  onClick={() => motionVideoInputRef.current?.click()}
                  className="px-1.5 py-0.5 bg-white/20 hover:bg-white/30 text-white rounded text-[8.5px] font-bold uppercase tracking-wider cursor-pointer pointer-events-auto"
                >
                  Replace
                </button>
                <button
                  type="button"
                  onClick={handleClearMotionVideo}
                  className="px-1.5 py-0.5 bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 rounded text-[8.5px] font-bold uppercase tracking-wider cursor-pointer pointer-events-auto"
                >
                  Clear
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => motionVideoInputRef.current?.click()}
              className="aspect-[4/3] w-full rounded-xl border border-dashed border-white/15 hover:border-[#c8f135]/60 bg-white/[0.01] hover:bg-[#c8f135]/[0.04] transition-all flex flex-col items-center justify-center gap-0.5 text-zinc-500 hover:text-[#c8f135] p-1.5 cursor-pointer select-none group"
            >
              {isUploadingMotionVideo ? (
                <Loader2 size={14} className="text-[#c8f135] animate-spin" />
              ) : (
                <Upload size={14} className="text-zinc-400 group-hover:text-[#c8f135] transition-colors" />
              )}
              <span className="text-[9px] font-black uppercase tracking-wider text-zinc-300 group-hover:text-white">Driver Vid</span>
              <span className="text-[7px] text-zinc-500 font-mono">
                {motionEngine === 'easy' ? '10s MP4' : '3–30s MP4'}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Engine Info Spec Badge */}
      <div className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-white/[0.02] border border-white/[0.06] text-[8px] text-zinc-400 font-medium select-none">
        <div className="flex items-center gap-1.5 truncate">
          <span className={cn("w-1.5 h-1.5 rounded-full shrink-0", motionEngine === 'easy' ? "bg-[#c8f135]" : "bg-cyan-400")} />
          <span className="truncate">
            {motionEngine === 'easy'
              ? 'Motion Control Easy · 10s Performance Transfer (Fixed 10s Clip)'
              : 'Kling 3.0 Motion Control · High-Dynamic Motion Retargeting'}
          </span>
        </div>
        <span className={cn("font-mono shrink-0 pl-1 text-[7.5px] font-bold", motionEngine === 'easy' ? "text-[#c8f135]" : "text-cyan-400")}>
          {motionEngine === 'easy' ? '1 Img + 1 Vid (10s)' : '1 Img + 1 Vid (3-30s)'}
        </span>
      </div>

      {/* Preload Notice if Driver Video exceeds 10s in Motion Easy */}
      {motionEngine === 'easy' && motionRefVideoDuration > 10 && (
        <div className="px-2.5 py-1 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[8px] text-amber-300 flex items-center justify-between">
          <span>Notice: Video is {motionRefVideoDuration}s. First 10 seconds will be used for transfer.</span>
          <span className="font-mono font-bold">10s Max</span>
        </div>
      )}

      {/* Creative Text Prompt Guidance */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label className="text-[9.5px] font-black uppercase tracking-wider text-zinc-300 flex items-center gap-1.5">
            <Sparkles className="w-3 h-3 text-[#c8f135]" />
            <span>Additional Direction / Scene Notes (Optional)</span>
          </label>
          <span className="text-[8px] text-[#c8f135] font-mono">Face & Identity Locked</span>
        </div>

        {/* Quick Idea Directives */}
        <div className="flex flex-wrap gap-1">
          {[
            { label: 'Dance Floor', prompt: 'Perform the exact choreography smoothly under dynamic strobe lights on a sleek futuristic dance club floor.' },
            { label: 'Fashion Runway', prompt: 'Strut along a high-fashion luxury runway with volumetric spotlights and glamorous front-row audience.' },
            { label: 'Cyber City', prompt: 'Execute the exact motion with precision inside a rainy cyberpunk downtown street surrounded by holographic billboards.' },
            { label: 'Sunset Studio', prompt: 'Perform the movement bathed in golden hour studio rim lighting with subtle lens flares and film grain.' }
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

        {renderPromptStudio?.("Type any custom instructions. Face, body retargeting, and driver motion are preserved automatically.")}
      </div>

      {/* Kling-Specific Parameters */}
      {motionEngine === 'kling' && (
        <div className="space-y-2 p-2.5 rounded-2xl bg-black/40 border border-white/[0.08] backdrop-blur-xl">
          <span className="text-[9px] font-mono text-cyan-300 uppercase tracking-wider font-bold">
            Kling 3.0 Engine Controls
          </span>
          <div className="grid grid-cols-2 gap-2">
            <GlassSelect
              label="Orientation"
              value={characterOrientation}
              onChange={setCharacterOrientation}
              options={[
                { value: 'video', label: 'Match Video', desc: 'Orientation follows driving video' },
                { value: 'image', label: 'Match Image', desc: 'Orientation follows subject image' }
              ]}
              align="up"
            />
            <GlassSelect
              label="Background"
              value={backgroundSource}
              onChange={setBackgroundSource}
              options={[
                { value: 'input_video', label: 'Keep Video BG', desc: 'Keep background from video' },
                { value: 'generate', label: 'Generate New BG', desc: 'Synthesize background from prompt' }
              ]}
              align="up"
            />
          </div>
        </div>
      )}
    </div>
  );
}

