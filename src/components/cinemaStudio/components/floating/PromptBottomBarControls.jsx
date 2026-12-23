import React from 'react';
import { motion } from 'framer-motion';
import { Zap, Ratio, Tv, Clock, Eye, Sparkles, Loader2 } from 'lucide-react';
import { cn } from '../../../../lib/utils';
import { FILM_ASPECT_RATIOS, FILM_DURATIONS, isCinemaVideoEngine, isMuseVideoModel, MAGIC_VIDEO_MODEL, MUSE_ASPECT_RATIOS, MUSE_DURATIONS, MUSE_VIDEO_MODEL } from '../../../../config/cinemaVideoEngines';
import { isVivixVideoModel, VIVIX_AUTO_MODEL_ID, VIVIX_VIDEO_QUALITIES } from '../../../../config/vivixVideo';
import { CinemaEngineIcon } from '../CinemaEngineIcon';
import { UpwardDropdown } from '../UpwardDropdown';
import {
  ENGINES,
  IMAGE_ENGINES,
  ASPECT_OPTIONS,
  RESOLUTION_OPTIONS,
  DURATION_OPTIONS,
} from '../../cinemaConstants';

export default function PromptBottomBarControls({
  activeTab,
  activeEngine,
  setActiveEngine,
  aspectRatio,
  setAspectRatio,
  resolution,
  setResolution,
  duration,
  setDuration,
  generateAudio,
  setGenerateAudio,
  generateMusic = false,
  setGenerateMusic,
  onOpenPayloadModal,
  activePromptText,
  firstFramePreview,
  hasRefBoardMedia,
  handleGenerate,
  textareaRef,
  isBusy,
  canGenerate,
  requiredCredits,
  getRequiredCredits,
}) {
  const isFilm = activeTab === 'video' && isVivixVideoModel(activeEngine);
  const isMagic = activeTab === 'video' && activeEngine === MAGIC_VIDEO_MODEL;
  const isMuse = activeTab === 'video' && isMuseVideoModel(activeEngine);
  const isCinemaPrompt = isFilm || isMagic || isMuse;
  const videoEngines = [
    { id: MUSE_VIDEO_MODEL, label: 'Muse 2', icon: <CinemaEngineIcon engine={MUSE_VIDEO_MODEL} />, desc: 'Meta Muse Video 2 · 4–30s · 720p' },
    { id: MAGIC_VIDEO_MODEL, label: 'Magic', icon: <CinemaEngineIcon engine={MAGIC_VIDEO_MODEL} />, desc: 'Magic 2 · Text to video' },
    { id: VIVIX_AUTO_MODEL_ID, label: 'MAYA', icon: <CinemaEngineIcon engine={VIVIX_AUTO_MODEL_ID} />, desc: 'MAYA · Text to video up to 2K' },
    ...ENGINES,
  ];
  const engines = activeTab === 'image' ? IMAGE_ENGINES : videoEngines;
  const selectedEngine = engines.find(item => item.id === activeEngine) || (isFilm ? videoEngines[2] : null);
  const aspectOptions = isMuse ? MUSE_ASPECT_RATIOS.map(value => ({ value, label: value }))
    : isFilm ? FILM_ASPECT_RATIOS.map(value => ({ value, label: value })) : ASPECT_OPTIONS;
  const resolutionOptions = isMuse ? [{ value: '720p', label: '720p', desc: 'Native Muse 2 HD' }]
    : isFilm ? VIVIX_VIDEO_QUALITIES.map(({ resolution: value, label }) => ({ value, label: value, desc: label }))
    : isMagic ? RESOLUTION_OPTIONS.filter(option => ['720p', '1080p'].includes(option.value)) : RESOLUTION_OPTIONS;
  const normalizedResolution = isMuse ? '720p' : isMagic && resolution !== '1080p' ? '720p' : resolution;
  const durationOptions = isMuse ? MUSE_DURATIONS.map(value => ({ value, label: `${value} Seconds` }))
    : isFilm ? FILM_DURATIONS.map(value => ({ value, label: `${value} Seconds` }))
    : isMagic && normalizedResolution === '1080p' ? [...DURATION_OPTIONS, { value: 20, label: '20 Seconds' }, { value: 30, label: '30 Seconds' }]
    : DURATION_OPTIONS;
  const normalizedDuration = isMuse ? Math.max(4, Math.min(30, Number(duration) || 10))
    : isMagic ? Math.max(4, Math.min(normalizedResolution === '1080p' ? 30 : 15, Number(duration) || 5)) : duration;
  return (
    <div className="flex items-center justify-between gap-2 border-t border-white/5 pt-2 mt-0.5 w-full font-['Poppins',sans-serif]">
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar select-none flex-1 py-0.5" style={{ scrollbarWidth: 'none' }}>
        {/* Engine Dropdown */}
        <UpwardDropdown
          icon={isCinemaVideoEngine(activeEngine) && activeTab === 'video' ? selectedEngine?.icon : <Zap size={9} />}
          label={selectedEngine?.label || 'Engine'}
          ariaLabel="Quick prompt engine"
          badge={`${getRequiredCredits(activeEngine) || '—'} ⚡`}
          accentColor="fuchsia"
        >
          {(close) => (
            <div className="space-y-0.5">
              {engines.map((eng, i) => (
                <motion.button
                  key={eng.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.03, type: 'spring', stiffness: 400, damping: 25 }}
                  onClick={() => { setActiveEngine(eng.id); close(); }}
                  className={cn(
                    "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all cursor-pointer",
                    activeEngine === eng.id
                      ? "bg-fuchsia-500/10 border border-fuchsia-500/25"
                      : "border border-transparent hover:bg-white/[0.04] hover:border-white/5"
                  )}
                >
                  <div className={cn(
                    "w-6 h-6 rounded-lg flex items-center justify-center text-[9px] font-black shrink-0 transition-all",
                    activeEngine === eng.id ? "bg-fuchsia-500/20 text-fuchsia-400" : "bg-white/5 text-gray-600"
                  )}>
                    {eng.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={cn(
                      "text-[10px] font-black uppercase tracking-wider truncate",
                      activeEngine === eng.id ? "text-fuchsia-400" : "text-white/70"
                    )}>
                      {eng.label}
                    </p>
                    <p className="text-[7.5px] text-gray-600 font-medium truncate">{eng.desc}</p>
                  </div>
                  <span className={cn(
                    "text-[7px] font-black px-1.5 py-0.5 rounded-md border",
                    activeEngine === eng.id
                      ? "bg-fuchsia-500/10 border-fuchsia-500/20 text-fuchsia-400"
                      : "bg-white/5 border-white/5 text-gray-600"
                  )}>
                    {getRequiredCredits(eng.id) || '—'} ⚡
                  </span>
                </motion.button>
              ))}
            </div>
          )}
        </UpwardDropdown>

        {/* Aspect Ratio */}
          <UpwardDropdown icon={<Ratio size={9} />} label={aspectRatio} ariaLabel="Quick prompt aspect ratio" accentColor="lime">
          {(close) => (
            <div className="space-y-0.5">
              {aspectOptions.map((opt) => (
                <motion.button
                  key={opt.value}
                  onClick={() => { setAspectRatio(opt.value); close(); }}
                  className={cn(
                    "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all cursor-pointer",
                    aspectRatio === opt.value
                      ? "bg-[#D5FF40]/10 border border-[#D5FF40]/25"
                      : "border border-transparent hover:bg-white/[0.04]"
                  )}
                >
                  <div className="flex-1">
                    <p className={cn("text-[10px] font-black uppercase tracking-wider", aspectRatio === opt.value ? "text-[#D5FF40]" : "text-white/70")}>{opt.label}</p>
                    <p className="text-[7.5px] text-gray-600">{opt.desc}</p>
                  </div>
                </motion.button>
              ))}
            </div>
          )}
        </UpwardDropdown>

        {/* Resolution */}
        <UpwardDropdown icon={<Tv size={9} />} label={normalizedResolution} ariaLabel="Quick prompt resolution" accentColor="lime">
          {(close) => (
            <div className="space-y-0.5 w-48">
              {resolutionOptions.map((opt) => (
                <motion.button
                  key={opt.value}
                  onClick={() => {
                    setResolution(opt.value);
                    if (isMagic && opt.value === '720p' && duration > 15) setDuration(15);
                    close();
                  }}
                  className={cn(
                    "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all cursor-pointer",
                    normalizedResolution === opt.value
                      ? "bg-[#D5FF40]/10 border border-[#D5FF40]/25"
                      : "border border-transparent hover:bg-white/[0.04]"
                  )}
                >
                  <div className="flex-1">
                    <p className={cn("text-[10px] font-black uppercase tracking-wider", normalizedResolution === opt.value ? "text-[#D5FF40]" : "text-white/70")}>{opt.label}</p>
                    <p className="text-[7.5px] text-gray-600">{opt.desc}</p>
                  </div>
                </motion.button>
              ))}
            </div>
          )}
        </UpwardDropdown>

        {/* Duration (video only) */}
        {activeTab === 'video' && (
          <UpwardDropdown icon={<Clock size={9} />} label={`${normalizedDuration}s`} ariaLabel="Quick prompt duration" accentColor="cyan">
            {(close) => (
              <div className="space-y-0.5">
                {durationOptions.map((opt) => (
                  <motion.button
                    key={opt.value}
                    onClick={() => { setDuration(opt.value); close(); }}
                    className={cn(
                      "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all cursor-pointer",
                      duration === opt.value ? "bg-cyan-500/10 border border-cyan-500/25" : "border border-transparent hover:bg-white/[0.04]"
                    )}
                  >
                    <div className="flex-1">
                      <p className={cn("text-[10px] font-black uppercase tracking-wider", duration === opt.value ? "text-cyan-400" : "text-white/70")}>{opt.label}</p>
                      <p className="text-[7.5px] text-gray-600">{opt.desc}</p>
                    </div>
                  </motion.button>
                ))}
              </div>
            )}
          </UpwardDropdown>
        )}

        {/* Audio SFX & Music Toggles */}
        {activeTab === 'video' && !isFilm && (
          <button
            type="button"
            onClick={() => setGenerateAudio(!generateAudio)}
            title={
              generateAudio
                ? (generateMusic ? 'Sound Effects ON' : 'Sound Effects ON — SFX-only focus (no music)')
                : (generateMusic ? 'Sound Effects OFF (Music only)' : 'Audio Muted')
            }
            className={cn(
              "flex items-center gap-1.5 px-2 py-1 rounded-lg text-[7px] font-black uppercase tracking-wider border transition-all shrink-0 cursor-pointer",
              generateAudio ? "bg-[#D5FF40]/20 border-[#D5FF40]/40 text-[#D5FF40]" : "bg-black/60 border-white/15 text-neutral-300 hover:text-white"
            )}
          >
            <span className="text-[9.5px] whitespace-nowrap">{generateAudio ? '🔊 SFX' : '🔇 SFX'}</span>
            <span className={cn("size-1.5 rounded-full shrink-0", generateAudio ? "bg-[#D5FF40]" : "bg-neutral-600")} />
          </button>
        )}
        {activeTab === 'video' && setGenerateMusic && (
          <button
            type="button"
            onClick={() => setGenerateMusic(!generateMusic)}
            title={
              generateMusic
                ? 'Music ON — allow background music in generated video'
                : 'Music OFF — tap to enable background music'
            }
            className={cn(
              "flex items-center gap-1.5 px-2 py-1 rounded-lg text-[7px] font-black uppercase tracking-wider border transition-all shrink-0 cursor-pointer",
              generateMusic ? "bg-violet-500/20 border-violet-400/50 text-violet-200" : "bg-black/60 border-white/15 text-neutral-300 hover:text-white"
            )}
          >
            <span className="text-[9.5px] whitespace-nowrap">🎵 Music</span>
            <span className={cn("size-1.5 rounded-full shrink-0", generateMusic ? "bg-violet-400" : "bg-neutral-600")} />
          </button>
        )}
      </div>

      {/* Preview Payload Button */}
      <motion.button
        type="button"
        onClick={onOpenPayloadModal}
        disabled={!(activePromptText.trim() || firstFramePreview || hasRefBoardMedia)}
        whileHover={(activePromptText.trim() || firstFramePreview || hasRefBoardMedia) ? { scale: 1.05 } : {}}
        whileTap={(activePromptText.trim() || firstFramePreview || hasRefBoardMedia) ? { scale: 0.95 } : {}}
        className={cn(
          "w-9 h-9 rounded-xl flex items-center justify-center border transition-all shrink-0",
          (activePromptText.trim() || firstFramePreview || hasRefBoardMedia)
            ? "border-white/10 text-white/60 hover:text-white cursor-pointer bg-white/[0.02]"
            : "border-white/5 text-white/10 cursor-not-allowed bg-transparent"
        )}
        title="Preview exact API Payload & Compiled Prompt"
      >
        <Eye size={13} />
      </motion.button>

      {/* Generate Button */}
      <motion.button data-zl-action="generate"
        type="button"
        onClick={() => handleGenerate(textareaRef?.current?.value?.trim())}
        disabled={isBusy || (isCinemaPrompt && !canGenerate)}
        whileHover={canGenerate ? { scale: 1.02, backgroundColor: '#c2ed33' } : {}}
        whileTap={canGenerate ? { scale: 0.97 } : {}}
        className={cn(
          "px-4 py-2.5 rounded-xl flex items-center justify-center gap-1.5 transition-all shrink-0 text-[10px] font-black uppercase tracking-widest shadow-lg",
          canGenerate
            ? "bg-[#D5FF40] text-black cursor-pointer font-bold"
            : "bg-zinc-900 border border-white/5 text-white/15 cursor-not-allowed"
        )}
      >
        {isBusy ? (
          <div className="flex items-center gap-1.5">
            <Loader2 size={11} className="animate-spin" />
            <span>Generating...</span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5">
            <Sparkles size={11} className="fill-current" />
            <span>Generate</span>
            <span className="opacity-40">|</span>
            <span className="font-mono text-[9px]">{requiredCredits > 0 ? requiredCredits : '—'}⚡</span>
          </div>
        )}
      </motion.button>
    </div>
  );
}

