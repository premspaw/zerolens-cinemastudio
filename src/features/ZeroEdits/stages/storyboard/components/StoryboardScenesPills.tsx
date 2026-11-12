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
            className={`shrink-0 rounded-full border px-3 py-1 inline-flex items-center gap-1.5 transition-all duration-200 text-[11px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#D5FF40] cursor-pointer ${
              isSelected
                ? "border-2 border-[#2A2E3D] bg-[#D5FF40] text-[#0A0B0E] shadow-[0_4px_16px_rgba(0,0,0,0.5)] font-bold scale-[1.02]"
                : "border border-[#2A2E3D] bg-[#14161D] text-white hover:border-[#D5FF40]/60 hover:bg-[#1A1D27]"
            }`}
          >
            <span
              className={`mono text-[9px] font-black uppercase tracking-wider px-1.5 py-0.2 rounded-full ${
                isSelected
                  ? "bg-[#0A0B0E] text-[#D5FF40]"
                  : "bg-[#0C0C0E] border border-[#2A2E3D] text-[#C0C2B8]"
              }`}
            >
              0{sceneIndex + 1}
            </span>
            <span className="font-semibold whitespace-nowrap">{beat.label}</span>
            <span
              className={`mono text-[8.5px] whitespace-nowrap font-medium ${
                isSelected ? "text-[#0A0B0E]/80 font-bold" : "text-[#C0C2B8]"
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

