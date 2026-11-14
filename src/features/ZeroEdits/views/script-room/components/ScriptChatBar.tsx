"use client";

import React, { useEffect, useRef, useState } from "react";
import { ChevronDown, Loader2, Mic, MicOff, Send, Tag, X } from "lucide-react";
import { Icon3DBook, Icon3DSparkles } from "@zeroedits/components/SketchDirectorIcons";
import Pip from "@zeroedits/components/Pip";
import { type ChatLine, type SavedScriptItem, type ScriptDraft } from "../types";

interface ScriptChatBarProps {
  storyMode: "memory" | "direct";
  onSetStoryMode: (mode: "memory" | "direct") => void;
  memoriesCount: number;
  chat: ChatLine[];
  message: string;
  onMessageChange: (val: string) => void;
  onSend: () => void;
  chatLoading: boolean;
  voiceCapturing: boolean;
  voiceTranscribing: boolean;
  onToggleVoice: () => void;
  activeDraft: ScriptDraft | null;
  activeMemory: any;
  loadingScript: boolean;
  recalledScripts?: SavedScriptItem[];
  onToggleTagScript?: (id: string, label?: string) => void;
}

export function ScriptChatBar({
  storyMode, onSetStoryMode, memoriesCount, chat, message, onMessageChange, onSend,
  chatLoading, voiceCapturing, voiceTranscribing, onToggleVoice, activeDraft, activeMemory, loadingScript,
  recalledScripts = [], onToggleTagScript,
}: ScriptChatBarProps) {
  const [historyOpen, setHistoryOpen] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);
  const isSendDisabled = !message.trim() || chatLoading || (storyMode === "memory" && (!activeMemory || !activeDraft || loadingScript));

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [chat, chatLoading, historyOpen]);

  return (
    <section aria-label="Chat with Z about this script" className="absolute bottom-2 left-1/2 z-[70] w-[min(860px,calc(100%_-_20px))] -translate-x-1/2">
      <div className="oks-chat-dock-highlight relative overflow-hidden rounded-[22px] backdrop-blur-2xl">
        {/* Top Luminous Phosphor Highlight Ribbon */}
        <div
          className="h-[2.5px] w-full"
          style={{
            background: "linear-gradient(90deg, #D5FF40 0%, #00FF87 55%, #ffdada 100%)",
          }}
        />
        {/* Conversation history */}
        {chat.length > 0 && (
          <div className="border-b border-[#242836]">
            <button type="button" onClick={() => setHistoryOpen(v => !v)} className="flex w-full items-center justify-between px-4 py-2 text-[11px] font-black uppercase tracking-[0.14em] text-zinc-400 hover:text-white">
              <span>Conversation with Z · {chat.length}</span>
              <ChevronDown size={14} className={`transition ${historyOpen ? "rotate-180" : ""}`} />
            </button>
            {historyOpen && (
              <div ref={scrollRef} className="max-h-[180px] space-y-2 overflow-y-auto px-3.5 pb-3">
                {chat.map((line, i) => (
                  <div key={i} className={`flex ${line.role === "you" ? "justify-end" : "justify-start"}`}>
                    <div className={`max-w-[86%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed ${line.role === "you" ? "rounded-br-md bg-[#D5FF40] font-medium text-black" : "rounded-bl-md border border-[#242836] bg-[#171A22] text-zinc-100"}`}>
                      <span className={`mb-0.5 block text-[9px] font-black uppercase tracking-[0.14em] ${line.role === "you" ? "text-black/50" : "text-[#D5FF40]"}`}>{line.role === "you" ? "You" : "Z"}</span>
                      <span className="whitespace-pre-wrap">{line.text}</span>
                    </div>
                  </div>
                ))}
                {chatLoading && (
                  <div className="flex justify-start"><div className="flex items-center gap-2 rounded-2xl rounded-bl-md border border-[#242836] bg-[#171A22] px-3.5 py-2.5 text-[13px] text-zinc-300"><Loader2 size={13} className="animate-spin text-[#D5FF40]" /> Z is rewriting in your voice…</div></div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Mode selector + Active Recalled Episode/Script Tags */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 pt-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="inline-flex items-center gap-1 rounded-full border border-[#2A2E3D] bg-[#14161D] p-0.5" role="group" aria-label="Choose story source">
              <button type="button" onClick={() => onSetStoryMode("memory")} disabled={!memoriesCount} aria-pressed={storyMode === "memory"} className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10.5px] font-bold transition cursor-pointer disabled:opacity-40 ${storyMode === "memory" ? "border border-emerald-400/50 bg-emerald-500/20 text-emerald-200" : "border border-transparent text-zinc-400 hover:text-white"}`}><Icon3DBook className="w-3 h-3 shrink-0" /><span>Use a memory</span></button>
              <button type="button" onClick={() => onSetStoryMode("direct")} aria-pressed={storyMode === "direct"} className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10.5px] font-bold transition cursor-pointer ${storyMode === "direct" ? "border border-violet-400/50 bg-violet-500/20 text-violet-200" : "border border-transparent text-zinc-400 hover:text-white"}`}><Icon3DSparkles className="w-3 h-3 shrink-0" /><span>Start with my story</span></button>
            </div>

            {recalledScripts.map((rs) => (
              <span
                key={rs.id}
                className="inline-flex items-center gap-1 rounded-full border border-[#00FF87]/50 bg-[#00FF87]/15 px-2 py-0.5 font-mono text-[9px] font-bold text-[#00FF87]"
                title={`Z recalls this script: ${rs.title}`}
              >
                <Tag size={9} />
                <span className="max-w-[130px] truncate">
                  @{rs.episodeNumber ? `Ep ${rs.episodeNumber}: ${rs.title}` : rs.title}
                </span>
                {onToggleTagScript && (
                  <button
                    type="button"
                    onClick={() => onToggleTagScript(rs.id, rs.title)}
                    className="rounded-full p-0.5 hover:bg-[#00FF87]/25 cursor-pointer"
                    aria-label="Remove recalled script"
                  >
                    <X size={9} />
                  </button>
                )}
              </span>
            ))}
          </div>
          <span className="hidden text-[10px] text-zinc-500 sm:block">
            {recalledScripts.length > 0
              ? `Z recalls ${recalledScripts.length} tagged episode(s) for continuity`
              : storyMode === "direct"
              ? "Tell Z what happened — it becomes a story."
              : "Z grounds this in your selected memory."}
          </span>
        </div>

        {/* Composer */}
        <form onSubmit={(e) => { e.preventDefault(); onSend(); }} className="mx-2.5 my-2 flex items-end gap-2 rounded-[16px] border border-[#323A52] bg-[#0A0C12]/90 px-2.5 py-1.5 shadow-inner transition focus-within:border-[#D5FF40]/80">
          <span className="mb-0.5 grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-full border border-[#D5FF40]/50 bg-[#141824] shadow-[0_0_12px_rgba(213,255,64,0.2)]">
            <Pip mood={chatLoading ? "thinking" : "listening"} size={28} interactive={false} className="!m-0" />
          </span>
          <textarea
            value={message}
            onChange={(e) => onMessageChange(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); onSend(); } }}
            disabled={chatLoading || voiceTranscribing || (storyMode === "memory" && (!activeDraft || loadingScript))}
            rows={1}
            placeholder={storyMode === "direct" ? (activeDraft ? "Tell Z what to change, or share another story…" : "Tell Z what happened today — it will become a story…") : activeDraft ? "Tell Z what to change — “make the hook sharper”, “shorter lines”…" : "Z is preparing the first draft for this memory…"}
            className="max-h-[96px] min-h-[34px] min-w-0 flex-1 resize-none bg-transparent px-1 py-1 text-[13.5px] leading-relaxed text-white outline-none placeholder:text-zinc-400 disabled:opacity-50"
          />
          <button type="button" onClick={onToggleVoice} disabled={voiceTranscribing || chatLoading} title="Speak your story or a script change" aria-label={voiceCapturing ? "Stop recording voice" : "Speak to Z"} className={`mb-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full border transition disabled:opacity-40 ${voiceCapturing ? "border-red-500 bg-red-500/20 text-red-400" : "border-[#323A52] bg-[#161A28] text-zinc-200 hover:border-[#D5FF40] hover:text-[#D5FF40]"}`}>
            {voiceCapturing ? <MicOff size={14} /> : voiceTranscribing ? <Loader2 size={14} className="animate-spin" /> : <Mic size={14} />}
          </button>
          <button type="submit" disabled={isSendDisabled} className="mb-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#D5FF40] to-[#00FF87] text-black shadow-[0_0_14px_rgba(213,255,64,0.4)] transition hover:brightness-110 active:scale-95 disabled:opacity-35" aria-label="Send to Z">
            {chatLoading ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
          </button>
        </form>
      </div>
    </section>
  );
}
