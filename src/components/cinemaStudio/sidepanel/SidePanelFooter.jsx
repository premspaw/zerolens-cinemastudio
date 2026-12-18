import React from 'react';
import { Sparkles, Loader2 } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { isVivixVideoModel } from '../../../config/vivixVideo';
import { useAppStore } from '../../../store';

export function SidePanelFooter({
  panelTab,
  activeEngine,
  calculatedCredits,
  isPricingLoading = false,
  userCredits,
  isCooldown,
  isBusy,
  extensionSourceVideo,
  triggerGenerateOmni,
  triggerGenerateRemix,
  triggerGenerateSeedance,
  triggerGenerateMagi2,
  triggerGenerateTransitionFilm,
  triggerGenerateMotion,
  triggerGenerateVeo,
  magi2RefCount = 0,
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
  const hasInsufficientBalance =
    calculatedCredits > 0 && userCredits < calculatedCredits;

  const isDisabled =
    isCooldown || isBusy || (
      panelTab === 'magi-2'
        ? (magi2RefCount === 0 && !localPrompt?.trim() && !promptText?.trim())
        : panelTab === 'remix'
        ? (!motionRefVideoPreview && !motionRefVideo && !videoPreview) || (!promptText && !omniPromptText && !localPrompt)
        : panelTab === 'motion'
        ? (!motionSubjectPreview && !motionSubjectImage) || (!motionRefVideoPreview && !motionRefVideo)
        : panelTab === 'omni-multi'
        ? (!omniMultiImages?.some(Boolean) && !omniMultiVideos?.some(Boolean) && !omniRefVideoPreview && !extensionSourceVideo && !localPrompt?.trim() && !promptText?.trim() && !omniPromptText?.trim())
        : (!canGenerate && !hasInsufficientBalance)
    );


  const handleClick = () => {
    if (isDisabled) return;
    const store = useAppStore.getState();
    if (store.userProfile?.id && hasInsufficientBalance) {
      store.showToast?.(
        `Not enough Coins (need ${calculatedCredits}⚡, you have ${userCredits}⚡).`,
        'warning'
      );
      store.setActiveTab?.('pricing');
      return;
    }
    if (panelTab === 'magi-2') {
      triggerGenerateMagi2?.();
    } else if (panelTab === 'omni-multi' && (extensionSourceVideo || useAppStore.getState().extensionSourceVideo)) {
      triggerGenerateOmni();
    } else if (panelTab === 'remix') {
      triggerGenerateRemix();
    } else if (panelTab === 'transition' && isVivixVideoModel(activeEngine)) {
      triggerGenerateTransitionFilm?.();
    } else if (panelTab === 'transition' && activeEngine === 'gemini-omni-1.2-flash') {
      triggerGenerateOmni();
    } else if (panelTab === 'transition' || panelTab === 'seedance' || panelTab === 'seedance-2.5') {
      triggerGenerateSeedance();
    } else if (panelTab === 'omni' || panelTab === 'omni-multi') {
      triggerGenerateOmni();
    } else if (panelTab === 'motion') {
      triggerGenerateMotion();
    } else {
      triggerGenerateVeo();
    }
  };

  const buttonLabel =
    panelTab === 'omni-multi' && extensionSourceVideo
      ? `Extend Video (+${extensionDuration || 4}s)`
      : panelTab === 'remix'
      ? 'Edit Video'
      : panelTab === 'motion'
      ? 'Transfer Motion'
      : 'Generate Video';

  return (
    <button data-zl-action="generate"
      type="button"
      onClick={handleClick}
      disabled={isDisabled}
      className={cn(
        "w-full h-12 px-5 rounded-2xl text-sm font-bold tracking-tight flex items-center justify-center gap-2.5 select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white whitespace-nowrap",
        isDisabled ? "cursor-not-allowed" : "cursor-pointer"
      )}
    >
      {isBusy && activeJobsCount >= maxConcurrent ? (
        <>
          <Loader2 className="size-4 animate-spin shrink-0" />
          <span className="tabular-nums">Queue Full ({activeJobsCount}/{maxConcurrent})</span>
        </>
      ) : isBusy ? (
        <>
          <Loader2 className="size-4 animate-spin shrink-0" />
          <span>Submitting</span>
        </>
      ) : (
        <>
          <Sparkles className="size-4 fill-current shrink-0" />
          <span>
            {activeJobsCount > 0 ? `${buttonLabel} (${activeJobsCount}/${maxConcurrent})` : buttonLabel}
          </span>
          <span
            className={cn(
              "px-2 py-0.5 rounded-full text-xs font-mono font-bold tabular-nums",
              "bg-black/15 text-black"
            )}
          >
            {isPricingLoading ? '…' : calculatedCredits}⚡
          </span>
        </>
      )}
    </button>
  );
}
