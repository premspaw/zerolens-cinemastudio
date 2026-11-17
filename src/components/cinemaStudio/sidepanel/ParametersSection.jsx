import React from 'react';
import { Sparkles, Volume2, VolumeX, Cpu } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { GlassSelect } from './SidePanelControls';

export function ParametersSection({
  panelTab,
  transitionSubTab,
  aspectRatio,
  setAspectRatio,
  aspectOptions,
  duration,
  setDuration,
  resolution,
  setResolution,
  resolutionOptions,
  generateAudio,
  setGenerateAudio,
  activeEngine,
  setActiveEngine,
  transitionModelOptions,
  transitionMiniDurationOptions,
  transition25DurationOptions,
  isAdmin,
  seedanceProvider,
  setSeedanceProvider,
  seedanceProviderOptions,
  seedance25ModelOptions,
  seedance25DurationOptions,
  seedanceSubModel,
  setSeedanceSubModel,
  seedanceModelOptions,
  seedanceDurationOptions,
  motionRefVideoDuration,
  motionMode,
  setMotionMode,
  multiRefEngine,
  setMultiRefEngine,
  multiRefEngineOptions,
  vortexDurationOptions,
  durationOptions
}) {
  return (
    <div className="space-y-3 pt-2.5 border-t border-white/[0.08]">
      {panelTab === 'transition' && transitionSubTab === 'omni-keyframe' ? (
        /* Omni Flash 1.2 Keyframe Parameters (Aspect Ratio, Duration up to 15s, Resolution, Audio) */
        <div className="space-y-3">
          <div className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-cyan-500/10 border border-cyan-400/25">
            <span className="text-[10px] font-black uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
              <Sparkles className="size-3 text-cyan-300" />
              Engine: Omni Flash 1.2
            </span>
            <span className="text-[9px] font-mono text-cyan-200/80">9⚡/s HD · Up to 15s</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <GlassSelect
              label="Aspect Ratio"
              value={aspectRatio || '16:9'}
              onChange={setAspectRatio}
              options={aspectOptions}
              align="up"
            />
            <GlassSelect
              label="Clip Duration"
              value={duration}
              onChange={(val) => setDuration(Number(val))}
              options={durationOptions}
              align="up"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <GlassSelect
              label="Resolution"
              value={resolution || '720p'}
              onChange={setResolution}
              options={resolutionOptions}
              align="up"
            />
            <div className="space-y-1.5 w-full">
              <div className="flex items-center justify-between">
                <label className="text-[9.5px] font-black uppercase tracking-[0.16em] text-zinc-400 flex items-center gap-1">
                  <Volume2 className="size-3 text-neutral-400" />
                  <span>Sound Effects (SFX)</span>
                </label>
                <span className="text-[8.5px] font-mono text-zinc-500">Native Audio</span>
              </div>
              <button
                type="button"
                onClick={() => setGenerateAudio(!generateAudio)}
                className={cn(
                  "w-full h-[38px] px-2.5 rounded-xl border text-xs font-bold flex items-center justify-between transition-all cursor-pointer select-none",
                  generateAudio
                    ? "bg-[#c8f135]/15 border-[#c8f135]/50 text-[#c8f135] shadow-[0_0_15px_rgba(200,241,53,0.15)] font-extrabold"
                    : "bg-black/40 border-white/[0.08] text-zinc-400 hover:text-white hover:border-white/20"
                )}
              >
                <div className="flex items-center gap-1.5 truncate">
                  {generateAudio ? <Volume2 size={13} className="text-[#c8f135] shrink-0" /> : <VolumeX size={13} className="text-zinc-500 shrink-0" />}
                  <span className="text-[10.5px] font-bold truncate">{generateAudio ? 'SFX ON' : 'Muted'}</span>
                </div>
                <span className={cn("text-[8.5px] font-mono font-bold px-1 py-0.2 rounded border shrink-0", generateAudio ? "bg-[#c8f135]/20 text-[#c8f135] border-[#c8f135]/30" : "bg-white/[0.04] text-zinc-500 border-white/[0.06]")}>
                  {generateAudio ? 'SFX ON' : 'OFF'}
                </span>
              </button>
            </div>
          </div>
        </div>
      ) : panelTab === 'transition' ? (
        /* Dedicated Parameters for Transition (Seedance 2.5 & Seedance Mini) */
        <div className="space-y-3">
          {/* Model + Resolution Side by Side */}
          <div className="grid grid-cols-2 gap-2">
            <GlassSelect
              label="Engine"
              icon={Sparkles}
              value={activeEngine === 'seedance-mini' ? 'seedance-mini' : 'seedance-2.5'}
              onChange={(val) => {
                setActiveEngine(val);
                if (val === 'seedance-mini') {
                  if (duration > 15) setDuration(15);
                  if (resolution === '1080p' || resolution === '4k') setResolution('720p');
                } else {
                  if (resolution === '4k') setResolution('1080p');
                }
              }}
              options={transitionModelOptions}
              align="up"
            />

            <GlassSelect
              label="Resolution"
              value={resolution === '4k' ? '1080p' : (activeEngine === 'seedance-mini' && resolution === '1080p') ? '720p' : (resolution || '720p')}
              onChange={setResolution}
              options={resolutionOptions}
              align="up"
            />
          </div>

          {/* Aspect Ratio + Clip Duration Side by Side */}
          <div className="grid grid-cols-2 gap-2">
            <GlassSelect
              label="Aspect Ratio"
              value={aspectRatio}
              onChange={setAspectRatio}
              options={aspectOptions}
              align="up"
            />

            <GlassSelect
              label="Clip Duration"
              value={activeEngine === 'seedance-mini' && duration > 15 ? 15 : duration}
              onChange={(val) => setDuration(Number(val))}
              options={activeEngine === 'seedance-mini' ? transitionMiniDurationOptions : transition25DurationOptions}
              align="up"
            />
          </div>

          {/* Audio Toggle */}
          <div className="space-y-1.5 w-full">
            <div className="flex items-center justify-between">
              <label className="text-[9.5px] font-black uppercase tracking-[0.16em] text-zinc-400 flex items-center gap-1">
                <Volume2 className="size-3 text-neutral-400" />
                <span>Sound Effects (SFX)</span>
              </label>
              <span className="text-[8.5px] font-mono text-zinc-500">Native Audio</span>
            </div>
            <button
              type="button"
              onClick={() => setGenerateAudio(!generateAudio)}
              className={cn(
                "w-full h-[38px] px-2.5 rounded-xl border text-xs font-bold flex items-center justify-between transition-all cursor-pointer select-none",
                generateAudio
                  ? "bg-[#c8f135]/15 border-[#c8f135]/50 text-[#c8f135] shadow-[0_0_15px_rgba(200,241,53,0.15)] font-extrabold"
                  : "bg-black/40 border-white/[0.08] text-zinc-400 hover:text-white hover:border-white/20"
              )}
            >
              <div className="flex items-center gap-1.5 truncate">
                {generateAudio ? (
                  <Volume2 size={13} className="text-[#c8f135] shrink-0" />
                ) : (
                  <VolumeX size={13} className="text-zinc-500 shrink-0" />
                )}
                <span className="text-[10.5px] font-bold truncate">{generateAudio ? 'SFX ON' : 'Muted'}</span>
              </div>
              <span className={cn(
                "text-[8.5px] font-mono font-bold px-1 py-0.2 rounded border shrink-0",
                generateAudio
                  ? "bg-[#c8f135]/20 text-[#c8f135] border-[#c8f135]/30"
                  : "bg-white/[0.04] text-zinc-500 border-white/[0.06]"
              )}>
                {generateAudio ? 'SFX ON' : 'OFF'}
              </span>
            </button>
          </div>

          {/* Admin Only: Seedance 2.5 Provider Switcher */}
          {isAdmin && activeEngine === 'seedance-2.5' && (
            <div className="p-2.5 rounded-xl border border-cyan-500/30 bg-cyan-500/5 space-y-1.5 mt-1">
              <div className="flex items-center justify-between">
                <label className="text-[9px] font-black uppercase tracking-[0.16em] text-cyan-400 flex items-center gap-1.5">
                  <Sparkles className="size-3 text-cyan-400" />
                  <span>Seedance 2.5 Provider</span>
                </label>
                <span className="text-[8px] font-mono font-bold text-cyan-300 bg-cyan-400/10 px-1.5 py-0.5 rounded border border-cyan-400/20">
                  Admin Only
                </span>
              </div>
              <GlassSelect
                value={seedanceProvider}
                onChange={setSeedanceProvider}
                options={seedanceProviderOptions}
                align="up"
              />
            </div>
          )}
        </div>
      ) : panelTab === 'seedance-2.5' ? (
        /* Dedicated Bottom Controls for Seedance 2.5 */
        <div className="space-y-3">
          {/* Model + Resolution Side by Side */}
          <div className="grid grid-cols-2 gap-2">
            <GlassSelect
              label="Model"
              icon={Sparkles}
              value="seedance-2.5"
              onChange={() => {}}
              options={seedance25ModelOptions}
              align="up"
            />

            <GlassSelect
              label="Resolution"
              value={resolution === '4k' ? '1080p' : resolution}
              onChange={setResolution}
              options={resolutionOptions}
              align="up"
            />
          </div>

          {/* Aspect Ratio + Clip Duration Side by Side */}
          <div className="grid grid-cols-2 gap-2">
            <GlassSelect
              label="Aspect Ratio"
              value={aspectRatio}
              onChange={setAspectRatio}
              options={aspectOptions}
              align="up"
            />

            <GlassSelect
              label="Clip Duration"
              value={duration < 10 ? 10 : duration}
              onChange={(val) => setDuration(Number(val))}
              options={seedance25DurationOptions}
              align="up"
            />
          </div>

          {/* Admin Only: Seedance 2.5 Provider Switcher */}
          {isAdmin && (
            <div className="p-2.5 rounded-xl border border-cyan-500/30 bg-cyan-500/5 space-y-1.5 mt-1">
              <div className="flex items-center justify-between">
                <label className="text-[9px] font-black uppercase tracking-[0.16em] text-cyan-400 flex items-center gap-1.5">
                  <Sparkles className="size-3 text-cyan-400" />
                  <span>Seedance 2.5 Provider</span>
                </label>
                <span className="text-[8px] font-mono font-bold text-cyan-300 bg-cyan-400/10 px-1.5 py-0.5 rounded border border-cyan-400/20">
                  Admin Only
                </span>
              </div>
              <GlassSelect
                value={seedanceProvider}
                onChange={setSeedanceProvider}
                options={seedanceProviderOptions}
                align="up"
              />
            </div>
          )}
        </div>
      ) : panelTab === 'seedance' ? (
        /* Dedicated Bottom Controls for Seedance (Model Selector + Ratio / Duration / Resolution) */
        <div className="space-y-3">
          {/* Model + Resolution Side by Side */}
          <div className="grid grid-cols-2 gap-2">
            <GlassSelect
              label="Model"
              icon={Sparkles}
              value={(activeEngine === 'seedace' || activeEngine === 'seedance-mini') ? activeEngine : (seedanceSubModel || 'seedance-fast')}
              onChange={(val) => {
                setSeedanceSubModel(val);
                setActiveEngine(val);
                if (val !== 'seedace' && (resolution === '1080p' || resolution === '4k')) {
                  setResolution('720p');
                }
              }}
              options={seedanceModelOptions}
              align="up"
            />

            <GlassSelect
              label="Resolution"
              value={resolution}
              onChange={setResolution}
              options={resolutionOptions}
              align="up"
            />
          </div>

          {/* Aspect Ratio + Clip Duration Side by Side */}
          <div className="grid grid-cols-2 gap-2">
            <GlassSelect
              label="Aspect Ratio"
              value={aspectRatio}
              onChange={setAspectRatio}
              options={aspectOptions}
              align="up"
            />

            <GlassSelect
              label="Clip Duration"
              value={duration}
              onChange={(val) => setDuration(Number(val))}
              options={seedanceDurationOptions}
              align="up"
            />
          </div>
        </div>
      ) : panelTab === 'remix' ? (
        /* Dedicated Parameters for Omni 1.1 Video Edit (Resolution + Aspect Ratio + Duration + SFX) */
        <div className="space-y-3">
          {/* Resolution + Aspect Ratio */}
          <div className="grid grid-cols-2 gap-2">
            <GlassSelect
              label="Resolution"
              value={resolution === '4k' ? '1080p' : (resolution || '720p')}
              onChange={setResolution}
              options={resolutionOptions}
              align="up"
            />

            <GlassSelect
              label="Aspect Ratio"
              value={aspectRatio}
              onChange={setAspectRatio}
              options={aspectOptions}
              align="up"
            />
          </div>

          {/* Duration Synced from Video */}
          <div className="flex flex-col justify-center px-2.5 py-1.5 rounded-xl bg-white/[0.03] border border-white/[0.08]">
            <span className="text-[8.5px] font-black uppercase tracking-wider text-zinc-400">Duration</span>
            <span className="text-[9.5px] font-mono tabular-nums text-[#c8f135] font-semibold mt-0.5 truncate">
              {motionRefVideoDuration ? `${motionRefVideoDuration}s (from video)` : '4s to 10s (Auto-synced)'}
            </span>
          </div>

          {/* Sound Effects Toggle (Omni 1.1) */}
          <div className="space-y-1.5 w-full">
            <div className="flex items-center justify-between">
              <label className="text-[9.5px] font-black uppercase tracking-[0.16em] text-zinc-400 flex items-center gap-1">
                <Volume2 className="size-3 text-neutral-400" />
                <span>Sound Effects (SFX)</span>
              </label>
              <span className="text-[8.5px] font-mono text-zinc-500">Native Audio</span>
            </div>
            <button
              type="button"
              onClick={() => setGenerateAudio(!generateAudio)}
              className={cn(
                "w-full h-[38px] px-2.5 rounded-xl border text-xs font-bold flex items-center justify-between transition-all cursor-pointer select-none",
                generateAudio
                  ? "bg-[#c8f135]/15 border-[#c8f135]/50 text-[#c8f135] shadow-[0_0_15px_rgba(200,241,53,0.15)] font-extrabold"
                  : "bg-black/40 border-white/[0.08] text-zinc-400 hover:text-white hover:border-white/20"
              )}
              title={generateAudio ? "Sound Effects ON (Realistic audio generated with video edit)" : "Audio Muted"}
            >
              <div className="flex items-center gap-1.5 truncate">
                {generateAudio ? (
                  <Volume2 size={13} className="text-[#c8f135] shrink-0" />
                ) : (
                  <VolumeX size={13} className="text-zinc-500 shrink-0" />
                )}
                <span className="text-[10.5px] font-bold truncate">{generateAudio ? 'SFX ON' : 'Muted'}</span>
              </div>
              <span className={cn(
                "text-[8.5px] font-mono font-bold px-1 py-0.2 rounded border shrink-0",
                generateAudio
                  ? "bg-[#c8f135]/20 text-[#c8f135] border-[#c8f135]/30"
                  : "bg-white/[0.04] text-zinc-500 border-white/[0.06]"
              )}>
                {generateAudio ? 'SFX ON' : 'OFF'}
              </span>
            </button>
          </div>
        </div>
      ) : panelTab === 'motion' ? (
        /* Motion Control Easy Parameters: Quality Mode, Aspect Ratio, Fixed 10s Duration, SFX */
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <GlassSelect
              label="Quality Mode"
              value={resolution === '1080p' || motionMode === '1080p' || motionMode === 'pro' ? '1080p' : '720p'}
              onChange={(val) => {
                setResolution(val);
                setMotionMode(val);
              }}
              options={[
                { value: '720p', label: '720p Standard HD', desc: 'Crisp High-Definition (720p)' },
                { value: '1080p', label: '1080p Pro Full HD', desc: 'High-def cinematic master (1080p)' }
              ]}
              align="up"
            />

            <GlassSelect
              label="Aspect Ratio"
              value={aspectRatio || '16:9'}
              onChange={setAspectRatio}
              options={[
                { value: '16:9', label: '16:9 Landscape', desc: '1920×1080 Widescreen' },
                { value: '9:16', label: '9:16 Vertical', desc: '1080×1920 Reels/Shorts' },
                { value: '1:1', label: '1:1 Square', desc: '1080×1080 Feed Post' }
              ]}
              align="up"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="flex flex-col justify-center px-2.5 py-1.5 rounded-xl bg-white/[0.03] border border-white/[0.08]">
              <span className="text-[8.5px] font-black uppercase tracking-wider text-zinc-400">Duration</span>
              <span className="text-[9.5px] font-mono text-[#c8f135] font-bold mt-0.5">
                10 Seconds (Fixed)
              </span>
            </div>

            <button
              type="button"
              onClick={() => setGenerateAudio(!generateAudio)}
              className={cn(
                "h-[38px] px-2.5 rounded-xl border text-xs font-bold flex items-center justify-between transition-all cursor-pointer select-none",
                generateAudio
                  ? "bg-[#c8f135]/15 border-[#c8f135]/50 text-[#c8f135] shadow-[0_0_15px_rgba(200,241,53,0.15)] font-extrabold"
                  : "bg-black/40 border-white/[0.08] text-zinc-400 hover:text-white hover:border-white/20"
              )}
              title={generateAudio ? "Sound Effects ON (Realistic audio generated with motion transfer)" : "Audio Muted"}
            >
              <div className="flex items-center gap-1.5 truncate">
                {generateAudio ? (
                  <Volume2 size={13} className="text-[#c8f135] shrink-0" />
                ) : (
                  <VolumeX size={13} className="text-zinc-500 shrink-0" />
                )}
                <span className="text-[10px] font-bold truncate">{generateAudio ? 'SFX ON' : 'Muted'}</span>
              </div>
              <span className={cn(
                "text-[8px] font-mono font-bold px-1 py-0.2 rounded border shrink-0",
                generateAudio
                  ? "bg-[#c8f135]/20 text-[#c8f135] border-[#c8f135]/30"
                  : "bg-white/[0.04] text-zinc-500 border-white/[0.06]"
              )}>
                {generateAudio ? 'SFX' : 'OFF'}
              </span>
            </button>
          </div>
        </div>
      ) : (
        /* Standard 4 Controls for Veo / Omni */
        <>
          {/* Engine Dropdown for Flash Pro (Wan 3.0) and Omni Flash 1.2 (Vertex) */}
          {(panelTab === 'omni' || panelTab === 'omni-multi') && (
            <div className="w-full">
              <GlassSelect
                label="Engine Model"
                icon={Cpu}
                value={multiRefEngine}
                onChange={(val) => {
                  setMultiRefEngine(val);
                  setActiveEngine(val);
                  if (val === 'vortex-3.0') {
                    if (duration > 30) setDuration(30);
                    if (resolution === '4k' || resolution === '360p') setResolution('720p');
                  } else {
                    if (duration > 15) setDuration(15);
                  }
                }}
                options={multiRefEngineOptions}
                align="up"
              />
            </div>
          )}

          {/* Aspect Ratio + Clip Duration */}
          <div className="grid grid-cols-2 gap-2">
            <GlassSelect
              label="Aspect Ratio"
              value={aspectRatio}
              onChange={setAspectRatio}
              options={aspectOptions}
              align="up"
            />

            <GlassSelect
              label="Clip Duration"
              value={duration}
              onChange={(val) => setDuration(Number(val))}
              options={multiRefEngine === 'vortex-3.0' ? vortexDurationOptions : durationOptions}
              align="up"
            />
          </div>

          {/* Resolution & Audio Track Controls */}
          <div className="grid grid-cols-2 gap-2">
            <GlassSelect
              label="Resolution"
              value={resolution}
              onChange={setResolution}
              options={resolutionOptions}
              align="up"
            />

            <div className="space-y-1.5 w-full">
              <div className="flex items-center justify-between">
                <label className="text-[9.5px] font-black uppercase tracking-[0.16em] text-zinc-400 flex items-center gap-1">
                  <Volume2 className="size-3 text-neutral-400" />
                  <span>Sound Effects (SFX)</span>
                </label>
                <span className="text-[8.5px] font-mono text-zinc-500">SFX Only</span>
              </div>
              <button
                type="button"
                onClick={() => setGenerateAudio(!generateAudio)}
                className={cn(
                  "w-full h-[38px] px-2.5 rounded-xl border text-xs font-bold flex items-center justify-between transition-all cursor-pointer select-none",
                  generateAudio
                    ? "bg-[#c8f135]/15 border-[#c8f135]/50 text-[#c8f135] shadow-[0_0_15px_rgba(200,241,53,0.15)] font-extrabold"
                    : "bg-black/40 border-white/[0.08] text-zinc-400 hover:text-white hover:border-white/20"
                )}
                title={generateAudio ? "Sound Effects ON (Realistic ambient foley & SFX. Music is strictly excluded.)" : "Audio Muted (No audio or music track)"}
              >
                <div className="flex items-center gap-1.5 truncate">
                  {generateAudio ? (
                    <Volume2 size={13} className="text-[#c8f135] shrink-0" />
                  ) : (
                    <VolumeX size={13} className="text-zinc-500 shrink-0" />
                  )}
                  <span className="text-[10.5px] font-bold truncate">{generateAudio ? 'SFX ON' : 'Muted'}</span>
                </div>
                <span className={cn(
                  "text-[8.5px] font-mono font-bold px-1 py-0.2 rounded border shrink-0",
                  generateAudio
                    ? "bg-[#c8f135]/20 text-[#c8f135] border-[#c8f135]/30"
                    : "bg-white/[0.04] text-zinc-500 border-white/[0.06]"
                )}>
                  {generateAudio ? 'SFX ONLY' : 'OFF'}
                </span>
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

