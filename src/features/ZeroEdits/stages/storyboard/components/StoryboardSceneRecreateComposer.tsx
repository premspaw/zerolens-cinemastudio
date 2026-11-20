import React, { useState } from "react";
import { Loader2, Sparkles, Flame, Clock, ArrowRight } from "lucide-react";
import { StoryboardBeat, sceneTiming } from "../storyboardTypes";
import { getApiUrl } from "../../../../../config/apiConfig";

interface StoryboardSceneRecreateComposerProps {
  activeIndex: number;
  activeScene: StoryboardBeat;
  recreateStartSec: string;
  setRecreateStartSec: React.Dispatch<React.SetStateAction<string>>;
  recreateEndSec: string;
  setRecreateEndSec: React.Dispatch<React.SetStateAction<string>>;
  isPipelineB: boolean;
  fastPacedEdit: boolean;
  setFastPacedEdit: React.Dispatch<React.SetStateAction<boolean>>;
  disabled?: boolean;
  isRecreatingScene: boolean;
  isLoadingSuggestions: boolean;
  setIsLoadingSuggestions: React.Dispatch<React.SetStateAction<boolean>>;
  setRecreateError: React.Dispatch<React.SetStateAction<string>>;
  setSceneSuggestions: React.Dispatch<React.SetStateAction<string[]>>;
  sceneSuggestions: string[];
  recreatePrompt: string;
  setRecreatePrompt: React.Dispatch<React.SetStateAction<string>>;
  regenerateSelectedScene: (instruction: string) => Promise<void>;
  onRecreateScene?: any;
  onEdit?: (scene: number) => void;
  recreateError: string;
  pipeline?: string;
  pipelineBRunId?: string;
  storyboard?: any;
  editPlan?: any;
}

export default function StoryboardSceneRecreateComposer({
  activeIndex,
  activeScene,
  recreateStartSec,
  setRecreateStartSec,
  recreateEndSec,
  setRecreateEndSec,
  isPipelineB,
  fastPacedEdit,
  setFastPacedEdit,
  disabled,
  isRecreatingScene,
  isLoadingSuggestions,
  setIsLoadingSuggestions,
  setRecreateError,
  setSceneSuggestions,
  sceneSuggestions,
  recreatePrompt,
  setRecreatePrompt,
  regenerateSelectedScene,
  onRecreateScene,
  onEdit,
  recreateError,
  pipeline,
  pipelineBRunId,
  storyboard,
  editPlan,
}: StoryboardSceneRecreateComposerProps) {
  const [showTiming, setShowTiming] = useState(false);

  const handleFetchSuggestions = async () => {
    setIsLoadingSuggestions(true);
    setRecreateError("");
    setSceneSuggestions([]);
    try {
      const response = await fetch(getApiUrl("/api/recreate-scene"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "suggestions",
          mode: isPipelineB ? "pipeline-b" : pipeline || "pipeline-a",
          runId: pipelineBRunId,
          sceneIndex: activeIndex,
          currentBeat: activeScene,
          storyboard,
          editPlan,
          userInstruction: recreatePrompt.trim(),
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || "Could not load ideas for this scene.");
      }
      setSceneSuggestions(data.suggestions || []);
    } catch (err: any) {
      setRecreateError(err?.message || "Could not load ideas for this scene.");
    } finally {
      setIsLoadingSuggestions(false);
    }
  };

  return (
    <div className="rounded-xl border border-[#2A2E3D] bg-[#0A0B0E] p-2.5 sm:p-3 space-y-2.5">
      {/* Compact Prompt Input + Apply Button (stacks cleanly on narrow mobile) */}
      <div className="flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          value={recreatePrompt}
          onChange={(e) => setRecreatePrompt(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && onRecreateScene && !isRecreatingScene) {
              e.preventDefault();
              void regenerateSelectedScene(recreatePrompt.trim());
            }
          }}
          placeholder={`Describe how to change Scene ${activeIndex + 1}`}
          className="w-full flex-1 rounded-lg border border-[#2A2E3D] bg-[#14161D] px-2.5 py-2 text-[16px] sm:text-[12px] text-white placeholder:text-[#7E828E] focus:border-[#D5FF40] focus:outline-none transition"
        />
        <button
          type="button"
          disabled={isRecreatingScene || disabled}
          onClick={() => {
            if (onRecreateScene) {
              void regenerateSelectedScene(recreatePrompt.trim());
            } else if (onEdit) {
              onEdit(activeIndex + 1);
            }
          }}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#D5FF40] hover:bg-[#C0EC2B] text-[#0A0B0E] px-3.5 py-2 text-[11.5px] font-bold transition active:scale-95 cursor-pointer disabled:opacity-50 shrink-0"
        >
          {isRecreatingScene ? (
            <>
              <Loader2 size={12} className="animate-spin" />
              <span>Updating</span>
            </>
          ) : (
            <>
              <span>Apply</span>
              <ArrowRight size={12} />
            </>
          )}
        </button>
      </div>

      {/* Lightweight Secondary Controls */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          disabled={disabled || isLoadingSuggestions || isRecreatingScene}
          onClick={handleFetchSuggestions}
          className="inline-flex items-center gap-1 rounded-full border border-[#2A2E3D] bg-[#14161D] hover:border-[#D5FF40]/50 hover:text-white px-2.5 py-1 text-[10.5px] font-medium text-[#C0C2B8] disabled:opacity-50 cursor-pointer transition"
        >
          {isLoadingSuggestions ? (
            <Loader2 size={11} className="animate-spin text-[#D5FF40]" />
          ) : (
            <Sparkles size={11} className="text-[#D5FF40]" />
          )}
          <span>{isLoadingSuggestions ? "Loading Ideas" : "AI Ideas"}</span>
        </button>

        {isPipelineB && (
          <button
            type="button"
            aria-pressed={fastPacedEdit}
            disabled={disabled || isRecreatingScene}
            onClick={() => setFastPacedEdit((value) => !value)}
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10.5px] font-medium transition disabled:opacity-50 cursor-pointer ${
              fastPacedEdit
                ? "border-[#D5FF40]/60 bg-[#D5FF40]/15 text-[#D5FF40]"
                : "border-[#2A2E3D] bg-[#14161D] text-[#C0C2B8] hover:text-white"
            }`}
          >
            <Flame size={11} />
            <span>Fast Cuts</span>
          </button>
        )}

        <button
          type="button"
          aria-expanded={showTiming}
          onClick={() => setShowTiming((v) => !v)}
          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10.5px] font-medium transition cursor-pointer ${
            showTiming
              ? "border-[#D5FF40]/50 bg-[#181C26] text-white"
              : "border-[#2A2E3D] bg-[#14161D] text-[#9CA3AF] hover:text-white"
          }`}
        >
          <Clock size={11} />
          <span className="tabular-nums">{sceneTiming(activeScene) || "Timing"}</span>
        </button>
      </div>

      {/* Optional Timing Override */}
      {showTiming && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-[#242938] bg-[#12141C] px-2.5 py-2 mono text-[10.5px] text-[#C0C2B8]">
          <label className="flex items-center gap-1.5">
            <span>From (s)</span>
            <input
              type="number"
              step="0.1"
              value={recreateStartSec}
              onChange={(e) => setRecreateStartSec(e.target.value)}
              placeholder="0.0"
              className="w-16 rounded-md border border-[#2A2E3D] bg-[#0A0B0E] px-2 py-1 text-[11px] font-semibold text-white tabular-nums focus:border-[#D5FF40] focus:outline-none"
            />
          </label>
          <label className="flex items-center gap-1.5">
            <span>To (s)</span>
            <input
              type="number"
              step="0.1"
              value={recreateEndSec}
              onChange={(e) => setRecreateEndSec(e.target.value)}
              placeholder="4.0"
              className="w-16 rounded-md border border-[#2A2E3D] bg-[#0A0B0E] px-2 py-1 text-[11px] font-semibold text-white tabular-nums focus:border-[#D5FF40] focus:outline-none"
            />
          </label>
        </div>
      )}

      {/* AI Idea Suggestions */}
      {sceneSuggestions.length > 0 && (
        <div className="grid gap-1.5 sm:grid-cols-2">
          {sceneSuggestions.map((suggestion, suggestionIndex) => (
            <button
              key={`${suggestionIndex}-${suggestion}`}
              type="button"
              disabled={disabled || isRecreatingScene}
              onClick={() => {
                setRecreatePrompt(suggestion);
                void regenerateSelectedScene(suggestion);
              }}
              className={`rounded-lg border px-2.5 py-2 text-left text-[11px] leading-snug transition cursor-pointer ${
                recreatePrompt === suggestion
                  ? "border-[#D5FF40]/60 bg-[#D5FF40]/10 text-white"
                  : "border-[#242938] bg-[#14161D] text-[#C0C2B8] hover:border-[#D5FF40]/40 hover:text-white"
              }`}
            >
              {suggestion}
            </button>
          ))}
        </div>
      )}

      {recreateError && (
        <p
          role="alert"
          className="rounded-lg border border-[#FF3B5C]/40 bg-[#FF3B5C]/10 px-2.5 py-1.5 text-[11px] text-rose-200"
        >
          {recreateError}
        </p>
      )}
    </div>
  );
}
