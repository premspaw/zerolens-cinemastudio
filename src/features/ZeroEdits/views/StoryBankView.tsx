"use client";

import React from "react";
import { useStoryBankStudio } from "./storybank/hooks/useStoryBankStudio";
import { StoryBankHeader } from "./storybank/components/StoryBankHeader";
import { StoryBankSidebar } from "./storybank/components/StoryBankSidebar";
import { StoryBankMain } from "./storybank/components/StoryBankMain";
import { StoryBankRightPanel } from "./storybank/components/StoryBankRightPanel";
import { StoryBankModals } from "./storybank/components/StoryBankModals";
import {
  type StoryBankViewProps,
  type ScriptBeatCard,
  type CompactMemoryLog,
  type ScriptAngleOption,
  DEFAULT_BEATS,
  buildScriptAnglesForMemory,
} from "./storybank/storyBankConstants";

export default function StoryBankView(props: StoryBankViewProps) {
  const studio = useStoryBankStudio(props);
  const {
    leftDrawerOpen,
    setLeftDrawerOpen,
    rightDrawerOpen,
    setRightDrawerOpen,
    userName,
  } = studio;

  return (
    <div
      className="bg-[#0C0C0E] text-white relative overflow-x-clip px-1 sm:px-2 py-0.5 min-h-[calc(100vh-60px)] font-sans"
      style={{
        backgroundImage:
          "radial-gradient(circle at 1px 1px, rgba(213,255,64,0.04) 1px, transparent 0)",
        backgroundSize: "24px 24px",
      }}
    >
      {/* Soft Ambient Radial Glows in Behance TravelMate Neon Lime & Slate tones */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="absolute -top-[30%] left-[20%] w-[70%] h-[60%] rounded-full blur-[120px] opacity-[0.08]"
          style={{
            background: "radial-gradient(circle, #D5FF40 0%, transparent 70%)",
          }}
        />
        <div
          className="absolute top-[10%] right-[5%] w-[45%] h-[50%] rounded-full blur-[120px] opacity-[0.05]"
          style={{
            background: "radial-gradient(circle, #C0C2B8 0%, transparent 70%)",
          }}
        />
        <div
          className="absolute bottom-0 left-0 w-[50%] h-[40%] rounded-full blur-[120px] opacity-[0.05]"
          style={{
            background: "radial-gradient(circle, #D5FF40 0%, transparent 70%)",
          }}
        />
      </div>

      {/* Sticky Studio Sub-Header Bar */}
      <StoryBankHeader studio={studio} />

      {/* 3-Column Studio Grid: Left (Memory Bank) | Center (Script Lab) | Right (Trending) */}
      <div className="mx-auto max-w-[1600px] grid grid-cols-1 lg:grid-cols-[230px_1fr_290px] gap-2.5 sm:gap-3 items-start relative z-10 pt-2">
        <StoryBankSidebar studio={studio} />
        <StoryBankMain studio={studio} />
        <StoryBankRightPanel studio={studio} />

        {/* Mobile Backdrop */}
        {(leftDrawerOpen || rightDrawerOpen) && (
          <div
            className="lg:hidden fixed inset-0 bg-black/60 backdrop-blur-sm z-30"
            onClick={() => {
              setLeftDrawerOpen(false);
              setRightDrawerOpen(false);
            }}
          />
        )}
      </div>

      {/* Footer */}
      <footer className="mx-auto max-w-[1600px] px-3 py-3 text-center text-[10px] mono text-[#C0C2B8]/70">
        crafted for {userName} • ZeroEdits Script Lab • High Retention 60fps
      </footer>

      {/* Modals, Teleprompter & Recording Overlays */}
      <StoryBankModals studio={studio} />
    </div>
  );
}

// Re-export types and helpers for external consumers
export {
  type ScriptBeatCard,
  type CompactMemoryLog,
  type ScriptAngleOption,
  type StoryBankViewProps,
  DEFAULT_BEATS,
  buildScriptAnglesForMemory,
};
