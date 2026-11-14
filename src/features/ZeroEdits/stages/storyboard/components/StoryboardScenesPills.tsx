import React from "react";
import { StoryboardBeat, sceneTiming } from "../storyboardTypes";

interface StoryboardScenesPillsProps {
  beats: StoryboardBeat[];
  activeIndex: number;
  setSelectedScene: (idx: number) => void;
  setCycling: (c: boolean) => void;
}

export default function StoryboardScenesPills({
  beats,
  activeIndex,
  setSelectedScene,
  setCycling,
}: StoryboardScenesPillsProps) {
  return (
    <div
      aria-label="Choose a storyboard scene"
      className="flex items-center gap-1.5 overflow-x-auto px-4 py-2.5 scrollbar-none border-b border-[#2A2E3D] bg-[#0A0B0E] font-['Poppins',sans-serif]"
    >
      {beats.map((beat, sceneIndex) => {
        const isSelected = activeIndex === sceneIndex;
        return (
          <button
            key={`${beat.id}-${sceneIndex}`}
            type="button"
            aria-pressed={isSelected}
            onClick={() => {
              setSelectedScene(sceneIndex);
              setCycling(false);
            }}
            className={`shrink-0 rounded-full border px-3 py-1 inline-flex items-center gap-1.5 transition-all duration-200 text-[11px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400 cursor-pointer ${
              isSelected
                ? "border-sky-400/60 bg-sky-500/20 text-white shadow-[0_4px_14px_rgba(56,189,248,0.18)] font-bold scale-[1.02]"
                : "border-[#2A2E3D] bg-[#14161D] text-[#C0C2B8] hover:border-sky-400/40 hover:text-white hover:bg-[#1A1D27]"
            }`}
          >
            <span
              className={`mono text-[9px] font-black uppercase tracking-wider px-1.5 py-0.2 rounded-full ${
                isSelected
                  ? "bg-sky-400 text-[#0A0B0E]"
                  : "bg-[#0C0C0E] border border-[#2A2E3D] text-[#9CA3AF]"
              }`}
            >
              0{sceneIndex + 1}
            </span>
            <span className="font-semibold whitespace-nowrap">{beat.label}</span>
            <span
              className={`mono text-[8.5px] whitespace-nowrap font-medium ${
                isSelected ? "text-sky-200 font-bold" : "text-[#9CA3AF]"
              }`}
            >
              · {sceneTiming(beat)}
            </span>
          </button>
        );
      })}
    </div>
  );
}

