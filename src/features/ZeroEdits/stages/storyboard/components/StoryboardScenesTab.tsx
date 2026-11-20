import React, { useState } from "react";
import { RefreshCw, ChevronDown, SlidersHorizontal } from "lucide-react";
import { StoryboardBeat, sceneTiming, suppliedText } from "../storyboardTypes";
import StoryboardSceneRecreateComposer from "./StoryboardSceneRecreateComposer";

interface StoryboardScenesTabProps {
  beats: StoryboardBeat[];
  activeIndex: number;
  setSelectedScene: (idx: number) => void;
  cycling: boolean;
  setCycling: (c: boolean) => void;
  disabled?: boolean;
  isRecreatingScene: boolean;
  recreateOpenForScene: number | null;
  setRecreateOpenForScene: React.Dispatch<React.SetStateAction<number | null>>;
  recreatePrompt: string;
  setRecreatePrompt: React.Dispatch<React.SetStateAction<string>>;
  fastPacedEdit: boolean;
  setFastPacedEdit: React.Dispatch<React.SetStateAction<boolean>>;
  recreateStartSec: string;
  setRecreateStartSec: React.Dispatch<React.SetStateAction<string>>;
  recreateEndSec: string;
  setRecreateEndSec: React.Dispatch<React.SetStateAction<string>>;
  isPipelineB: boolean;
  isLoadingSuggestions: boolean;
  setIsLoadingSuggestions: React.Dispatch<React.SetStateAction<boolean>>;
  setRecreateError: React.Dispatch<React.SetStateAction<string>>;
  setSceneSuggestions: React.Dispatch<React.SetStateAction<string[]>>;
  sceneSuggestions: string[];
  recreateError: string;
  regenerateSelectedScene: (instruction: string) => Promise<void>;
  onRecreateScene?: any;
  onEdit?: (scene: number) => void;
  activeScene: StoryboardBeat;
  script: string;
  visual: string;
  voiceover: string;
  sceneDetails: [string, any][];
  editPlan?: any;
  pipeline?: string;
  pipelineBRunId?: string;
  storyboard?: any;
  onSeekTime?: (timeSec: number) => void;
}

export default function StoryboardScenesTab({
  beats,
  activeIndex,
  setSelectedScene,
  setCycling,
  disabled,
  isRecreatingScene,
  recreateOpenForScene,
  setRecreateOpenForScene,
  recreatePrompt,
  setRecreatePrompt,
  fastPacedEdit,
  setFastPacedEdit,
  recreateStartSec,
  setRecreateStartSec,
  recreateEndSec,
  setRecreateEndSec,
  isPipelineB,
  isLoadingSuggestions,
  setIsLoadingSuggestions,
  setRecreateError,
  setSceneSuggestions,
  sceneSuggestions,
  recreateError,
  regenerateSelectedScene,
  onRecreateScene,
  onEdit,
  editPlan,
  pipeline,
  pipelineBRunId,
  storyboard,
  onSeekTime,
}: StoryboardScenesTabProps) {
  // Start collapsed when multiple scenes exist so mobile shows the whole story at a glance
  const [expandedScene, setExpandedScene] = useState<number | null>(
    beats.length === 1 ? 0 : null
  );
  const [detailsOpenFor, setDetailsOpenFor] = useState<number | null>(null);

  const openRecreateFor = (beat: StoryboardBeat, idx: number) => {
    setCycling(false);
    setSelectedScene(idx);
    setExpandedScene(idx);
    if (recreateOpenForScene === idx) {
      setRecreateOpenForScene(null);
    } else {
      setRecreateOpenForScene(idx);
      setRecreatePrompt("");
      setFastPacedEdit(false);
      setRecreateStartSec(typeof beat.start === "number" ? String(beat.start) : "");
      setRecreateEndSec(typeof beat.end === "number" ? String(beat.end) : "");
    }
  };

  return (
    <div className="bg-[#0A0B0E] font-['Geist',sans-serif]">
      <div className="divide-y divide-[#222736]/80">
        {beats.map((beat, bIdx) => {
          const isExpanded = expandedScene === bIdx || recreateOpenForScene === bIdx;
          const isSelected = activeIndex === bIdx;
          const beatScript = suppliedText(beat.spokenReference || beat.script);
          const beatVoiceover = suppliedText(beat.voiceover);
          const beatVisual = suppliedText(beat.visualDesc || beat.description);
          const previewText = beatScript || beatVoiceover || beatVisual || "Visual scene";

          const extraDetails: [string, string][] = ([
            beatVoiceover && beatVoiceover !== beatScript ? ["Voiceover", beatVoiceover] : null,
            suppliedText(beat.motion) ? ["Movement", suppliedText(beat.motion)] : null,
            suppliedText(beat.camera) ? ["Camera", suppliedText(beat.camera)] : null,
            suppliedText(beat.transition) ? ["Transition", suppliedText(beat.transition)] : null,
            suppliedText(beat.sound) ? ["Sound", suppliedText(beat.sound)] : null,
          ].filter(Boolean) as [string, string][]);

          const timingLabel = sceneTiming(beat);
          const showDetails = detailsOpenFor === bIdx;

          return (
            <div
              key={`${beat.id ?? bIdx}-${bIdx}`}
              className={
                isExpanded
                  ? "bg-[#11141E] border-l-2 border-l-[#D5FF40]"
                  : "bg-[#0A0B0E] hover:bg-[#12151E]/80 transition-colors"
              }
            >
              {/* Compact 1-Tap Scene Header Row */}
              <button
                type="button"
                aria-expanded={isExpanded}
                onClick={() => {
                  setCycling(false);
                  setSelectedScene(bIdx);
                  if (typeof beat.start === "number" && onSeekTime) {
                    onSeekTime(beat.start);
                  }
                  if (isExpanded && recreateOpenForScene === bIdx) {
                    setRecreateOpenForScene(null);
                  }
                  setExpandedScene(isExpanded ? null : bIdx);
                }}
                className="w-full px-3 sm:px-3.5 py-2.5 flex items-center gap-2.5 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#D5FF40]"
              >
                <span
                  className={`mono text-[10px] font-bold size-6 rounded-md grid place-items-center shrink-0 tabular-nums transition-colors ${
                    isExpanded
                      ? "bg-[#D5FF40] text-[#0A0B0E]"
                      : isSelected
                      ? "bg-[#1E2332] text-[#D5FF40] border border-[#D5FF40]/35"
                      : "bg-[#14161D] text-[#949EBA] border border-[#242938]"
                  }`}
                >
                  {String(bIdx + 1).padStart(2, "0")}
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[12.5px] font-semibold text-white truncate">
                      {beat.label || `Scene ${bIdx + 1}`}
                    </span>
                    {timingLabel && (
                      <span className="mono text-[10px] text-[#7E828E] tabular-nums shrink-0">
                        {timingLabel}
                      </span>
                    )}
                  </div>
                  {!isExpanded && (
                    <p className="mt-0.5 text-[11.5px] text-[#9CA3AF] truncate">
                      {previewText}
                    </p>
                  )}
                </div>

                <ChevronDown
                  size={15}
                  className={`shrink-0 text-[#7E828E] transition-transform duration-150 ${
                    isExpanded ? "rotate-180 text-[#D5FF40]" : ""
                  }`}
                  aria-hidden="true"
                />
              </button>

              {/* Expanded Flat Scene Content */}
              {isExpanded && (
                <div className="px-3 sm:px-3.5 pb-3 pt-0.5 pl-[46px] sm:pl-[48px] space-y-2.5">
                  {/* Dialogue / Script */}
                  <p className="text-[13px] leading-relaxed text-white whitespace-pre-wrap break-words text-pretty">
                    {beatScript || beatVoiceover || "Visual-only scene with no spoken text."}
                  </p>

                  {/* Concise Visual Direction */}
                  {beatVisual && (
                    <p className="text-[11.5px] leading-snug text-[#9CA3AF] whitespace-pre-wrap break-words text-pretty">
                      <span className="font-semibold text-[#C0C2B8]">Visual: </span>
                      {beatVisual}
                    </p>
                  )}

                  {/* Scene Actions */}
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      disabled={disabled || isRecreatingScene}
                      onClick={() => openRecreateFor(beat, bIdx)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40] ${
                        recreateOpenForScene === bIdx
                          ? "bg-[#D5FF40] text-[#0A0B0E]"
                          : "border border-[#2A2E3D] bg-[#181C26] text-white hover:border-[#D5FF40]/60"
                      }`}
                    >
                      <RefreshCw
                        size={11}
                        className={isRecreatingScene && recreateOpenForScene === bIdx ? "animate-spin" : ""}
                      />
                      <span>
                        {recreateOpenForScene === bIdx ? "Close Editor" : "Edit Scene"}
                      </span>
                    </button>

                    {extraDetails.length > 0 && (
                      <button
                        type="button"
                        aria-expanded={showDetails}
                        onClick={() => setDetailsOpenFor(showDetails ? null : bIdx)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#242938] bg-[#14161D] hover:text-white px-2.5 py-1.5 text-[11px] font-medium text-[#9CA3AF] transition cursor-pointer"
                      >
                        <SlidersHorizontal size={11} />
                        <span>{showDetails ? "Hide Details" : "Details"}</span>
                      </button>
                    )}
                  </div>

                  {/* Single Collapsible Technical Details */}
                  {showDetails && extraDetails.length > 0 && (
                    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-xl border border-[#242938] bg-[#0A0B0E] p-2.5">
                      {extraDetails.map(([label, value]) => (
                        <div key={label} className="min-w-0">
                          <dt className="mono text-[9px] uppercase tracking-wider text-[#7E828E]">
                            {label}
                          </dt>
                          <dd className="mt-0.5 text-[11.5px] leading-snug text-[#D6D9E2] break-words">
                            {value}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  )}

                  {/* Inline Edit / Recreate Composer */}
                  {recreateOpenForScene === bIdx && (
                    <StoryboardSceneRecreateComposer
                      activeIndex={bIdx}
                      activeScene={beat}
                      recreateStartSec={recreateStartSec}
                      setRecreateStartSec={setRecreateStartSec}
                      recreateEndSec={recreateEndSec}
                      setRecreateEndSec={setRecreateEndSec}
                      isPipelineB={isPipelineB}
                      fastPacedEdit={fastPacedEdit}
                      setFastPacedEdit={setFastPacedEdit}
                      disabled={disabled}
                      isRecreatingScene={isRecreatingScene}
                      isLoadingSuggestions={isLoadingSuggestions}
                      setIsLoadingSuggestions={setIsLoadingSuggestions}
                      setRecreateError={setRecreateError}
                      setSceneSuggestions={setSceneSuggestions}
                      sceneSuggestions={sceneSuggestions}
                      recreatePrompt={recreatePrompt}
                      setRecreatePrompt={setRecreatePrompt}
                      regenerateSelectedScene={regenerateSelectedScene}
                      onRecreateScene={onRecreateScene}
                      onEdit={onEdit}
                      recreateError={recreateError}
                      pipeline={pipeline}
                      pipelineBRunId={pipelineBRunId}
                      storyboard={storyboard}
                      editPlan={editPlan}
                    />
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
