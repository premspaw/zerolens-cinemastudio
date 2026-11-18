import React, { useEffect, useState } from "react";
import { Loader2, RefreshCw, Clock } from "lucide-react";
import { Icon3DScissors, Icon3DPlay } from "../../../components/SketchDirectorIcons";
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
  isBuilding,
  isStoryboarding,
}: StoryboardBottomActionsProps) {
  const isWorking = Boolean(
    isBuilding || isStoryboarding || status === "rendering" || (status === "storyboarding" && !onApproveCuts)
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
        { mood: "listening", action: "tilt-right", text: "Listening to your take & mapping word timings..." },
        { mood: "reading", action: "float", text: "Cutting out silences, stutters & retakes..." },
        { mood: "teaching", action: "wave", text: "Adding scene zooms, b-roll & dynamic callouts..." },
        { mood: "writing", action: "bounce", text: "Syncing captions & sound effects to your voice..." },
        { mood: "excited", action: "spin-right", text: "Finishing up your edited video — almost ready!" },
      ]
    : [
        { mood: "thinking", action: "tilt-right", text: "Planning your hook & scene transitions..." },
        { mood: "teaching", action: "wave", text: "Directing each scene's visuals & expressions..." },
        { mood: "writing", action: "float", text: "Animating 60fps motion graphics & typography..." },
        { mood: "idea", action: "bounce", text: "Mixing voiceover & sound effects per beat..." },
        { mood: "excited", action: "spin-right", text: "Stitching your reel together — coming right out!" },
      ];
  const currentWorkStep = workingSteps[Math.floor(elapsedSec / 4) % workingSteps.length];

  return (
    <div className="font-['Poppins',sans-serif]">
      {/* Live status & timer alert across both Mobile & Desktop whenever video/animation is getting ready */}
      {isWorking && (
        <div
          role="status"
          aria-live="polite"
          className="mx-3 my-2.5 rounded-xl border border-[#D5FF40]/35 bg-[#12151E] px-3.5 py-2.5 flex flex-col gap-2.5 shadow-[0_8px_24px_rgba(0,0,0,0.45)]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-[#D5FF40] text-[11.5px] font-bold">
              <Loader2 size={14} className="animate-spin text-[#D5FF40] shrink-0" aria-hidden="true" />
              <span>
                {isPipelineB
                  ? isStoryboarding
                    ? "Analyzing speech & cutting dead air..."
                    : "Editing your video & syncing motion graphics..."
                  : isStoryboarding
                  ? "Planning storyboard scenes..."
                  : "Animating scenes & syncing sound effects..."}
              </span>
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#0A0B0E] border border-[#2A2E3D] px-2 py-0.5 font-mono text-[10px] font-bold text-[#D5FF40] shrink-0">
              <Clock size={10} className="animate-pulse" />
              {mins}:{secs}
            </span>
          </div>

          <div className="rounded-xl border border-[#252A3A] bg-[#0B0D14] px-2.5 py-2">
            <Pip
              mood={currentWorkStep.mood}
              action={currentWorkStep.action}
              size={44}
              orientation="horizontal"
              interactive={true}
              showDialogue={true}
              question={currentWorkStep.text}
            />
          </div>
          <div className="w-full h-1.5 rounded-full bg-[#0A0B0E] overflow-hidden">
            <div className="h-full w-2/3 rounded-full bg-gradient-to-r from-[#D5FF40] via-[#00FF87] to-[#D5FF40] animate-pulse" />
          </div>
          <p className="text-[10px] leading-relaxed text-[#C0C2B8]">
            {isPipelineB
              ? "Your edited video is getting ready in the preview stage — full AI cuts & overlays typically take 1–5 minutes."
              : "Your animation is getting ready in the preview stage — rendering scenes typically takes 1–3 minutes."}
          </p>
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
            className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/50 bg-gradient-to-r from-rose-500 to-orange-500 hover:brightness-110 px-3.5 py-1.5 text-[11px] font-bold text-white shadow-[0_4px_16px_rgba(244,63,94,0.25)] transition hover:translate-x-[-1px] hover:translate-y-[-1px] active:translate-x-[1px] active:translate-y-[1px] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
          >
            <Icon3DScissors className="size-3.5" />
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
            className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-400 hover:bg-emerald-300 px-3.5 py-1.5 text-[11px] font-bold text-[#0A0B0E] shadow-[0_4px_16px_rgba(16,185,129,0.22)] transition hover:translate-x-[-1px] hover:translate-y-[-1px] active:translate-x-[1px] active:translate-y-[1px] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
          >
            <Icon3DPlay className="size-3.5" />
            <span>{isSample ? "Generate video" : `Watch ${timing || "video"}`}</span>
          </button>
        </div>
      )}
    </div>
  );
}

