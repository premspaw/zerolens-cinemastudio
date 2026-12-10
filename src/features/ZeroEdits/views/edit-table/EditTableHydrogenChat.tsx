"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Brackets,
  Camera,
  Loader2,
  Scissors,
  Send,
  Sparkles,
  Undo2,
  X,
} from "lucide-react";
import { cn } from "../../../../lib/utils";
import Pip from "../../components/Pip";
import {
  type HydrogenChatMessage,
  type PinpointRange,
  formatTimecode,
} from "./editTableTypes";
import type { MotionSuggestion } from "./editTableMotionMatcher";

interface EditTableHydrogenChatProps {
  hasMedia: boolean;
  messages: HydrogenChatMessage[];
  isThinking: boolean;
  playheadSec: number;
  selectedRange: PinpointRange | null;
  onClearSelectedRange: () => void;
  onSeekTo: (sec: number) => void;
  onSendMessage: (text: string) => void;
  motionSuggestions?: MotionSuggestion[];
  onApplySuggestion?: (s: MotionSuggestion) => void;
  canUndo: boolean;
  onUndo: () => void;
}

const BASE_QUICK_CHIPS = [
  { label: "Auto-Clean Video", prompt: "Auto-clean fillers, double words, retakes, and pauses" },
  { label: "Beast Fast Cuts", prompt: "Apply Beast fast-paced cuts and punch-in zooms" },
  { label: "Add Sound Effects", prompt: "Add sound effects matched to my video" },
  { label: "Paper Card Graphics", prompt: "Generate Paper Card motion graphics matched to my spoken words" },
  { label: "Manim Diagrams", prompt: "Generate Manim explainer diagrams matched to my spoken words" },
  { label: "Maya: Neon Studio", prompt: "Maya: change background to a sleek neon studio" },
  { label: "Maya: Orbit Cam", prompt: "Maya: add smooth 360 camera orbit movement" },
  { label: "Maya: 45° Angle", prompt: "Maya: switch to a 45 degree side camera angle" },
  { label: "2x Speed", prompt: "Speed up this range to 2x" },
  { label: "Beast Captions", prompt: "Switch captions to Beast style" },
];

const REFERENCE_CAMERA_EDIT_TEMPLATE = [
  "Maya AI: Edit the selected timeline range using its source video as the visual reference.",
  "Match the source clip's camera height, starting framing, lens perspective, subject placement, lighting, and pacing. Preserve the same person's identity, wardrobe, location, performance, dialogue, and timing.",
  "Camera move: begin from the source framing, then make a smooth, deliberate dolly push-in toward the subject while keeping the same eye-line and perspective.",
  "Apply only this requested move. Keep the subject clearly framed, avoid extra cuts, pans, orbiting, or switching to a different viewpoint, and preserve natural motion.",
].join("\n");

export default function EditTableHydrogenChat({
  hasMedia,
  messages,
  isThinking,
  playheadSec,
  selectedRange,
  onClearSelectedRange,
  onSeekTo,
  onSendMessage,
  motionSuggestions = [],
  onApplySuggestion,
  canUndo,
  onUndo,
}: EditTableHydrogenChatProps) {
  const [draft, setDraft] = useState("");
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isThinking]);

  const submit = () => {
    const clean = draft.trim();
    if (!clean || isThinking || !hasMedia) return;
    setDraft("");
    onSendMessage(clean);
  };

  const insertReferenceCameraTemplate = () => {
    setDraft((current) =>
      current.trim()
        ? `${current.trim()}\n\n${REFERENCE_CAMERA_EDIT_TEMPLATE}`
        : REFERENCE_CAMERA_EDIT_TEMPLATE
    );
  };

  return (
    <aside
      aria-label="AI Edit Assistant"
      style={{ fontFamily: "'Poppins', 'Plus Jakarta Sans', sans-serif" }}
      className="w-full lg:w-[332px] xl:w-[356px] shrink-0 border-l border-white/[0.08] bg-gradient-to-b from-[#141722] to-[#0D0F16] flex flex-col h-full min-h-0"
    >
      {/* Stylish Studio Director Banner */}
      <div
        className="relative overflow-hidden px-3.5 py-3 border-b border-white/[0.1] shrink-0"
        style={{
          background:
            "linear-gradient(135deg, #1B2318 0%, #121724 52%, #0E121D 100%)",
        }}
      >
        {/* Subtle studio halftone grid + ambient lime glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-25"
          style={{
            backgroundImage:
              "radial-gradient(rgba(213,255,64,0.32) 1px, transparent 1px)",
            backgroundSize: "14px 14px",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-10 -right-8 size-32 rounded-full bg-[#D5FF40]/20 blur-2xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-12 -left-6 size-28 rounded-full bg-[#00FF87]/15 blur-2xl"
        />

        <div className="relative z-10 flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {/* Live Animated Pip Mascot */}
            <div className="relative size-12 rounded-2xl border border-[#D5FF40]/35 bg-[#0D111A]/85 shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_8px_20px_rgba(0,0,0,0.45)] grid place-items-center shrink-0 overflow-visible">
              <Pip
                size="sm"
                mood={isThinking ? "thinking" : hasMedia ? "happy" : "idle"}
                action={isThinking ? "bounce" : "float"}
                interactive={true}
              />
              <span
                aria-hidden="true"
                className="absolute -top-1 -right-1 size-2.5 rounded-full bg-[#00FF87] border-2 border-[#121724] shadow-[0_0_8px_#00FF87]"
              />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h3
                  style={{ fontFamily: "'Space Grotesk', 'Poppins', sans-serif" }}
                  className="text-[14px] font-bold tracking-tight text-white truncate"
                >
                  Edit Assistant
                </h3>
                <span className="inline-flex items-center gap-1 rounded-full border border-[#D5FF40]/40 bg-[#D5FF40]/15 px-1.5 py-0.5 mono text-[8.5px] font-extrabold text-[#D5FF40] uppercase tracking-wider shrink-0">
                  <Sparkles className="size-2.5" />
                  <span>{isThinking ? "Working" : "Live"}</span>
                </span>
              </div>
              <p className="text-[10.5px] text-[#B8C0D4] font-medium truncate mt-0.5">
                Direct cuts, overlays, captions &amp; Maya AI in plain English
              </p>
            </div>
          </div>

          {canUndo && (
            <button
              type="button"
              onClick={onUndo}
              className="h-7 px-2.5 rounded-xl border border-white/[0.14] bg-black/45 backdrop-blur-md hover:border-[#D5FF40]/60 inline-flex items-center gap-1 text-[10px] font-bold text-[#D7DBE6] hover:text-white transition shrink-0 cursor-pointer"
            >
              <Undo2 className="size-3" />
              <span>Undo</span>
            </button>
          )}
        </div>

        {/* Mini capability pills */}
        <div className="relative z-10 mt-2.5 flex items-center gap-1.5 flex-wrap">
          {[
            { label: "Pinpoint Cuts", tone: "text-[#D5FF40] border-[#D5FF40]/25 bg-[#D5FF40]/10" },
            { label: "AI Overlays", tone: "text-[#38BDF8] border-[#38BDF8]/25 bg-[#38BDF8]/10" },
            { label: "Maya AI", tone: "text-[#C084FC] border-[#C084FC]/25 bg-[#C084FC]/10" },
            { label: "Captions", tone: "text-[#00FF87] border-[#00FF87]/25 bg-[#00FF87]/10" },
          ].map((tag) => (
            <span
              key={tag.label}
              className={cn(
                "rounded-md border px-1.5 py-0.5 mono text-[8.5px] font-bold tracking-tight",
                tag.tone
              )}
            >
              {tag.label}
            </span>
          ))}
        </div>
      </div>

      {/* Active Timestamp Target Pill */}
      <div className="px-3.5 py-2 border-b border-white/[0.07] bg-[#0F1219] flex items-center justify-between gap-2 shrink-0">
        {selectedRange ? (
          <>
            <div className="inline-flex items-center gap-1.5 mono tabular-nums text-[10.5px] font-bold text-[#00FF87]">
              <Brackets className="size-3.5" />
              <span>
                Selected: {formatTimecode(selectedRange.start)} to {formatTimecode(selectedRange.end)}
              </span>
            </div>
            <button
              type="button"
              aria-label="Clear Selected Range"
              onClick={onClearSelectedRange}
              className="size-5 rounded-lg bg-[#1A1E2B] grid place-items-center text-[#C0C2B8] hover:text-white cursor-pointer"
            >
              <X className="size-3" />
            </button>
          </>
        ) : (
          <div className="inline-flex items-center gap-1.5 mono tabular-nums text-[10.5px] text-[#C0C2B8]">
            <Scissors className="size-3 text-[#D5FF40]" />
            <span>At Playhead: {formatTimecode(playheadSec)}</span>
          </div>
        )}
      </div>

      {/* Chat Stream */}
      <div ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-3">
        {messages.map((msg) => {
          const isUser = msg.role === "user";
          return (
            <div
              key={msg.id}
              className={cn("flex flex-col", isUser ? "items-end" : "items-start")}
            >
              <div
                className={cn(
                  "max-w-[92%] rounded-2xl px-3.5 py-2.5 text-[12.5px] leading-[1.5] tracking-[-0.01em]",
                  isUser
                    ? "border border-[#F0FF9E]/75 bg-gradient-to-b from-[#E5FF6B] via-[#D5FF40] to-[#A6CE18] text-[#0A0B0E] font-semibold rounded-br-sm shadow-[0_6px_18px_rgba(213,255,64,0.18)]"
                    : "border border-white/[0.09] bg-gradient-to-b from-[#1B1F2D] to-[#141722] text-[#F1F3F9] font-normal rounded-bl-sm shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                )}
              >
                <p className="text-pretty">{msg.text}</p>

                {!isUser && msg.operations && msg.operations.length > 0 && (
                  <div className="mt-2 pt-2 border-t border-white/[0.08] flex flex-wrap gap-1.5">
                    {msg.operations.map((op, i) => {
                      const jumpSec =
                        typeof op.startSec === "number"
                          ? op.startSec
                          : typeof op.timeSec === "number"
                          ? op.timeSec
                          : null;
                      const friendlyLabel =
                        op.tool === "pinpoint_cut"
                          ? "Trimmed"
                          : op.tool === "set_speed"
                          ? `${op.rate || 2}x Speed`
                          : op.tool === "set_camera_preset"
                          ? `Camera · ${(op.cameraPreset || "motion").replace("_", " ")}`
                          : op.tool === "generate_motion_overlays"
                          ? "Motion Graphics"
                          : op.tool === "plan_elevenlabs_sfx"
                          ? "Sound Effects"
                          : op.tool === "set_background_sam"
                          ? "Backdrop"
                          : op.tool === "maya_video_edit"
                          ? `Maya · ${op.label || "AI Video"}`
                          : op.tool === "update_captions"
                          ? "Captions"
                          : op.tool === "add_animation"
                          ? String(op.template || "").startsWith("three_")
                            ? "3D Motion"
                            : "Animation"
                          : "Updated";
                      return (
                        <button
                          key={`${msg.id}-op-${i}`}
                          type="button"
                          onClick={() => {
                            if (jumpSec !== null) onSeekTo(jumpSec);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#D5FF40]/40 bg-[#D5FF40]/12 px-2 py-0.5 mono tabular-nums text-[9.5px] font-bold text-[#D5FF40] hover:bg-[#D5FF40]/20 cursor-pointer"
                        >
                          <Sparkles className="size-2.5" />
                          <span>{friendlyLabel}</span>
                          {jumpSec !== null && <span>{formatTimecode(jumpSec)}</span>}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
              <span className="mt-1 mono text-[9px] text-[#7E828E] px-1">
                {isUser ? "You" : "Assistant"} · {msg.timestamp}
              </span>
            </div>
          );
        })}

        {isThinking && (
          <div className="flex items-center gap-2 rounded-2xl border border-white/[0.09] bg-[#181C28] px-3.5 py-2.5 text-xs text-[#C0C2B8] w-fit">
            <Loader2 className="size-3.5 animate-spin text-[#D5FF40]" />
            <span>Applying edit to timeline</span>
          </div>
        )}
      </div>

      {/* Quick Action Chips */}
      <div className="px-3 pt-2 pb-1 border-t border-white/[0.07] bg-[#12151E] flex items-center gap-1.5 overflow-x-auto scrollbar-none shrink-0">
        {BASE_QUICK_CHIPS.map((item) => (
          <button
            key={item.label}
            type="button"
            disabled={!hasMedia || isThinking}
            onClick={() => onSendMessage(item.prompt)}
            className="shrink-0 rounded-xl border border-white/[0.09] bg-[#191D29] hover:border-[#D5FF40]/50 px-2.5 py-1 text-[10.5px] font-semibold text-[#C0C2B8] hover:text-white disabled:opacity-40 transition cursor-pointer"
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Tactile Input Console */}
      <div className="p-3 bg-[#12151E] shrink-0">
        <div className="rounded-2xl border border-white/[0.1] bg-[#0A0C12] focus-within:border-[#D5FF40] p-2 flex items-end gap-2 shadow-inner transition-colors">
          <textarea
            rows={2}
            value={draft}
            disabled={!hasMedia || isThinking}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submit();
              }
            }}
            placeholder={
              hasMedia
                ? 'Ask for an edit (e.g. "Auto-clean pauses", "Add chalkboard diagram", "Maya: neon studio")'
                : "Drop a video on the stage to start chatting"
            }
            className="flex-1 bg-transparent text-xs text-white placeholder:text-[#7E828E] resize-none focus:outline-none leading-relaxed px-1"
          />
          <button
            type="button"
            aria-label="Insert reference camera edit template"
            title="Insert reference camera edit template"
            disabled={!hasMedia || isThinking}
            onClick={insertReferenceCameraTemplate}
            className="h-8 rounded-xl border border-white/[0.12] bg-[#171B25] px-2 text-[#D5FF40] inline-flex items-center justify-center gap-1 hover:border-[#D5FF40]/55 disabled:opacity-35 transition shrink-0 cursor-pointer"
          >
            <Camera className="size-3.5" />
            <span className="text-[9px] font-bold">Template</span>
          </button>
          <button
            type="button"
            aria-label="Send Edit Instruction"
            disabled={!hasMedia || isThinking || !draft.trim()}
            onClick={submit}
            className="size-8 rounded-xl border border-[#F0FF9E]/75 bg-gradient-to-b from-[#E5FF6B] via-[#D5FF40] to-[#9BC412] text-[#0A0B0E] grid place-items-center shadow-[inset_0_1px_0_rgba(255,255,255,0.7),0_2px_0_#597505] hover:brightness-105 active:translate-y-[1px] disabled:opacity-35 transition shrink-0 cursor-pointer"
          >
            <Send className="size-3.5 stroke-[2.4]" />
          </button>
        </div>
      </div>
    </aside>
  );
}
