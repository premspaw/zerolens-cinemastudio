import React from "react";
import { motion } from "framer-motion";
import { Mic, Loader2 } from "lucide-react";

interface ScriptEditorDictationBannerProps {
  voiceCapturing: boolean;
  voiceTranscribing: boolean;
  pendingTranscript: string;
  liveTranscript: string;
  lastDictation: string;
  chatLoading: boolean;
  onToggleVoiceInput: () => void;
  onCancelVoiceInput: () => void;
  onUseVoiceTranscript: () => void;
  onPendingTranscriptChange: (val: string) => void;
}

export default function ScriptEditorDictationBanner({
  voiceCapturing,
  voiceTranscribing,
  pendingTranscript,
  liveTranscript,
  lastDictation,
  chatLoading,
  onToggleVoiceInput,
  onCancelVoiceInput,
  onUseVoiceTranscript,
  onPendingTranscriptChange,
}: ScriptEditorDictationBannerProps) {
  return (
    <div className="mb-2 shrink-0 rounded-[16px] border border-[#2A2E3D] bg-[#14161D] p-3 font-['Poppins',sans-serif] shadow-md">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className={`grid h-7 w-7 place-items-center rounded-full border ${voiceCapturing ? "bg-[#FF3B5C]/15 text-[#FF3B5C] border-[#FF3B5C]/40" : "bg-[#D5FF40]/15 text-[#D5FF40] border-[#D5FF40]/30"}`}>
            {voiceCapturing ? (
              <motion.span className="flex h-3 items-center gap-[2px]" aria-hidden="true">
                {[0, 1, 2, 3].map((bar) => (
                  <motion.i
                    key={bar}
                    className="block w-[2px] rounded-full bg-current"
                    animate={{ scaleY: [0.35, 1, 0.45] }}
                    transition={{
                      duration: 0.65,
                      repeat: Infinity,
                      delay: bar * 0.11,
                      ease: "easeInOut",
                    }}
                    style={{ height: 12 }}
                  />
                ))}
              </motion.span>
            ) : voiceTranscribing ? (
              <Loader2 size={13} className="animate-spin text-[#D5FF40]" />
            ) : (
              <Mic size={13} />
            )}
          </span>
          <div>
            <p className={`text-[9px] font-black uppercase tracking-[.12em] ${voiceCapturing ? "text-[#FF3B5C]" : "text-[#D5FF40]"}`}>
              {voiceCapturing
                ? "Z is listening"
                : voiceTranscribing
                ? "Transcribing voice"
                : "Dictated Note"}
            </p>
            <p className="text-[8px] text-[#C0C2B8]">
              {voiceCapturing
                ? "Speak naturally. Words appear live."
                : voiceTranscribing
                ? "Processing transcript..."
                : "Enter to send · Shift+Enter for new line."}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {voiceCapturing && (
            <button
              type="button"
              onClick={() => void onToggleVoiceInput()}
              className="rounded-full border border-[#2A2E3D] bg-[#0C0C0E] px-2.5 py-1 text-[8.5px] font-bold text-white hover:border-[#D5FF40] transition cursor-pointer"
            >
              Stop &amp; review
            </button>
          )}
          {(voiceCapturing || voiceTranscribing) && (
            <button
              type="button"
              onClick={onCancelVoiceInput}
              className="rounded-full border border-red-500/30 bg-red-500/10 px-2.5 py-1 text-[8.5px] font-bold text-red-400 hover:bg-red-500/20 transition cursor-pointer"
            >
              Cancel
            </button>
          )}
          {pendingTranscript && (
            <>
              <button
                type="button"
                onClick={onCancelVoiceInput}
                className="rounded-full border border-red-500/30 bg-red-500/10 px-2.5 py-1 text-[8.5px] font-bold text-red-400 cursor-pointer"
              >
                Discard
              </button>
              <button
                type="button"
                onClick={onUseVoiceTranscript}
                disabled={chatLoading}
                className="rounded-full border border-[#2A2E3D] bg-[#D5FF40] hover:bg-[#C0EC2B] px-3.5 py-1 text-[8.5px] font-bold text-[#0A0B0E] disabled:opacity-50 cursor-pointer shadow-xs"
              >
                Go →
              </button>
            </>
          )}
        </div>
      </div>

      {pendingTranscript ? (
        <textarea
          aria-label="Review and send your dictated story"
          value={pendingTranscript}
          onChange={(e) => onPendingTranscriptChange(e.target.value)}
          rows={3}
          className="max-h-[140px] min-h-[65px] w-full resize-y rounded-[11px] border border-[#2A2E3D] bg-[#0A0B0E] px-2.5 py-2 text-[10.5px] leading-relaxed text-white outline-none focus:border-[#D5FF40] transition"
        />
      ) : (
        <div
          aria-live="polite"
          className="max-h-[110px] overflow-y-auto whitespace-pre-wrap rounded-[11px] bg-[#0A0B0E] px-2.5 py-2 text-[10px] leading-relaxed text-[#C0C2B8] border border-[#2A2E3D]"
        >
          {voiceCapturing
            ? liveTranscript || "I'm listening. Start speaking..."
            : lastDictation || liveTranscript || "Finalizing..."}
        </div>
      )}
    </div>
  );
}

