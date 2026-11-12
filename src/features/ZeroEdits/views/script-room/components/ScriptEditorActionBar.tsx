import React from "react";
import { Check, Copy, LockKeyhole, UnlockKeyhole, Video, ArrowRight } from "lucide-react";
import { type ScriptDraft, draftText } from "../types";

interface ScriptEditorActionBarProps {
  activeDraft: ScriptDraft;
  copied: boolean;
  onCopyScript: () => void;
  scriptLocked: boolean;
  onToggleScriptLock: () => void;
  onOpenRecording: () => void;
  onSwitchToStudio?: (fullScriptText?: string, title?: string) => void;
}

export default function ScriptEditorActionBar({
  activeDraft,
  copied,
  onCopyScript,
  scriptLocked,
  onToggleScriptLock,
  onOpenRecording,
  onSwitchToStudio,
}: ScriptEditorActionBarProps) {
  return (
    <div className="mt-2.5 flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[#2A2E3D] pt-2.5 font-['Poppins',sans-serif]">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onCopyScript}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#2A2E3D] bg-[#14161D] px-3 py-1 text-[9px] font-bold text-[#C0C2B8] transition hover:border-[#D5FF40] hover:text-white cursor-pointer"
        >
          {copied ? <Check size={11} className="text-[#D5FF40]" /> : <Copy size={11} />}
          <span>{copied ? "Copied" : "Copy"}</span>
        </button>

        <details className="group relative">
          <summary className="cursor-pointer list-none rounded-full border border-[#2A2E3D] bg-[#14161D] px-3 py-1 text-[9px] font-bold text-[#C0C2B8] hover:border-[#D5FF40] hover:text-white transition">
            Why this works
          </summary>
          <div className="absolute bottom-9 left-0 z-30 w-[min(380px,calc(100vw-48px))] rounded-[16px] border border-[#2A2E3D] bg-[#14161D] p-3.5 text-[9.5px] leading-relaxed text-[#C0C2B8] shadow-2xl">
            <p>
              {activeDraft.whyThisWorks ||
                activeDraft.qualityReview?.summary ||
                `Z shaped the opening, hook, and payoff around your memory, reviewing every sentence for spoken cadence.`}
            </p>
          </div>
        </details>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onToggleScriptLock}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[9.5px] font-bold transition cursor-pointer ${
            scriptLocked
              ? "border-[#D5FF40] bg-[#D5FF40]/20 text-[#D5FF40]"
              : "border-[#2A2E3D] bg-[#14161D] text-[#C0C2B8] hover:border-[#D5FF40] hover:text-white"
          }`}
        >
          {scriptLocked ? <UnlockKeyhole size={11} /> : <LockKeyhole size={11} />}
          <span>{scriptLocked ? "Unlock" : "Lock Script"}</span>
        </button>

        <button
          type="button"
          onClick={onOpenRecording}
          disabled={!scriptLocked}
          className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#2A2E3D] bg-[#D5FF40] hover:bg-[#C0EC2B] px-3.5 py-1 text-[9.5px] font-black text-[#0A0B0E] transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer shadow-xs"
        >
          <Video size={11} />
          <span>Teleprompter</span>
        </button>

        {scriptLocked && onSwitchToStudio && (
          <button
            type="button"
            onClick={() => onSwitchToStudio(draftText(activeDraft), activeDraft.title)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#D5FF40] bg-[#0C0C0E] px-3.5 py-1 text-[9.5px] font-bold text-[#D5FF40] transition hover:bg-[#D5FF40] hover:text-[#0A0B0E] cursor-pointer"
          >
            <span>Edit</span>
            <ArrowRight size={11} />
          </button>
        )}
      </div>
    </div>
  );
}

