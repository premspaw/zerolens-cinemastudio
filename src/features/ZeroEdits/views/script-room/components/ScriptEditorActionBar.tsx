import React from "react";
import { Check, Copy } from "lucide-react";
import {
  Icon3DCamera,
  Icon3DScissors,
  Icon3DShield,
} from "@zeroedits/components/SketchDirectorIcons";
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
              ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
              : "border-[#2A2E3D] bg-[#14161D] text-[#C0C2B8] hover:border-amber-400/50 hover:text-amber-200"
          }`}
        >
          <Icon3DShield className="w-3.5 h-3.5 shrink-0" />
          <span>{scriptLocked ? "Unlock" : "Lock Script"}</span>
        </button>

        <button
          type="button"
          onClick={onOpenRecording}
          disabled={!scriptLocked}
          className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/40 bg-sky-500/20 hover:bg-sky-500/30 px-3.5 py-1 text-[9.5px] font-bold text-sky-100 transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer shadow-xs"
        >
          <Icon3DCamera className="w-3.5 h-3.5 shrink-0" />
          <span>Teleprompter</span>
        </button>

        {scriptLocked && onSwitchToStudio && (
          <button
            type="button"
            onClick={() => onSwitchToStudio(draftText(activeDraft), activeDraft.title)}
            className="inline-flex items-center gap-1.5 rounded-full border border-violet-400/40 bg-violet-500/15 px-3.5 py-1 text-[9.5px] font-bold text-violet-200 transition hover:bg-violet-500/25 hover:text-white cursor-pointer"
          >
            <Icon3DScissors className="w-3.5 h-3.5 shrink-0" />
            <span>Edit</span>
          </button>
        )}
      </div>
    </div>
  );
}

