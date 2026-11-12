import React from 'react';
import { motion } from 'framer-motion';
import { Zap, Ratio, Tv, Clock, Eye, Sparkles, Loader2 } from 'lucide-react';
import { cn } from '../../../../lib/utils';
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
  return (
    <div className="flex items-center justify-between gap-2 border-t border-white/5 pt-2 mt-0.5 w-full font-['Poppins',sans-serif]">
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar select-none flex-1 py-0.5" style={{ scrollbarWidth: 'none' }}>
        {/* Engine Dropdown */}
        <UpwardDropdown
          icon={<Zap size={9} />}
          label={(activeTab === 'image' ? IMAGE_ENGINES : ENGINES).find(e => e.id === activeEngine)?.label || 'Engine'}
          badge={`${getRequiredCredits(activeEngine)} ⚡`}
          accentColor="fuchsia"
        >
          {(close) => (
            <div className="space-y-0.5">
              {(activeTab === 'image' ? IMAGE_ENGINES : ENGINES).map((eng, i) => (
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
                    {getRequiredCredits(eng.id)} ⚡
                  </span>
                </motion.button>
              ))}
            </div>
          )}
        </UpwardDropdown>

        {/* Aspect Ratio */}
        <UpwardDropdown icon={<Ratio size={9} />} label={aspectRatio} accentColor="lime">
          {(close) => (
            <div className="space-y-0.5">
              {ASPECT_OPTIONS.map((opt) => (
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
        <UpwardDropdown icon={<Tv size={9} />} label={resolution} accentColor="lime">
          {(close) => (
            <div className="space-y-0.5 w-48">
              {RESOLUTION_OPTIONS.map((opt) => (
                <motion.button
                  key={opt.value}
                  onClick={() => { setResolution(opt.value); close(); }}
                  className={cn(
                    "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all cursor-pointer",
                    resolution === opt.value
                      ? "bg-[#D5FF40]/10 border border-[#D5FF40]/25"
                      : "border border-transparent hover:bg-white/[0.04]"
                  )}
                >
                  <div className="flex-1">
                    <p className={cn("text-[10px] font-black uppercase tracking-wider", resolution === opt.value ? "text-[#D5FF40]" : "text-white/70")}>{opt.label}</p>
                    <p className="text-[7.5px] text-gray-600">{opt.desc}</p>
                  </div>
                </motion.button>
              ))}
            </div>
          )}
        </UpwardDropdown>

        {/* Duration (video only) */}
        {activeTab === 'video' && (
          <UpwardDropdown icon={<Clock size={9} />} label={`${duration}s`} accentColor="cyan">
            {(close) => (
              <div className="space-y-0.5">
                {DURATION_OPTIONS.map((opt) => (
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

        {/* Audio SFX Toggle */}
        {activeTab === 'video' && (
          <button
            type="button"
            onClick={() => setGenerateAudio(!generateAudio)}
            className={cn(
              "flex items-center gap-1 px-2 py-1 rounded-lg text-[7px] font-black uppercase tracking-widest border transition-all shrink-0 cursor-pointer",
              generateAudio ? "bg-[#D5FF40]/20 border-[#D5FF40]/40 text-[#D5FF40]" : "bg-black/60 border-white/10 text-gray-500 hover:text-white"
            )}
          >
            <span className="text-[10px]">{generateAudio ? '🔊 SFX' : '🔇 Muted'}</span>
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
      <motion.button
        type="button"
        onClick={() => handleGenerate(textareaRef?.current?.value?.trim())}
        disabled={isBusy}
        whileHover={canGenerate ? { scale: 1.02, backgroundColor: '#c2ed33' } : {}}
        whileTap={canGenerate ? { scale: 0.97 } : {}}
        className={cn(
          "px-4 py-2.5 rounded-xl flex items-center justify-center gap-1.5 transition-all shrink-0 text-[10px] font-black uppercase tracking-widest shadow-lg",
          canGenerate
            ? "bg-[#D5FF40] text-black cursor-pointer generate-btn-pulse font-bold"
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
            <span className="font-mono text-[9px]">{requiredCredits}⚡</span>
          </div>
        )}
      </motion.button>
    </div>
  );
}

