import React from "react";
import { 
  type AgentTemplate,
  type ScriptDraft, 
  type ScriptLength, 
  scriptLengthOptions, 
  durationLabel 
} from "../types";

interface ScriptEditorControlsProps {
  draftView: "storyboard" | "complete" | "film";
  onSetDraftView: (view: "storyboard" | "complete" | "film") => void;
  scriptLength: ScriptLength;
  onSetScriptLength: (len: ScriptLength) => void;
  suggestedScriptLength: ScriptLength | null;
  estimateWords: number;
  estimateSeconds: number;
  onCompleteRewrite: () => void;
  activeDraft: ScriptDraft | null;
  chatLoading: boolean;
  loadingScript: boolean;
  agentTemplate?: AgentTemplate;
}

export default function ScriptEditorControls({
  draftView,
  onSetDraftView,
  scriptLength,
  onSetScriptLength,
  suggestedScriptLength,
  estimateWords,
  estimateSeconds,
  onCompleteRewrite,
  activeDraft,
  chatLoading,
  loadingScript,
  agentTemplate = "creator-voice",
}: ScriptEditorControlsProps) {
  const showFilmTab = agentTemplate === "film-writer" || Boolean(activeDraft?.scenes?.length);
  return (
    <div className="relative mt-2.5 flex shrink-0 flex-wrap items-center justify-between gap-2 font-['Poppins',sans-serif]">
      {/* View Switcher Pills */}
      <div
        className="inline-flex rounded-full border border-[#2A2E3D] bg-[#0A0B0E] p-0.5"
        role="tablist"
        aria-label="Script view"
      >
        {showFilmTab && (
          <button
            type="button"
            role="tab"
            aria-selected={draftView === "film"}
            onClick={() => onSetDraftView("film")}
            className={`rounded-full px-3.5 py-1 text-[9.5px] font-bold transition cursor-pointer ${
              draftView === "film"
                ? "bg-[#D5FF40] text-[#0A0B0E] shadow-sm font-black"
                : "text-[#C0C2B8] hover:text-white"
            }`}
          >
            Film / Series Deck
          </button>
        )}
        <button
          type="button"
          role="tab"
          aria-selected={draftView === "storyboard"}
          onClick={() => onSetDraftView("storyboard")}
          className={`rounded-full px-3.5 py-1 text-[9.5px] font-bold transition cursor-pointer ${
            draftView === "storyboard"
              ? "bg-[#D5FF40] text-[#0A0B0E] shadow-sm font-black"
              : "text-[#C0C2B8] hover:text-white"
          }`}
        >
          Storyboard
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={draftView === "complete"}
          onClick={() => onSetDraftView("complete")}
          className={`rounded-full px-3.5 py-1 text-[9.5px] font-bold transition cursor-pointer ${
            draftView === "complete"
              ? "bg-[#D5FF40] text-[#0A0B0E] shadow-sm font-black"
              : "text-[#C0C2B8] hover:text-white"
          }`}
        >
          Complete Script
        </button>
      </div>

      {/* Target Length Selector (Compact 30s/45s/60s + Dropdown + Suggested Fit) */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[8.5px] font-bold uppercase tracking-wider text-[#949EBA]">
          Duration
        </span>

        {/* Quick 30s / 45s (Default) / 60s pills */}
        {([30, 45, 60] as ScriptLength[]).map((seconds) => (
          <button
            key={seconds}
            type="button"
            onClick={() => onSetScriptLength(seconds)}
            aria-pressed={scriptLength === seconds}
            title={`Target ${durationLabel(seconds)}`}
            className={`rounded-full border px-2.5 py-0.5 font-mono text-[9px] font-bold transition cursor-pointer ${
              scriptLength === seconds
                ? "border-[#D5FF40] bg-[#D5FF40] text-[#0A0B0E] font-black shadow-xs"
                : "border-[#282D3D] bg-[#0A0B0E] text-[#c5c9ae] hover:border-[#D5FF40]/60 hover:text-white"
            }`}
          >
            {durationLabel(seconds)}
          </button>
        ))}

        {/* Compact Dropdown for all / extended durations */}
        <select
          aria-label="Select script duration"
          value={scriptLength}
          onChange={(e) => onSetScriptLength(Number(e.target.value) as ScriptLength)}
          className={`rounded-full border px-2.5 py-0.5 font-mono text-[9px] font-bold outline-none transition cursor-pointer ${
            scriptLength > 60
              ? "border-[#D5FF40] bg-[#D5FF40] text-[#0A0B0E]"
              : "border-[#282D3D] bg-[#0A0B0E] text-[#FFFFFF] hover:border-[#D5FF40]/60"
          }`}
        >
          {scriptLengthOptions.map((seconds) => (
            <option
              key={seconds}
              value={seconds}
              className="bg-[#12141C] text-[#FFFFFF]"
            >
              {durationLabel(seconds)}
              {seconds === 45 ? " (Default)" : ""}
            </option>
          ))}
        </select>

        {/* Context-Aware Suggestion Pill based on selected story/memory */}
        {suggestedScriptLength && (
          <button
            type="button"
            onClick={() => onSetScriptLength(suggestedScriptLength)}
            className="rounded-full border border-[#00FF87]/45 bg-[#00FF87]/12 px-2.5 py-0.5 font-mono text-[8.5px] font-bold text-[#00FF87] hover:bg-[#00FF87]/22 transition cursor-pointer"
          >
            {suggestedScriptLength === scriptLength
              ? `Suggested ${durationLabel(suggestedScriptLength)} ✓`
              : `Suggested: ${durationLabel(suggestedScriptLength)}`}
          </button>
        )}

        {estimateWords > 0 && (
          <span className="hidden font-mono text-[8px] text-[#949EBA] xl:inline">
            ({estimateWords}w ≈ {estimateSeconds}s)
          </span>
        )}
      </div>

      {/* Full Rewrite Button */}
      <button
        type="button"
        onClick={onCompleteRewrite}
        disabled={!activeDraft || chatLoading || loadingScript}
        className="rounded-full border border-[#2A2E3D] bg-[#0A0B0E] px-3 py-1 text-[8.5px] font-bold text-[#C0C2B8] transition hover:border-[#D5FF40] hover:text-white disabled:opacity-40 cursor-pointer"
      >
        Full Rewrite
      </button>
    </div>
  );
}

