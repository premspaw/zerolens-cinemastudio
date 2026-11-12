import React from "react";
import { Loader2, RefreshCw, Scissors, Play } from "lucide-react";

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
  return (
    <div className="font-['Poppins',sans-serif]">
      {/* Inline status alert in unified mode if building */}
      {unifiedMode && (isBuilding || isStoryboarding) && (
        <div
          role="status"
          aria-live="polite"
          className="mx-3.5 my-2.5 rounded-lg border border-[#2A2E3D] bg-[#14161D] px-3 py-1.5 flex items-center justify-between text-[10.5px]"
        >
          <span className="inline-flex items-center gap-1.5 text-[#D5FF40] font-medium">
            <Loader2 size={12} className="animate-spin text-[#D5FF40]" aria-hidden="true" />
            {isBuilding
              ? "Zee is creating your video…"
              : "Zee is reviewing speech boundaries & candidate cuts..."}
          </span>
          <span className="mono text-[9px] text-[#C0C2B8]">Bounded AI Workflow</span>
        </div>
      )}

      {status === "error" && (
        <div
          role="alert"
          className="mx-3 mb-3 rounded-lg border-2 border-red-500/40 bg-red-950/40 p-2.5 sm:mx-3.5 shadow-[0_4px_16px_rgba(0,0,0,0.5)]"
        >
          <p className="text-[11px] leading-normal font-medium text-red-300">
            {error || "Zee couldn’t finish this video. Your storyboard is saved here."}
          </p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              disabled={disabled}
              className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-[#2A2E3D] bg-[#D5FF40] hover:bg-[#C0EC2B] px-2.5 py-1 text-[10.5px] font-bold text-[#0A0B0E] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw size={11} aria-hidden="true" />
              <span>Retry video</span>
            </button>
          )}
        </div>
      )}

      {status === "storyboarding" && onApproveCuts && (
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[#2A2E3D]/30 px-3.5 py-2.5 sm:px-4 bg-[#0A0B0E]">
          <p className="text-[11px] font-semibold text-white">
            Zee’s cut analysis is ready for review.
          </p>
          <button
            type="button"
            onClick={onApproveCuts}
            disabled={disabled}
            className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#2A2E3D] bg-[#D5FF40] hover:bg-[#C0EC2B] px-3.5 py-1.5 text-[11px] font-bold text-[#0A0B0E] shadow-[0_4px_16px_rgba(0,0,0,0.5)] transition hover:translate-x-[-1px] hover:translate-y-[-1px] active:translate-x-[1px] active:translate-y-[1px] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
          >
            <Scissors size={12} />
            <span>Apply Cuts &amp; Generate Reel</span>
          </button>
        </div>
      )}

      {(status === "ready" || isSample) && (
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[#2A2E3D]/30 px-3.5 py-2 sm:px-4 bg-[#14161D]/50">
          <p className="text-[10.5px] font-medium text-[#C0C2B8]">
            {isSample
              ? "Turn this example into a video."
              : isPipelineB
              ? "Your Zee talking-head reel is ready."
              : "Your story is ready to watch."}
          </p>
          <button
            type="button"
            onClick={onPlay}
            disabled={disabled}
            className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#2A2E3D] bg-[#D5FF40] hover:bg-[#C0EC2B] px-3.5 py-1.5 text-[11px] font-bold text-[#0A0B0E] shadow-[0_4px_16px_rgba(0,0,0,0.5)] transition hover:translate-x-[-1px] hover:translate-y-[-1px] active:translate-x-[1px] active:translate-y-[1px] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
          >
            <Play size={11} fill="currentColor" aria-hidden="true" />
            <span>{isSample ? "Generate video" : `Watch ${timing || "video"}`}</span>
          </button>
        </div>
      )}
    </div>
  );
}

