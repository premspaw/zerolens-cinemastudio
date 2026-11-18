import React from "react";
import { Loader2 } from "lucide-react";
import { Icon3DFlame, Icon3DSparkles, Icon3DSwap } from "../../../components/SketchDirectorIcons";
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
        throw new Error(data.error || "Wonder could not suggest ideas for this scene.");
      }
      setSceneSuggestions(data.suggestions || []);
    } catch (err: any) {
      setRecreateError(err?.message || "Wonder could not suggest ideas for this scene.");
    } finally {
      setIsLoadingSuggestions(false);
    }
  };

  return (
    <div className="mt-2.5 mb-2 rounded-xl border-2 border-violet-400/50 bg-[#0C0C0E] p-3 space-y-2.5 shadow-lg font-['Poppins',sans-serif]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Icon3DSparkles className="w-3.5 h-3.5 shrink-0" />
          <span className="mono text-[10px] font-bold uppercase tracking-wider text-violet-200">
            Recreate Scene {activeIndex + 1} ({sceneTiming(activeScene)})
          </span>
        </div>
        <div className="flex items-center gap-2 mono text-[9.5px] text-[#C0C2B8]">
          <label className="flex items-center gap-1">
            <span>From (s):</span>
            <input
              type="number"
              step="0.1"
              value={recreateStartSec}
              onChange={(e) => setRecreateStartSec(e.target.value)}
              placeholder="0.0"
              className="w-14 rounded-lg border border-[#2A2E3D] bg-[#14161D] px-1.5 py-0.5 text-[10.5px] font-bold text-white focus:border-[#D5FF40] focus:outline-none"
            />
          </label>
          <label className="flex items-center gap-1">
            <span>To (s):</span>
            <input
              type="number"
              step="0.1"
              value={recreateEndSec}
              onChange={(e) => setRecreateEndSec(e.target.value)}
              placeholder="4.0"
              className="w-14 rounded-lg border border-[#2A2E3D] bg-[#14161D] px-1.5 py-0.5 text-[10.5px] font-bold text-white focus:border-[#D5FF40] focus:outline-none"
            />
          </label>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <p className="text-[10px] text-[#C0C2B8]">
            Wonder suggests ideas for this scene. Select one to generate it in the preview.
          </p>
          {isPipelineB && (
            <button
              type="button"
              aria-pressed={fastPacedEdit}
              disabled={disabled || isRecreatingScene}
              onClick={() => setFastPacedEdit((value) => !value)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 mono text-[9px] font-bold transition disabled:opacity-50 cursor-pointer ${
                fastPacedEdit
                  ? "border-amber-400/70 bg-amber-500/20 text-amber-200"
                  : "border-[#2A2E3D] bg-[#14161D] text-[#C0C2B8] hover:border-amber-400/50 hover:text-white"
              }`}
              title="Add rapid punch-in and pull-out cuts for this scene"
            >
              <Icon3DFlame className="w-3.5 h-3.5 shrink-0" />
              {fastPacedEdit ? "Fast-paced edit ON" : "Fast-paced edit"}
            </button>
          )}
        </div>
        <button
          type="button"
          disabled={disabled || isLoadingSuggestions || isRecreatingScene}
          onClick={handleFetchSuggestions}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-violet-400/30 bg-violet-500/10 px-2.5 py-1 mono text-[9px] font-bold text-violet-200 hover:border-violet-400/60 hover:bg-violet-500/20 hover:text-white disabled:opacity-50 cursor-pointer transition"
        >
          {isLoadingSuggestions ? <Loader2 size={11} className="animate-spin" /> : <Icon3DSparkles className="w-3.5 h-3.5 shrink-0" />}
          {isLoadingSuggestions ? "Thinking…" : "Get AI suggestions"}
        </button>
      </div>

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
              title="Generate this animation and update the scene preview"
              className={`rounded-lg border px-2.5 py-2 text-left text-[10px] leading-snug transition cursor-pointer ${
                recreatePrompt === suggestion
                  ? "border-violet-400/60 bg-violet-500/15 text-violet-200"
                  : "border-[#2A2E3D] bg-[#14161D] text-[#C0C2B8] hover:border-violet-400/40 hover:text-white"
              }`}
            >
              <span className="mr-1 font-black text-violet-300">{suggestionIndex + 1}.</span>
              {suggestion}
            </button>
          ))}
        </div>
      )}

      <div className="flex items-center gap-2">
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
          placeholder={`What should Zee change or recreate in Scene ${activeIndex + 1} (${sceneTiming(activeScene)})?`}
          className="flex-1 rounded-lg border border-[#2A2E3D] bg-[#14161D] px-2.5 py-1.5 text-[12px] text-white placeholder:text-[#C0C2B8]/60 focus:border-violet-400/60 focus:outline-none transition"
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
          className="inline-flex items-center gap-1.5 rounded-lg border border-violet-400/40 bg-gradient-to-r from-violet-500 to-fuchsia-500 hover:from-violet-400 hover:to-fuchsia-400 text-white px-3 py-1.5 text-[11px] font-bold shadow-[0_4px_16px_rgba(139,92,246,0.3)] transition active:scale-95 cursor-pointer disabled:opacity-50 shrink-0"
        >
          {isRecreatingScene ? (
            <>
              <Loader2 size={12} className="animate-spin" />
              <span>Recreating...</span>
            </>
          ) : (
            <>
              <Icon3DSwap className="w-3.5 h-3.5 shrink-0" />
              <span>Recreate Scene {activeIndex + 1}</span>
            </>
          )}
        </button>
      </div>

      {recreateError && (
        <p role="alert" className="mt-2 rounded-lg border border-red-500/40 bg-red-950/40 px-2.5 py-2 text-[10px] font-medium text-red-300">
          {recreateError}
        </p>
      )}
    </div>
  );
}

