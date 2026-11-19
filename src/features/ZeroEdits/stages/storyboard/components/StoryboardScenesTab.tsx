import React, { useState } from "react";
import { motion } from "framer-motion";
import { RefreshCw, LayoutList, LayoutGrid, Clock, Play } from "lucide-react";
import Pip, { PIP_MOOD_META, inferPipScenePersona } from "@zeroedits/components/Pip";
import { StoryboardBeat, sceneTiming } from "../storyboardTypes";
import StoryboardScenesPills from "./StoryboardScenesPills";
import StoryboardSceneRecreateComposer from "./StoryboardSceneRecreateComposer";
import StoryboardSceneInspectCard from "./StoryboardSceneInspectCard";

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
  cycling,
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
  activeScene,
  script,
  visual,
  voiceover,
  sceneDetails,
  editPlan,
  pipeline,
  pipelineBRunId,
  storyboard,
  onSeekTime,
}: StoryboardScenesTabProps) {
  const [viewMode, setViewMode] = useState<"card" | "overview">("card");

  const toggleRecreate = () => {
    setCycling(false);
    if (recreateOpenForScene === activeIndex) {
      setRecreateOpenForScene(null);
    } else {
      setRecreateOpenForScene(activeIndex);
      setRecreatePrompt("");
      setFastPacedEdit(false);
      setRecreateStartSec(
        typeof activeScene.start === "number" ? String(activeScene.start) : ""
      );
      setRecreateEndSec(
        typeof activeScene.end === "number" ? String(activeScene.end) : ""
      );
    }
  };

  const scenePersona = inferPipScenePersona(activeScene, activeIndex, beats.length);
  const sceneMood = scenePersona.mood;

  return (
    <div className="font-['Geist',sans-serif] bg-[#0A0B0E]">
      {/* Pill-Style Scene Selector */}
      <StoryboardScenesPills
        beats={beats}
        activeIndex={activeIndex}
        setSelectedScene={setSelectedScene}
        setCycling={setCycling}
      />

      <div className="px-3 pt-2 pb-3 sm:px-3.5 sm:pb-3.5">
        {/* Play/Pause, View Mode, and Recreate Header Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 text-[10.5px] font-semibold">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCycling(!cycling)}
              className="text-sky-300 hover:text-sky-200 hover:underline cursor-pointer"
            >
              {cycling ? "Pause scenes" : "Play scenes"}
            </button>
            <span className="text-[#2A2E3D]">·</span>
            {/* View Mode Toggle */}
            <div className="inline-flex items-center gap-1 rounded bg-[#14161D] p-0.5 border border-[#2A2E3D]">
              <button
                type="button"
                onClick={() => setViewMode("card")}
                title="Single Scene Card View"
                className={`px-1.5 py-0.5 rounded text-[9.5px] flex items-center gap-1 cursor-pointer transition ${
                  viewMode === "card"
                    ? "bg-sky-500/20 text-sky-200 border border-sky-400/40 font-bold"
                    : "text-[#C0C2B8] hover:text-white"
                }`}
              >
                <LayoutGrid size={10} />
                <span>Focus</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("overview")}
                title="All Scenes Overview View"
                className={`px-1.5 py-0.5 rounded text-[9.5px] flex items-center gap-1 cursor-pointer transition ${
                  viewMode === "overview"
                    ? "bg-sky-500/20 text-sky-200 border border-sky-400/40 font-bold"
                    : "text-[#C0C2B8] hover:text-white"
                }`}
              >
                <LayoutList size={10} />
                <span>Overview</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={disabled || isRecreatingScene}
              onClick={toggleRecreate}
              className="inline-flex items-center gap-1 rounded-full border border-violet-400/45 bg-violet-500/20 text-violet-200 hover:bg-violet-500/30 px-2.5 py-0.5 text-[10px] font-bold transition cursor-pointer disabled:opacity-50"
            >
              <RefreshCw size={10} className={isRecreatingScene ? "animate-spin" : ""} />
              <span>
                {recreateOpenForScene === activeIndex
                  ? "Close Recreate"
                  : `Recreate Scene ${activeIndex + 1}`}
              </span>
            </button>
          </div>
        </div>

        {/* View Mode 1: All Scenes Overview (Smart & Short List) */}
        {viewMode === "overview" ? (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between px-1 text-[9px] mono font-bold uppercase tracking-widest text-[#9CA3AF]">
              <span>Storyline Breakdown ({beats.length} beats)</span>
              <span>Click beat to preview</span>
            </div>

            {beats.map((beat, bIdx) => {
              const isSelected = activeIndex === bIdx;
              const beatText = beat.spokenReference || beat.script || beat.voiceover || beat.description || "";
              return (
                <div
                  key={`${beat.id || bIdx}`}
                  onClick={() => {
                    setSelectedScene(bIdx);
                    setCycling(false);
                    if (typeof beat.start === "number" && onSeekTime) {
                      onSeekTime(beat.start);
                    }
                  }}
                  className={`rounded-lg border p-2 transition cursor-pointer flex items-center justify-between gap-2 ${
                    isSelected
                      ? "border-sky-400/60 bg-sky-500/10 shadow-2xs"
                      : "border-[#2A2E3D]/50 bg-[#12141A] hover:border-sky-400/35"
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <span
                      className={`mono text-[9px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                        isSelected
                          ? "bg-sky-400 text-[#0A0B0E]"
                          : "bg-[#0A0B0E] text-[#9CA3AF] border border-[#2A2E3D]"
                      }`}
                    >
                      0{bIdx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] font-bold text-white truncate">
                          {beat.label}
                        </span>
                        <span className="mono text-[8.5px] text-sky-300/90 font-medium shrink-0">
                          {sceneTiming(beat)}
                        </span>
                      </div>
                      {beatText && (
                        <p className="text-[10px] text-[#A1A1AA] truncate mt-0.5">
                          &ldquo;{beatText}&rdquo;
                        </p>
                      )}
                    </div>
                  </div>

                  <span className={`mono text-[9px] font-bold shrink-0 ${isSelected ? "text-emerald-300" : "text-sky-300/80"}`}>
                    {isSelected ? "Active" : "Jump"}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          /* View Mode 2: Focused Scene Card */
          <motion.article
            key={activeIndex}
            initial={{ opacity: 0, y: 8, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.35 }}
            aria-label={`Scene ${activeIndex + 1}: ${activeScene.label}`}
            className="overflow-hidden rounded-xl border border-[#2A2E3D] bg-[#14161D] shadow-[0_4px_18px_rgba(0,0,0,0.5)]"
          >
            <div className="px-3.5 py-3 sm:px-4">
              {/* Meta status bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 mono text-[8.5px] uppercase tracking-[0.12em] text-[#C0C2B8]">
                <span className="text-sky-300 font-semibold">
                  Scene {String(activeIndex + 1).padStart(2, "0")} /{" "}
                  {String(beats.length).padStart(2, "0")}
                </span>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0C0C0E] border border-[#2A2E3D] px-2 py-0.5 text-[8.5px] font-bold text-white">
                    <Pip mood={sceneMood} size={15} interactive={false} />
                    <span>Zee: {PIP_MOOD_META[sceneMood]?.label}</span>
                  </span>
                  <span className="text-[#9CA3AF]">{sceneTiming(activeScene)}</span>
                </div>
              </div>

              {/* Inline Single-Scene Recreate Composer */}
              {recreateOpenForScene === activeIndex && (
                <StoryboardSceneRecreateComposer
                  activeIndex={activeIndex}
                  activeScene={activeScene}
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

              {/* Scene Header & Spoken Dialogue */}
              <h4 className="mt-2 text-[10px] font-black uppercase tracking-widest text-sky-300">
                {activeScene.label}
              </h4>
              <div className="mt-1.5 border-l-2 border-amber-400/80 pl-2.5">
                <p className="mb-0.5 mono text-[8px] uppercase tracking-widest text-amber-300/90">
                  {script ? "Spoken Dialogue (Synced)" : "Visual storytelling"}
                </p>
                <p
                  className={`whitespace-pre-wrap break-words ${
                    script
                      ? "font-['Geist',sans-serif] text-[15px] sm:text-[16px] leading-[1.5] text-white font-medium"
                      : "text-[12px] leading-relaxed text-[#949EBA]"
                  }`}
                >
                  {script || "This scene is led by visuals, with no on-screen text specified."}
                </p>
              </div>

              {/* Interactive Scene-Aware Zee Director Reaction (hidden while generating so StoryboardBottomActions shows a single status box) */}
              {!disabled && (
                <div className="mt-3 rounded-xl border border-[#2A2E3D]/80 bg-[#0D0F16] px-3 py-2">
                  <Pip
                    mood={scenePersona.mood}
                    action={scenePersona.action}
                    size={44}
                    orientation="horizontal"
                    interactive={true}
                    showDialogue={true}
                    question={scenePersona.commentary}
                  />
                </div>
              )}
            </div>

            {/* Voiceover, Visual, and Motion Details */}
            <StoryboardSceneInspectCard
              activeIndex={activeIndex}
              voiceover={voiceover}
              visual={visual}
              sceneDetails={sceneDetails}
            />
          </motion.article>
        )}
      </div>
    </div>
  );
}
