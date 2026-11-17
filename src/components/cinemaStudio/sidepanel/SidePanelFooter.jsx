import React from 'react';
import { Sparkles, Loader2 } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { useAppStore } from '../../../store';

export function SidePanelFooter({
  panelTab,
  transitionSubTab,
  activeEngine,
  calculatedCredits,
  userCredits,
  isCooldown,
  isBusy,
  extensionSourceVideo,
  triggerGenerateOmni,
  triggerGenerateRemix,
  triggerGenerateSeedance,
  triggerGenerateMotion,
  triggerGenerateVeo,
  motionRefVideoPreview,
  motionRefVideo,
  videoPreview,
  promptText,
  omniPromptText,
  localPrompt,
  motionSubjectPreview,
  motionSubjectImage,
  omniMultiImages,
  omniMultiVideos,
  omniRefVideoPreview,
  canGenerate,
  activeJobsCount,
  maxConcurrent,
  extensionDuration
}) {
  return (
    <div className="absolute bottom-0 left-0 right-0 py-2 sm:py-3 px-3 sm:px-4 bg-black border-t border-white/[0.08] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-2.5 z-20 shadow-[0_-15px_35px_rgba(0,0,0,1)] pb-safe">
      <div className="flex items-center justify-between sm:flex-col sm:items-start min-w-0">
        <div className="flex items-center gap-1.5">
          <span className={cn("size-1.5 sm:size-2 rounded-full animate-pulse shrink-0", (panelTab === 'seedance' || panelTab === 'seedance-2.5') ? "bg-amber-400" : "bg-[#c8f135]")} />
          <span className="text-[9px] sm:text-[9.5px] font-black text-neutral-300 uppercase tracking-widest truncate">
            {panelTab === 'transition' && transitionSubTab === 'omni-keyframe'
              ? 'Omni 1.2 Keyframe Ready'
              : panelTab === 'transition'
              ? `${activeEngine === 'seedance-mini' ? 'Seedance Mini' : 'Seedance 2.5'} Transition Ready`
              : panelTab === 'seedance-2.5'
              ? 'Seedance 2.5 Pro Ready'
              : panelTab === 'seedance'
              ? `${activeEngine === 'seedace' ? 'Seedance 2.0 Pro' : activeEngine === 'seedance-mini' ? 'Seedance Mini' : 'Seedance Fast'} Ready`
              : panelTab === 'remix'
              ? 'Omni 1.2 Video Edit Ready'
              : panelTab === 'omni'
              ? 'Omni Ready'
              : panelTab === 'omni-multi'
              ? 'Multi-Ref Ready'
              : panelTab === 'veo'
              ? 'Veo 3.1 Ready'
              : 'Motion Control Easy Ready'}
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-[10px] sm:text-[11.5px] font-black text-[#c8f135] mt-0 sm:mt-0.5 tabular-nums">
          <span className="text-neutral-400 font-mono text-[8.5px] uppercase hidden xs:inline sm:hidden">Cost:</span>
          <span>{calculatedCredits} Shorts</span>
          <span className="text-[8.5px] sm:text-[9px] font-semibold text-neutral-500 font-mono">({userCredits} avail)</span>
        </div>
      </div>

      <button
        type="button"
        onClick={
          isCooldown || isBusy
            ? undefined
            : (panelTab === 'omni-multi' && (extensionSourceVideo || useAppStore.getState().extensionSourceVideo))
            ? triggerGenerateOmni
            : panelTab === 'remix'
            ? triggerGenerateRemix
            : (panelTab === 'transition' && transitionSubTab === 'omni-keyframe')
            ? triggerGenerateOmni
            : (panelTab === 'transition' || panelTab === 'seedance' || panelTab === 'seedance-2.5')
            ? triggerGenerateSeedance
            : panelTab === 'omni' || panelTab === 'omni-multi'
            ? triggerGenerateOmni
            : panelTab === 'motion'
            ? triggerGenerateMotion
            : triggerGenerateVeo
        }
        disabled={
          isCooldown || isBusy || (
            panelTab === 'remix'
              ? (!motionRefVideoPreview && !motionRefVideo && !videoPreview) || (!promptText && !omniPromptText && !localPrompt)
              : panelTab === 'motion'
              ? (!motionSubjectPreview && !motionSubjectImage) || (!motionRefVideoPreview && !motionRefVideo)
              : panelTab === 'omni-multi'
              ? (
                  (!omniMultiImages?.some(Boolean) && !omniMultiVideos?.some(Boolean) && !omniRefVideoPreview && !extensionSourceVideo && !localPrompt?.trim() && !promptText?.trim() && !omniPromptText?.trim()) ||
                  (userCredits < calculatedCredits)
                )
              : !canGenerate
          )
        }
        className={cn(
          "w-full sm:w-auto h-10 sm:h-11 px-4 sm:px-6 rounded-xl sm:rounded-2xl text-[11px] sm:text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all shadow-[0_0_20px_rgba(200,241,53,0.3)] border shrink-0 active:scale-95 select-none",
          (!isCooldown && (
            panelTab === 'remix'
              ? (!!(motionRefVideoPreview || motionRefVideo || videoPreview) && !!(promptText || omniPromptText || localPrompt))
              : panelTab === 'motion'
              ? (!!(motionSubjectPreview || motionSubjectImage) && !!(motionRefVideoPreview || motionRefVideo))
              : panelTab === 'omni-multi'
              ? (
                  Boolean(omniMultiImages?.some(Boolean) || omniMultiVideos?.some(Boolean) || omniRefVideoPreview || extensionSourceVideo || localPrompt?.trim() || promptText?.trim() || omniPromptText?.trim()) &&
                  (userCredits >= calculatedCredits) &&
                  !isBusy
                )
              : canGenerate && !isBusy
          ))
            ? (panelTab === 'seedance' || panelTab === 'seedance-2.5')
              ? "bg-gradient-to-r from-amber-400 to-[#c8f135] hover:brightness-110 text-black border-amber-400/60 hover:shadow-[0_0_40px_rgba(251,191,36,0.6)] cursor-pointer"
              : "bg-[#c8f135] hover:bg-[#d8ff43] text-black border-[#d4ff00]/60 hover:shadow-[0_0_40px_rgba(200,241,53,0.6)] cursor-pointer"
            : "bg-white/5 text-zinc-500 border-white/5 cursor-not-allowed shadow-none"
        )}
      >
        {isBusy && activeJobsCount >= maxConcurrent ? (
          <>
            <Loader2 className="size-4 animate-spin text-black" />
            <span className="tabular-nums">Queue Full ({activeJobsCount}/{maxConcurrent})</span>
          </>
        ) : isBusy ? (
          <>
            <Loader2 className="size-4 animate-spin text-black" />
            <span>Submitting</span>
          </>
        ) : activeJobsCount > 0 ? (
          <>
            <Sparkles className="size-4 fill-current text-black" />
            <span className="tabular-nums">Generate ({activeJobsCount}/{maxConcurrent} Active)</span>
          </>
        ) : (
          <>
            <Sparkles className="size-4 fill-current text-black" />
            <span>
              {panelTab === 'omni-multi' && extensionSourceVideo
                ? `Extend Video (+${extensionDuration || 4}s)`
                : panelTab === 'remix'
                ? 'Edit Video (Omni 1.2)'
                : panelTab === 'motion'
                ? 'Transfer Motion (10s)'
                : 'Generate Video'}
            </span>
          </>
        )}
      </button>
    </div>
  );
}

