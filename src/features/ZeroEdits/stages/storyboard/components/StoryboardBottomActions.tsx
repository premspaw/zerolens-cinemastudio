import React, { useEffect, useState } from "react";
import { Loader2, RefreshCw, Clock, Scissors, Play } from "lucide-react";
import Pip, { type PipMood, type PipActionType } from "../../../components/Pip";

interface StoryboardBottomActionsProps {
  status?: "storyboarding" | "rendering" | "ready" | "error";
  error?: string;
  onRetry?: () => void;
  disabled?: boolean;
  onApproveCuts?: () => void;
  onPlay: () => void;
  isSample: boolean;
  isPipelineB: boolean;
  timing?: string;
  unifiedMode?: boolean;
  isBuilding: boolean;
  isStoryboarding: boolean;
}

export default function StoryboardBottomActions({
  status,
  error,
  onRetry,
  disabled,
  onApproveCuts,
  onPlay,
  isSample,
  isPipelineB,
  timing,
  unifiedMode,
  isBuilding,
  isStoryboarding,
}: StoryboardBottomActionsProps) {
  const isWorking = Boolean(
    isBuilding ||
      isStoryboarding ||
      status === "rendering" ||
      (status === "storyboarding" && !onApproveCuts)
  );
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    if (!isWorking) {
      setElapsedSec(0);
      return;
    }
    const started = Date.now();
    const timer = window.setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - started) / 1000));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isWorking]);

  const mins = String(Math.floor(elapsedSec / 60)).padStart(2, "0");
  const secs = String(elapsedSec % 60).padStart(2, "0");

  const workingSteps: Array<{ mood: PipMood; action: PipActionType; text: string }> = isPipelineB
    ? [
        { mood: "listening", action: "tilt-right", text: "Mapping spoken words and timing" },
        { mood: "reading", action: "float", text: "Trimming pauses, fillers, and retakes" },
        { mood: "teaching", action: "wave", text: "Adding zooms and visual callouts" },
        { mood: "writing", action: "bounce", text: "Syncing captions and sound effects" },
        { mood: "excited", action: "spin-right", text: "Finishing your edited video" },
      ]
    : [
        { mood: "thinking", action: "tilt-right", text: "Planning your hook and pacing" },
        { mood: "teaching", action: "wave", text: "Directing visuals for each scene" },
        { mood: "writing", action: "float", text: "Animating motion graphics at 60fps" },
        { mood: "idea", action: "bounce", text: "Mixing voiceover and sound effects" },
        { mood: "excited", action: "spin-right", text: "Putting your final reel together" },
      ];
  const currentWorkStep = workingSteps[Math.floor(elapsedSec / 4) % workingSteps.length];

  const showPendingApproval = status === "storyboarding" && Boolean(onApproveCuts);
  const showFooterWatch = !unifiedMode && (status === "ready" || isSample);
  const showSampleCta = Boolean(unifiedMode && isSample);

  if (!isWorking && status !== "error" && !showPendingApproval && !showFooterWatch && !showSampleCta) {
    return null;
  }

  return (
    <div>
      {/* Active Generation / Rendering Progress Card */}
      {isWorking && (
        <div
          role="status"
          aria-live="polite"
          className="mx-2.5 sm:mx-3 my-2.5 rounded-xl border border-[#D5FF40]/30 bg-[#12151E] px-3 py-2.5 space-y-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[#D5FF40] text-[11.5px] font-semibold min-w-0">
              <Loader2 size={13} className="animate-spin text-[#D5FF40] shrink-0" aria-hidden="true" />
              <span className="truncate">
                {isPipelineB
                  ? isStoryboarding
                    ? "Analyzing speech and pauses"
                    : "Building your edited video"
                  : isStoryboarding
                  ? "Planning scenes"
                  : "Creating your video"}
              </span>
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#0A0B0E] border border-[#2A2E3D] px-2 py-0.5 mono text-[10px] font-semibold text-[#D5FF40] tabular-nums shrink-0">
              <Clock size={10} />
              {mins}:{secs}
            </span>
          </div>

          <div className="rounded-lg bg-[#0A0B0E]/80 px-2.5 py-1.5">
            <Pip
              mood={currentWorkStep.mood}
              action={currentWorkStep.action}
              size={34}
              orientation="horizontal"
              interactive={true}
              showDialogue={true}
              question={currentWorkStep.text}
            />
          </div>

          <div className="w-full h-1 rounded-full bg-[#0A0B0E] overflow-hidden">
            <div className="h-full w-2/3 rounded-full bg-gradient-to-r from-[#D5FF40] to-[#00FF87] animate-pulse" />
          </div>
        </div>
      )}

      {/* Error State */}
      {status === "error" && (
        <div
          role="alert"
          className="mx-2.5 sm:mx-3 my-2.5 rounded-xl border border-[#FF3B5C]/40 bg-[#FF3B5C]/10 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2"
        >
          <p className="text-[11.5px] leading-snug text-rose-200 flex-1 min-w-[180px]">
            {error || "Could not finish this video. Your storyboard is still saved."}
          </p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              disabled={disabled}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#D5FF40] hover:bg-[#C0EC2B] px-3 py-1 text-[11px] font-bold text-[#0A0B0E] disabled:opacity-50 cursor-pointer shrink-0"
            >
              <RefreshCw size={11} aria-hidden="true" />
              <span>Retry</span>
            </button>
          )}
        </div>
      )}

      {/* Pipeline B Pending Approval */}
      {showPendingApproval && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#2A2E3D]/60 px-3 sm:px-4 py-2.5 bg-[#12141C]">
          <p className="text-[11.5px] text-[#C0C2B8]">
            Review cuts above, then build your reel.
          </p>
          <button
            type="button"
            onClick={onApproveCuts}
            disabled={disabled}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#D5FF40] hover:bg-[#C0EC2B] px-3.5 py-1.5 text-[11.5px] font-bold text-[#0A0B0E] transition active:scale-95 disabled:opacity-50 cursor-pointer"
          >
            <Scissors size={12} />
            <span>Apply Cuts &amp; Build</span>
          </button>
        </div>
      )}

      {/* Sample CTA or Standalone Watch CTA (skipped when unifiedMode header already shows Watch) */}
      {(showFooterWatch || showSampleCta) && (
        <div className="flex items-center justify-between gap-2 border-t border-[#2A2E3D]/60 px-3 sm:px-4 py-2 bg-[#12141C]">
          <p className="text-[11px] text-[#9CA3AF]">
            {isSample ? "Turn this sample into a video." : "Ready to watch."}
          </p>
          <button data-zl-action="generate"
            type="button"
            onClick={onPlay}
            disabled={disabled}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#D5FF40] hover:bg-[#C0EC2B] px-3.5 py-1.5 text-[11.5px] font-bold text-[#0A0B0E] transition active:scale-95 disabled:opacity-50 cursor-pointer"
          >
            <Play size={11} className="fill-current" />
            <span>{isSample ? "Generate Video" : `Watch ${timing || "Video"}`}</span>
          </button>
        </div>
      )}
    </div>
  );
}
