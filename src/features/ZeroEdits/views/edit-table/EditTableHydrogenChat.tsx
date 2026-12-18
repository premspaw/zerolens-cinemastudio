"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Brackets,
  ChevronUp,
  Loader2,
  Sparkles,
  Undo2,
  X,
  Zap,
} from "lucide-react";
import { cn } from "../../../../lib/utils";
import McpSticker from "../../components/McpSticker";
import EditShortcutField from "../../../../components/common/EditShortcutField";
import {
  type HydrogenChatMessage,
  type PinpointRange,
  formatTimecode,
} from "./editTableTypes";

const timelineCommands = [
  { id: "split", label: "Split Footage", text: "Split the clip at the playhead." },
  { id: "edit", label: "Edit Video", text: "Tighten the pauses, add clear captions and zoom in gently on key moments." },
  { id: "clean", label: "Remove Pauses", text: "Remove long pauses and keep natural breaks." },
  { id: "captions", label: "Add Captions", text: "Add clean, easy-to-read captions." },
  { id: "zoom", label: "Zoom In", text: "Zoom in gently for the next three seconds." },
  { id: "speed", label: "Change Speed", text: "Speed up this section to 1.5×." },
  { id: "animate", label: "Animate Text", text: "Add an animated title here that says “Watch this”." },
];

export type AssistantEngineId = "hydrogen" | "neon" | "codex" | "claude";
export type AssistantEffortId = "low" | "medium" | "high";

export interface EditTableBillingSummary {
  lastInputTokens: number;
  lastOutputTokens: number;
  lastTotalTokens: number;
  lastShortsBilled: number;
  sessionTotalTokens: number;
  sessionShortsBilled: number;
}

const EFFORT_OPTIONS: Array<{
  id: AssistantEffortId;
  label: string;
  desc: string;
}> = [
  { id: "low", label: "Low", desc: "Minimal tokens · Fast" },
  { id: "medium", label: "Med", desc: "Balanced detail" },
  { id: "high", label: "High", desc: "Maximum clarity" },
];

const ENGINE_OPTIONS: Array<{
  id: AssistantEngineId;
  label: string;
  desc: string;
  dot: string;
  disabled?: boolean;
}> = [
  { id: "hydrogen", label: "Hydrogen", desc: "Gemini editing assistant", dot: "bg-sky-400" },
  { id: "neon", label: "Neon", desc: "Fast edit brain", dot: "bg-[#D5FF40]" },
  { id: "codex", label: "OpenAI", desc: "GPT-6.3 Astra", dot: "bg-[#00FF87]" },
  { id: "claude", label: "Claude", desc: "Creative storytelling", dot: "bg-[#FFB067]" },
];

export interface EditTableAssistantContext {
  hasCaptions?: boolean;
  hasAnimations?: boolean;
  hasSfx?: boolean;
  hasTranscript?: boolean;
  hasFramingAnalysis?: boolean;
  framingPlacement?: string;
  framingSummary?: string;
  clipCount?: number;
  totalDurationSec?: number;
  activeTab?: string;
}

interface ChatSuggestionPill {
  label: string;
  prompt: string;
}

function buildContextualSuggestions({
  mode,
  selectedRange,
  playheadSec,
  messages,
  editorContext,
}: {
  mode: "edit" | "ask";
  selectedRange: PinpointRange | null;
  playheadSec: number;
  messages: HydrogenChatMessage[];
  editorContext?: EditTableAssistantContext;
}): ChatSuggestionPill[] {
  const tc = formatTimecode(playheadSec);
  const hasCaptions = Boolean(editorContext?.hasCaptions);
  const hasAnimations = Boolean(editorContext?.hasAnimations);
  const hasSfx = Boolean(editorContext?.hasSfx);
  const activeTab = editorContext?.activeTab || "";

  // 1. Active timeline selection takes highest priority
  if (selectedRange && selectedRange.end > selectedRange.start) {
    const start = formatTimecode(selectedRange.start);
    const end = formatTimecode(selectedRange.end);
    if (mode === "ask") {
      return [
        { label: `Should I cut ${start}–${end}?`, prompt: `Should I cut out ${start} to ${end}, or keep it?` },
        { label: "Best visual here?", prompt: `What motion graphic or visual fits best between ${start} and ${end}?` },
        { label: "Check pacing here", prompt: `How is the pacing and delivery between ${start} and ${end}?` },
      ];
    }
    return [
      { label: `Cut ${start}–${end}`, prompt: `Cut out ${start} to ${end}` },
      { label: "Speed 1.5x here", prompt: `Speed up ${start} to ${end} to 1.5x` },
      { label: "Add motion here", prompt: `Add a motion graphic animation from ${start} to ${end}` },
      { label: "Zoom punch here", prompt: `Add a smooth camera zoom punch from ${start} to ${end}` },
    ];
  }

  // 2. Ask mode (non-destructive advice)
  if (mode === "ask") {
    return [
      { label: "Review my 3s hook", prompt: "Review the first 3 seconds of my video and tell me how to make the hook stronger." },
      { label: "Best graphic placement?", prompt: "Based on my framing and script, where should animations or a speaker cutout go without covering my face?" },
      { label: "What slows pacing?", prompt: "Which parts or pauses are slowing down the pacing of this video?" },
      { label: "Best caption style?", prompt: "What caption style and size would fit this video best?" },
    ];
  }

  // 3. Follow-up suggestions based on the last applied edit operation
  const lastAssistantWithOps = [...messages]
    .reverse()
    .find((m) => m.role === "assistant" && Array.isArray(m.operations) && m.operations.length > 0);
  if (lastAssistantWithOps?.operations?.length) {
    const lastTools = new Set(lastAssistantWithOps.operations.map((o) => o.tool));
    const pills: ChatSuggestionPill[] = [];
    if (lastTools.has("pinpoint_cut")) {
      if (!hasCaptions) pills.push({ label: "Add bold captions", prompt: "Turn on Hormozi bold captions for the whole video" });
      if (!hasAnimations) pills.push({ label: "Add beat animations", prompt: "Generate beat-matched motion overlays for key moments" });
      pills.push({ label: "Add zoom cuts", prompt: "Add subtle punch-in camera motion on key emphasis moments" });
      if (!hasSfx) pills.push({ label: "Add sound effects", prompt: "Add subtle context-aware sound effects on transitions" });
      return pills.slice(0, 4);
    }
    if (lastTools.has("update_captions")) {
      pills.push({ label: "Make captions bigger", prompt: "Make the captions slightly larger and punchier" });
      if (!hasAnimations) pills.push({ label: "Add motion callouts", prompt: "Add animated motion callouts at key moments" });
      if (!hasSfx) pills.push({ label: "Add transition SFX", prompt: "Add crisp sound effects on scene beats" });
      pills.push({ label: "Tighten pauses", prompt: "Trim dead air and long silent pauses" });
      return pills.slice(0, 4);
    }
    if (lastTools.has("generate_motion_overlays") || lastTools.has("add_animation")) {
      if (!hasSfx) pills.push({ label: "Add matching SFX", prompt: "Add sound effects synced to the new animations" });
      pills.push({ label: "Put behind speaker", prompt: "Enable speaker cutout so graphics appear behind me" });
      if (!hasCaptions) pills.push({ label: "Add bold captions", prompt: "Add bold karaoke captions synced to speech" });
      pills.push({ label: "Tighten pauses", prompt: "Cut out remaining pauses and filler words" });
      return pills.slice(0, 4);
    }
    if (lastTools.has("plan_elevenlabs_sfx")) {
      if (!hasCaptions) pills.push({ label: "Add viral captions", prompt: "Add bold viral captions synced to speech" });
      pills.push({ label: "Add camera zoom", prompt: "Add dynamic camera motion to keep energy high" });
      pills.push({ label: "Cinematic grade", prompt: "Apply a clean cinematic color grade" });
      return pills.slice(0, 4);
    }
  }

  // 4. Active left-panel tab context
  if (activeTab === "captions") {
    return [
      { label: hasCaptions ? "Make captions bigger" : "Add Hormozi captions", prompt: hasCaptions ? "Make the captions larger and easier to read" : "Add bold Hormozi-style captions" },
      { label: "Move captions higher", prompt: "Move captions slightly higher into the safe zone" },
      { label: "Switch to clean style", prompt: "Switch captions to a clean minimal editorial style" },
    ];
  }
  if (activeTab === "motion") {
    return [
      { label: `Add motion at ${tc}`, prompt: `Add a clean animated callout graphic at ${tc}` },
      { label: "Auto beat overlays", prompt: "Generate beat-matched motion overlays across the video" },
      { label: "Graphic behind speaker", prompt: "Put motion graphics behind the speaker using cutout" },
    ];
  }
  if (activeTab === "backdrop") {
    return [
      { label: "Studio backdrop", prompt: "Switch background to a clean dark studio glow behind me" },
      { label: "Smooth zoom motion", prompt: "Add smooth push-in camera motion" },
      { label: "Cinematic color", prompt: "Apply a cinematic film color grade" },
    ];
  }

  // 5. Default fresh-video editing progression (adapts to what's missing)
  const fresh: ChatSuggestionPill[] = [
    { label: "Remove pauses", prompt: "Remove silent pauses and filler words cleanly" },
  ];
  if (!hasCaptions) fresh.push({ label: "Add viral captions", prompt: "Add bold viral captions synced to my speech" });
  if (!hasAnimations) fresh.push({ label: `Add motion at ${tc}`, prompt: `Add a key-point motion graphic at ${tc}` });
  if (!hasSfx) fresh.push({ label: "Add sound effects", prompt: "Add subtle sound effects on key transitions" });
  if (fresh.length < 4) fresh.push({ label: "Add zoom cuts", prompt: "Add dynamic punch-in camera motion for higher retention" });
  return fresh.slice(0, 4);
}

interface EditTableHydrogenChatProps {
  hasMedia: boolean;
  messages: HydrogenChatMessage[];
  isThinking: boolean;
  playheadSec: number;
  selectedRange: PinpointRange | null;
  onClearSelectedRange: () => void;
  onSeekTo: (sec: number) => void;
  onSendMessage: (text: string, mode: "ask" | "edit") => void | Promise<boolean | void>;
  onOpenVideo: () => void;
  canUndo: boolean;
  onUndo: () => void;
  engine?: AssistantEngineId;
  onChangeEngine?: (engine: AssistantEngineId) => void;
  effort?: AssistantEffortId;
  onChangeEffort?: (effort: AssistantEffortId) => void;
  billing?: EditTableBillingSummary | null;
  editorContext?: EditTableAssistantContext;
}

function ChatMessageBody({ text, isUser }: { text: string; isUser: boolean }) {
  const lines = String(text || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length <= 1) {
    return <p className="text-pretty">{text}</p>;
  }

  const blocks: Array<{ type: "p" | "ul"; items: string[] }> = [];
  for (const line of lines) {
    const bulletMatch = line.match(/^(?:[•\-*]|\d+[.)])\s+(.*)$/);
    if (bulletMatch) {
      const prev = blocks[blocks.length - 1];
      if (prev && prev.type === "ul") {
        prev.items.push(bulletMatch[1]);
      } else {
        blocks.push({ type: "ul", items: [bulletMatch[1]] });
      }
    } else {
      blocks.push({ type: "p", items: [line] });
    }
  }

  return (
    <div className="space-y-2">
      {blocks.map((block, idx) =>
        block.type === "p" ? (
          <p key={idx} className="text-pretty font-medium text-white/95">
            {block.items[0]}
          </p>
        ) : (
          <ul key={idx} className="space-y-1.5 pl-0.5">
            {block.items.map((item, itemIdx) => (
              <li key={itemIdx} className="flex items-start gap-2 text-pretty">
                <span
                  aria-hidden="true"
                  className={cn(
                    "mt-[7px] size-1.5 rounded-full shrink-0",
                    isUser ? "bg-[#0A0B0E]" : "bg-[#D5FF40]"
                  )}
                />
                <span className={isUser ? "text-[#0A0B0E]" : "text-[#E6E9F2]"}>{item}</span>
              </li>
            ))}
          </ul>
        )
      )}
    </div>
  );
}

export default function EditTableHydrogenChat({
  hasMedia,
  messages,
  isThinking,
  playheadSec,
  selectedRange,
  onClearSelectedRange,
  onSeekTo,
  onSendMessage,
  onOpenVideo,
  canUndo,
  onUndo,
  engine = "hydrogen",
  onChangeEngine,
  effort = "low",
  onChangeEffort,
  billing = null,
  editorContext,
}: EditTableHydrogenChatProps) {
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [mode, setMode] = useState<"edit" | "ask">("edit");
  const [draft, setDraft] = useState("");
  const [engineMenuOpen, setEngineMenuOpen] = useState(false);
  const [effortMenuOpen, setEffortMenuOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const activeEngineOption =
    ENGINE_OPTIONS.find((opt) => opt.id === engine && !opt.disabled) || ENGINE_OPTIONS[0];
  const activeEffortOption =
    EFFORT_OPTIONS.find((opt) => opt.id === effort) || EFFORT_OPTIONS[0];
  const contextualSuggestions = React.useMemo(
    () =>
      hasMedia
        ? buildContextualSuggestions({
            mode,
            selectedRange,
            playheadSec,
            messages,
            editorContext,
          })
        : [],
    [hasMedia, mode, selectedRange, playheadSec, messages, editorContext]
  );

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isThinking]);


  const submit = async () => {
    const clean = draft.trim();
    if (!clean || (mode === "edit" && clean.startsWith("/")) || isThinking || !hasMedia) return;
    setDraft("");
    if (await onSendMessage(clean, mode) === false) setDraft(current => current || clean);
  };

  return (
    <aside
      aria-label="AI Edit Assistant"
      style={{ fontFamily: "'Poppins', 'Plus Jakarta Sans', sans-serif" }}
      className="edit-panel-glass w-full lg:w-[332px] xl:w-[356px] shrink-0 border-l border-white/[0.08] bg-gradient-to-b from-[#141722] to-[#0D0F16] flex flex-col h-full min-h-0"
    >
      <header className="shrink-0 border-b border-white/10 p-2.5">
        <div className="relative overflow-hidden rounded-xl border border-white/15 min-h-[76px] px-3.5 py-3 flex items-center justify-between gap-2 shadow-[0_8px_24px_rgba(12,10,32,0.45),inset_0_1px_0_rgba(255,255,255,0.22)]">
          <img
            src="/assets/edit-assistant-banner.jpg"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right select-none"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#19113A]/85 via-[#1B1340]/45 to-transparent" />
          <div className="relative flex items-center justify-between gap-2 w-full">
            <div className="min-w-0 max-w-[74%]">
              <h3 className="text-[15px] font-extrabold tracking-tight text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.65)] truncate">
                Edit with AI
              </h3>
              <p className="mt-0.5 text-[11.5px] font-medium text-white/90 tabular-nums drop-shadow-[0_1px_3px_rgba(0,0,0,0.65)] truncate">
                {hasMedia
                  ? `Playhead ${formatTimecode(playheadSec)} · ${editorContext?.hasFramingAnalysis ? "Frame-aware" : "Describe any edit"}`
                  : "Cut, caption & polish in seconds"}
              </p>
            </div>
            {canUndo && (
              <button
                type="button"
                onClick={onUndo}
                className="h-7 px-2.5 rounded-lg border border-white/25 bg-black/55 backdrop-blur-md hover:border-[#D5FF40]/70 inline-flex items-center gap-1 text-[10px] font-bold text-white transition shrink-0 cursor-pointer shadow-sm"
              >
                <Undo2 className="size-3" />
                <span>Undo</span>
              </button>
            )}
          </div>
        </div>
        <McpSticker className="mt-2 hidden w-full lg:inline-flex" />
      </header>

      {/* Active Selected Range Pill (only shown when a range is selected) */}
      {selectedRange && (
        <div className="px-3.5 py-2 border-b border-white/[0.07] bg-[#0F1219] flex items-center justify-between gap-2 shrink-0">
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
        </div>
      )}

      <div ref={scrollRef} role="log" aria-label="Edit conversation" className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-3">
        {!hasMedia && (
          <div className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-3 space-y-2">
            <p className="text-[12.5px] leading-relaxed text-[#C9CFE0]">
              Upload up to five clips in the editor, then describe any edit or ask for suggestions.
            </p>
            <div className="flex flex-wrap gap-1.5">
              {["Auto Cuts", "Captions", "Motion", "Sound FX"].map((tag) => (
                <span
                  key={tag}
                  className="rounded-md border border-white/[0.08] bg-black/35 px-2 py-0.5 text-[10px] font-semibold text-[#9EA6BC]"
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>
        )}
        {messages.map((msg) => {
          const isUser = msg.role === "user";
          return (
            <div
              key={msg.id}
              className={cn("flex flex-col", isUser ? "items-end" : "items-start")}
            >
              <div
                className={cn(
                  "max-w-[94%] rounded-2xl px-3.5 py-2.5 font-['Inter',_'Poppins',_system-ui,_sans-serif] text-[13px] leading-[1.6] tracking-[-0.005em] antialiased",
                  isUser
                    ? "border border-[#F0FF9E]/75 bg-gradient-to-b from-[#E5FF6B] via-[#D5FF40] to-[#A6CE18] text-[#0A0B0E] font-semibold rounded-br-sm shadow-[0_6px_18px_rgba(213,255,64,0.18)]"
                    : "border border-white/[0.09] bg-gradient-to-b from-[#1B1F2D] to-[#141722] text-[#F1F3F9] font-normal rounded-bl-sm shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                )}
              >
                <ChatMessageBody text={msg.text} isUser={isUser} />
                {!isUser && msg.responseSource && <div className="mt-1 text-[10px] text-[#C0C2B8]">{msg.responseSource}</div>}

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
                          : op.tool === "split_at"
                          ? "Split Footage"
                          : op.tool === "set_speed"
                          ? `${op.rate || 2}x Speed`
                          : op.tool === "set_camera_preset"
                          ? `Camera · ${(op.cameraPreset || "motion").replace("_", " ")}`
                          : op.tool === "generate_motion_overlays"
                          ? "Animations"
                          : op.tool === "enable_speaker_cutout"
                          ? "Speaker Cutout"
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

        {hasMedia && !isThinking && !messages.some(m => m.role === "user") && (
          <div className="grid gap-2">
            <p className="text-xs text-[#ABB2C6]">Try a prompt</p>
            {[
              ["Remove long pauses", "Remove long pauses"],
              ["Add captions", "Add captions in the spoken language"],
              ["Animate key ideas", selectedRange ? "Animate the selected phrase" : "Animate the key ideas in my script"],
              ["Suggest improvements", "Where could I tighten the pacing?"],
            ].map(([label, prompt]) => (
              <button key={label} type="button"
                onClick={() => {
                  setMode(prompt.endsWith("?") ? "ask" : "edit");
                  setDraft(prompt);
                  inputRef.current?.focus();
                }}
                className="rounded-lg border border-white/10 px-3 py-2.5 text-left text-xs text-white hover:border-[#D5FF40]/60 focus-visible:ring-2 focus-visible:ring-[#D5FF40]">
                {label}
              </button>
            ))}
          </div>
        )}
        {isThinking && (
          <div className="flex items-center gap-2 rounded-2xl border border-white/[0.09] bg-[#181C28] px-3.5 py-2.5 text-xs text-[#C0C2B8] w-fit">
            <Loader2 className="size-3.5 animate-spin text-[#D5FF40]" />
            <span>{mode === "ask" ? "Reviewing your timeline" : "Working on your edit"}</span>
          </div>
        )}
      </div>

      {/* Sleek Studio Chat Composer */}
      <div className="p-3 bg-gradient-to-t from-[#0D1018] to-[#111520] border-t border-white/[0.07] shrink-0 space-y-1.5">
        {hasMedia && (
          <div className="flex items-center justify-between gap-2 pb-1">
            <div className="flex rounded-lg bg-black/30 p-0.5" role="group" aria-label="Chat mode">
              {(["edit", "ask"] as const).map(value => (
                <button key={value} type="button" aria-pressed={mode === value} disabled={isThinking}
                  onClick={() => setMode(value)}
                  className="rounded-md px-3 py-1.5 text-xs font-semibold text-[#B4BBCE] aria-pressed:bg-white/10 aria-pressed:text-[#D5FF40] focus-visible:ring-2 focus-visible:ring-[#D5FF40]">
                  {value === "edit" ? "Edit" : "Ask"}
                </button>
              ))}
            </div>
            <button type="button" onClick={onOpenVideo} className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs text-white hover:border-[#D5FF40] focus-visible:ring-2 focus-visible:ring-[#D5FF40]">
              <Sparkles className="size-3.5 text-[#D5FF40]" /> AI Video
            </button>
          </div>
        )}
        {/* Clean Micro Strip Above Chat Bar: Used Tokens */}
        {billing && billing.sessionTotalTokens > 0 && (
          <div className="flex items-center justify-between px-1">
            <span
              title={`Last run: ${billing.lastTotalTokens.toLocaleString()} tokens (${billing.lastInputTokens.toLocaleString()} in / ${billing.lastOutputTokens.toLocaleString()} out) · ${billing.lastShortsBilled} Short${billing.lastShortsBilled === 1 ? "" : "s"}\nSession total: ${billing.sessionTotalTokens.toLocaleString()} tokens · ${billing.sessionShortsBilled} Short${billing.sessionShortsBilled === 1 ? "" : "s"}`}
              className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#9EA3B5] mono tabular-nums"
            >
              <Zap className="size-3 text-[#D5FF40] shrink-0" />
              <span>
                {billing.sessionTotalTokens >= 1000
                  ? `${(billing.sessionTotalTokens / 1000).toFixed(1)}k`
                  : billing.sessionTotalTokens}{" "}
                tokens used
              </span>
              <span className="text-white/25">·</span>
              <span className="text-[#D5FF40]">
                {billing.sessionShortsBilled} {billing.sessionShortsBilled === 1 ? "Short" : "Shorts"}
              </span>
            </span>
          </div>
        )}

        {hasMedia && !isThinking && contextualSuggestions.length > 0 && (
          <div
            aria-label="Contextual edit suggestions"
            className="flex items-center gap-1.5 overflow-x-auto scrollbar-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden pb-0.5"
          >
            {contextualSuggestions.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => onSendMessage(item.prompt, mode)}
                className="shrink-0 rounded-full border border-white/[0.11] bg-[#141825] hover:border-[#D5FF40]/60 hover:bg-[#1C2414] hover:text-[#D5FF40] px-2.5 py-1 text-[10.5px] font-semibold text-[#C8CEE0] whitespace-nowrap transition cursor-pointer"
              >
                {item.label}
              </button>
            ))}
          </div>
        )}

        <div className="rounded-[20px] border border-white/[0.11] bg-[#0B0E16] focus-within:border-[#D5FF40]/70 focus-within:shadow-[0_0_0_3px_rgba(213,255,64,0.08)] px-3.5 pt-3 pb-2.5 flex flex-col gap-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_8px_24px_rgba(0,0,0,0.4)] transition-all">
          <EditShortcutField
            inputRef={inputRef}
            commands={hasMedia && mode === "edit" ? timelineCommands : []}
            onPick={id => setDraft(timelineCommands.find(item => item.id === id)?.text || "")}
            aria-label={mode === "ask" ? "Ask about your video" : "Describe an edit"}
            rows={2}
            value={draft}
            disabled={!hasMedia || isThinking}
            onChange={setDraft}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                submit();
              }
            }}
            placeholder={
              hasMedia
                ? mode === "ask" ? "Ask a question without changing the timeline" : selectedRange ? "Describe a change or type /" : "Describe an edit or type / for shortcuts"
                : "Upload a video to start"
            }
            className="w-full max-h-32 bg-transparent font-['Inter',_'Poppins',_system-ui,_sans-serif] text-[13px] text-white placeholder:text-[#767C90] resize-none focus:outline-none leading-relaxed"
          />
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              {/* Pill Engine Drop-Up Selector */}
              <div className="relative">
                {engineMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-30"
                      onClick={() => setEngineMenuOpen(false)}
                    />
                    <div className="absolute left-0 bottom-full mb-2 z-40 w-48 rounded-2xl border border-white/[0.12] bg-[#141825]/98 backdrop-blur-xl p-1.5 shadow-[0_16px_40px_rgba(0,0,0,0.75)] space-y-0.5">
                      {ENGINE_OPTIONS.map((opt) => {
                        const active = activeEngineOption.id === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={opt.disabled}
                            onClick={() => {
                              if (opt.disabled) return;
                              onChangeEngine?.(opt.id);
                              setEngineMenuOpen(false);
                            }}
                            className={cn(
                              "w-full rounded-xl px-2.5 py-2 text-left flex items-center justify-between gap-2 transition",
                              opt.disabled
                                ? "opacity-45 cursor-not-allowed"
                                : active
                                ? "bg-[#22283A] text-white cursor-pointer"
                                : "text-[#C5CAD8] hover:bg-white/[0.06] hover:text-white cursor-pointer"
                            )}
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <span className={cn("size-2 rounded-full shrink-0", opt.dot)} />
                              <span className="min-w-0">
                                <span className="block text-[11.5px] font-bold leading-tight">{opt.label}</span>
                                <span className="block text-[9.5px] text-[#858CA0] leading-tight">{opt.desc}</span>
                              </span>
                            </span>
                            {opt.disabled ? (
                              <span className="rounded-full bg-white/[0.06] px-1.5 py-0.5 mono text-[8px] font-bold uppercase text-[#858CA0] shrink-0">
                                Soon
                              </span>
                            ) : active ? (
                              <span className="size-1.5 rounded-full bg-[#D5FF40] shrink-0" />
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
                <button
                  type="button"
                  aria-expanded={engineMenuOpen}
                  onClick={() => {
                    setEffortMenuOpen(false);
                    setEngineMenuOpen((open) => !open);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.12] bg-[#161B29] hover:border-[#D5FF40]/50 hover:bg-[#1B2133] px-2.5 py-1 text-[10.5px] font-bold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] transition cursor-pointer"
                >
                  <span className={cn("size-2 rounded-full shrink-0 shadow-[0_0_6px_currentColor]", activeEngineOption.dot)} />
                  <span>{activeEngineOption.label}</span>
                  <ChevronUp className={cn("size-3 text-[#8E93A4] transition-transform", engineMenuOpen && "rotate-180")} />
                </button>
              </div>

              {/* Pill Low / Med / High Capacity Drop-Up Selector */}
              {onChangeEffort && (
                <div className="relative">
                  {effortMenuOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-30"
                        onClick={() => setEffortMenuOpen(false)}
                      />
                      <div className="absolute left-0 bottom-full mb-2 z-40 w-44 rounded-2xl border border-white/[0.12] bg-[#141825]/98 backdrop-blur-xl p-1.5 shadow-[0_16px_40px_rgba(0,0,0,0.75)] space-y-0.5">
                        {EFFORT_OPTIONS.map((opt) => {
                          const active = activeEffortOption.id === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                onChangeEffort(opt.id);
                                setEffortMenuOpen(false);
                              }}
                              className={cn(
                                "w-full rounded-xl px-2.5 py-2 text-left flex items-center justify-between gap-2 transition cursor-pointer",
                                active
                                  ? "bg-[#22283A] text-white"
                                  : "text-[#C5CAD8] hover:bg-white/[0.06] hover:text-white"
                              )}
                            >
                              <span className="min-w-0">
                                <span className="block text-[11.5px] font-bold leading-tight">{opt.label}</span>
                                <span className="block text-[9.5px] text-[#858CA0] leading-tight">{opt.desc}</span>
                              </span>
                              {active && <span className="size-1.5 rounded-full bg-[#D5FF40] shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}
                  <button
                    type="button"
                    aria-expanded={effortMenuOpen}
                    aria-label="Select AI capacity"
                    onClick={() => {
                      setEngineMenuOpen(false);
                      setEffortMenuOpen((open) => !open);
                    }}
                    className="inline-flex items-center gap-1 rounded-full border border-white/[0.12] bg-[#161B29] hover:border-[#D5FF40]/50 hover:bg-[#1B2133] px-2.5 py-1 text-[10.5px] font-bold text-[#D5FF40] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] transition cursor-pointer"
                  >
                    <span>{activeEffortOption.label}</span>
                    <ChevronUp className={cn("size-3 text-[#8E93A4] transition-transform", effortMenuOpen && "rotate-180")} />
                  </button>
                </div>
              )}
            </div>

            <button data-zl-action="generate"
              type="button"
              aria-label={mode === "ask" ? "Send question" : "Send edit"}
              title="Send (Enter)"
              disabled={!hasMedia || isThinking || !draft.trim() || (mode === "edit" && draft.trimStart().startsWith("/"))}
              onClick={submit}
              className="group h-9 px-3 rounded-full border border-[#F0FF9E]/85 bg-gradient-to-b from-[#E9FF7A] via-[#D5FF40] to-[#9BC412] text-[#0A0B0E] inline-flex items-center gap-1.5 text-[11.5px] font-extrabold tracking-tight shadow-[inset_0_1px_0_rgba(255,255,255,0.8),0_4px_14px_rgba(213,255,64,0.3)] hover:brightness-105 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_6px_18px_rgba(213,255,64,0.42)] active:scale-[0.97] disabled:opacity-35 disabled:shadow-none transition-all shrink-0 cursor-pointer"
            >
              {isThinking ? (
                <>
                  <Loader2 className="size-3.5 animate-spin stroke-[2.5]" />
                  <span>Working</span>
                </>
              ) : (
                <>
                  <span>Send</span>
                  <span className="hidden sm:grid size-5 rounded-full bg-[#0A0B0E]/15 place-items-center transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                    <ArrowUpRight className="size-3.5 stroke-[2.7]" />
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
